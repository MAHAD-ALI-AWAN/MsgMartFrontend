package com.msgmart.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

/**
 * Keeps sending a rider's place to MsgMart while the app is in the background or the screen is off.
 * It runs only while the rider is on duty, shows a notification the whole time, and stops itself when
 * the server says the sign-in is over.
 */
public class LocationService extends Service implements LocationListener {
    static final String EXTRA_URL = "url";
    static final String EXTRA_TOKEN = "token";
    private static final String CHANNEL = "duty";
    private static final int NOTE_ID = 4711;
    private static final long SEND_EVERY_MS = 10_000;
    private static final String HOST = "https://api.bytepulseblogs.online/";

    private LocationManager manager;
    private String url = "";
    private String token = "";
    private long lastSent = 0;

    @Nullable @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && intent.getStringExtra(EXTRA_URL) != null) {
            url = intent.getStringExtra(EXTRA_URL);
            token = intent.getStringExtra(EXTRA_TOKEN);
        }
        // Only the MsgMart server is ever sent a place.
        if (url == null || !url.startsWith(HOST) || token == null || token.isEmpty()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        showNotification();
        if (manager == null) {
            manager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            try {
                if (manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, SEND_EVERY_MS, 0, this, Looper.getMainLooper());
                if (manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, SEND_EVERY_MS, 0, this, Looper.getMainLooper());
            } catch (SecurityException problem) {
                // Location was not allowed: nothing to share.
                stopSelf();
                return START_NOT_STICKY;
            }
        }
        return START_REDELIVER_INTENT;
    }

    private void showNotification() {
        NotificationManager notes = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            notes.createNotificationChannel(new NotificationChannel(CHANNEL, "On duty", NotificationManager.IMPORTANCE_LOW));
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent tap = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification note = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_msgmart)
            .setContentTitle("MsgMart: you are on duty")
            .setContentText("Sharing your location. Open the app and go off duty to stop.")
            .setOngoing(true)
            .setContentIntent(tap)
            .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTE_ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        else startForeground(NOTE_ID, note);
    }

    @Override
    public void onLocationChanged(Location place) {
        long now = System.currentTimeMillis();
        if (now - lastSent < SEND_EVERY_MS - 1000) return;
        lastSent = now;
        final String body = String.format(Locale.US, "{\"lat\":%.6f,\"lng\":%.6f%s}", place.getLatitude(), place.getLongitude(),
            place.hasSpeed() ? String.format(Locale.US, ",\"speed\":%.2f", Math.min(70f, Math.max(0f, place.getSpeed()))) : "");
        new Thread(() -> send(body)).start();
    }

    private void send(String body) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setRequestMethod("PUT");
            connection.setConnectTimeout(10_000);
            connection.setReadTimeout(10_000);
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setRequestProperty("Authorization", "Bearer " + token);
            try (OutputStream out = connection.getOutputStream()) { out.write(body.getBytes("UTF-8")); }
            int code = connection.getResponseCode();
            // Signed out, or no longer a rider on duty: stop for good.
            if (code == 401 || code == 403 || code == 400) stopSelf();
        } catch (Exception ignored) {
            // No network for a moment: the next place is sent when it is back.
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
    @Override public void onProviderEnabled(String provider) {}
    @Override public void onProviderDisabled(String provider) {}

    @Override
    public void onDestroy() {
        if (manager != null) manager.removeUpdates(this);
        manager = null;
        super.onDestroy();
    }
}
