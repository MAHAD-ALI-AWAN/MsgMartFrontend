package com.msgmart.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;

/** Builds the app's own notifications: chat messages and the incoming call. */
final class NativeNotifications {
    static final String CHANNEL_MESSAGES = "messages";
    static final String CHANNEL_CALLS = "calls";
    static final int CALL_ID = 7001;
    private static final String PREFS = "msgmart-native";

    private NativeNotifications() {}

    static boolean previewOn(Context context) {
        return prefs(context).getBoolean("preview", true);
    }

    static void setPreview(Context context, boolean on) {
        prefs(context).edit().putBoolean("preview", on).apply();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static void channels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel messages = new NotificationChannel(CHANNEL_MESSAGES, "Messages", NotificationManager.IMPORTANCE_HIGH);
        manager.createNotificationChannel(messages);
        NotificationChannel calls = new NotificationChannel(CHANNEL_CALLS, "Calls", NotificationManager.IMPORTANCE_HIGH);
        Uri ring = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        calls.setSound(ring, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        calls.enableVibration(true);
        calls.setVibrationPattern(new long[] { 0, 800, 600, 800, 600 });
        calls.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(calls);
    }

    /** Opens the app (and, for a call, answers it) when the notification is tapped. */
    private static PendingIntent openApp(Context context, int code, String url, boolean answer) {
        return openApp(context, code, url, answer, false);
    }

    private static PendingIntent openApp(Context context, int code, String url, boolean answer, boolean decline) {
        Intent intent = new Intent(context, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(MsgMartNativePlugin.EXTRA_URL, url)
            .putExtra(MsgMartNativePlugin.EXTRA_ANSWER, answer)
            .putExtra(MsgMartNativePlugin.EXTRA_DECLINE, decline);
        return PendingIntent.getActivity(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void showMessage(Context context, String title, String body, String url) {
        channels(context);
        int id = Math.abs((title == null ? "" : title).hashCode() % 6000) + 1;
        Notification notification = new NotificationCompat.Builder(context, CHANNEL_MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_msgmart)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(openApp(context, id, url == null ? "/chats/" : url, false))
            .build();
        context.getSystemService(NotificationManager.class).notify(id, notification);
    }

    static void showCall(Context context, String name) {
        channels(context);
        PendingIntent screen = PendingIntent.getActivity(
            context, CALL_ID, new Intent(context, IncomingCallActivity.class).putExtra("name", name).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // Declining must tell the caller, which only the app can do, so it opens briefly to say no.
        PendingIntent decline = openApp(context, CALL_ID + 2, "/chats/", false, true);
        Notification notification = new NotificationCompat.Builder(context, CHANNEL_CALLS)
            .setSmallIcon(R.drawable.ic_stat_msgmart)
            .setContentTitle(name)
            .setContentText("Incoming call")
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setOngoing(true)
            .setTimeoutAfter(45_000)
            .setFullScreenIntent(screen, true)
            .setContentIntent(openApp(context, CALL_ID, "/chats/", true))
            .addAction(0, "Decline", decline)
            .addAction(0, "Answer", openApp(context, CALL_ID + 1, "/chats/", true))
            .build();
        // Keeps ringing until it is answered, declined or times out.
        notification.flags |= Notification.FLAG_INSISTENT;
        context.getSystemService(NotificationManager.class).notify(CALL_ID, notification);
    }

    static void dismissCall(Context context) {
        context.getSystemService(NotificationManager.class).cancel(CALL_ID);
    }
}
