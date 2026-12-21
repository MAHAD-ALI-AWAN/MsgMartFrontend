package com.msgmart.app;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Small Android jobs for the web app: its own version, saving a picture to the Gallery,
 * sharing a picture straight to WhatsApp, and downloading and installing a newer APK.
 */
@CapacitorPlugin(name = "AppTools")
public class AppToolsPlugin extends Plugin {
    private static final String UPDATE_HOST = "https://msgmart.online/";

    /** Starts the on-duty service: it keeps sending the rider's place while the app is in the background. */
    @PluginMethod
    public void startTracking(PluginCall call) {
        String url = call.getString("url", "");
        String token = call.getString("token", "");
        if (url == null || !(url.startsWith("https://api.bytepulseblogs.online/") || url.startsWith("https://api.msgmart.online/")) || token == null || token.isEmpty()) {
            call.reject("Bad address.");
            return;
        }
        Intent intent = new Intent(getContext(), LocationService.class);
        intent.putExtra(LocationService.EXTRA_URL, url);
        intent.putExtra(LocationService.EXTRA_TOKEN, token);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve();
        } catch (Exception problem) {
            call.reject("Could not keep sharing in the background.");
        }
    }

    @PluginMethod
    public void stopTracking(PluginCall call) {
        getContext().stopService(new Intent(getContext(), LocationService.class));
        call.resolve();
    }

    /** The installed version, so the app can tell whether the site has a newer one. */
    @PluginMethod
    public void version(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject result = new JSObject();
            result.put("code", Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode);
            result.put("name", info.versionName);
            call.resolve(result);
        } catch (Exception problem) {
            call.reject("The version could not be read.");
        }
    }

    private File writeCache(String data, String name) throws Exception {
        File dir = new File(getContext().getCacheDir(), "shared");
        if (!dir.exists() && !dir.mkdirs()) throw new Exception("No cache folder.");
        File file = new File(dir, name.replaceAll("[^A-Za-z0-9._-]", "-"));
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(Base64.decode(data, Base64.DEFAULT));
        }
        return file;
    }

    /** Saves a PNG into the Gallery (Pictures/MsgMart). Android 10 and later; older phones use the share sheet. */
    @PluginMethod
    public void savePicture(PluginCall call) {
        final String data = call.getString("data");
        final String name = call.getString("name", "MsgMart.png");
        if (data == null) {
            call.reject("Nothing to save.");
            return;
        }
        if (Build.VERSION.SDK_INT < 29) {
            call.reject("This phone saves through the share sheet.", "unsupported");
            return;
        }
        new Thread(() -> {
            try {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                values.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/MsgMart");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);
                Uri uri = getContext().getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new Exception("The Gallery did not accept the picture.");
                try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
                    if (out == null) throw new Exception("The picture could not be written.");
                    out.write(Base64.decode(data, Base64.DEFAULT));
                }
                ContentValues done = new ContentValues();
                done.put(MediaStore.Images.Media.IS_PENDING, 0);
                getContext().getContentResolver().update(uri, done, null, null);
                call.resolve();
            } catch (Exception problem) {
                call.reject(problem.getMessage() == null ? "The picture could not be saved." : problem.getMessage());
            }
        }).start();
    }

    /** Sends a picture and a caption to WhatsApp directly (app = "whatsapp"), or to the share sheet. */
    @PluginMethod
    public void shareImage(PluginCall call) {
        final String data = call.getString("data");
        final String name = call.getString("name", "MsgMart.png");
        final String text = call.getString("text", "");
        final boolean whatsapp = "whatsapp".equals(call.getString("app", ""));
        if (data == null) {
            call.reject("Nothing to share.");
            return;
        }
        try {
            File file = writeCache(data, name);
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("image/png");
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.putExtra(Intent.EXTRA_TEXT, text);
            send.setClipData(ClipData.newRawUri("", uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().runOnUiThread(() -> {
                boolean opened = false;
                if (whatsapp) {
                    for (String pack : new String[] {"com.whatsapp", "com.whatsapp.w4b"}) {
                        try {
                            Intent direct = new Intent(send);
                            direct.setPackage(pack);
                            getActivity().startActivity(direct);
                            opened = true;
                            break;
                        } catch (ActivityNotFoundException missing) {
                            // Try the next WhatsApp, then the share sheet.
                        }
                    }
                }
                if (!opened) getActivity().startActivity(Intent.createChooser(send, "Share"));
                JSObject result = new JSObject();
                result.put("direct", opened);
                call.resolve(result);
            });
        } catch (Exception problem) {
            call.reject(problem.getMessage() == null ? "The picture could not be shared." : problem.getMessage());
        }
    }

    /** Downloads the new APK from msgmart.online, checks its SHA-256 and opens Android's installer. */
    @PluginMethod
    public void installUpdate(PluginCall call) {
        final String link = call.getString("url", "");
        final String sha = call.getString("sha256", "");
        if (link == null || !link.startsWith(UPDATE_HOST)) {
            call.reject("The update must come from msgmart.online.");
            return;
        }
        if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(settings);
            call.reject("Allow installing from MsgMart, then come back and press Update again.", "permission");
            return;
        }
        new Thread(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "update");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("No cache folder.");
                File apk = new File(dir, "MsgMart.apk");
                HttpURLConnection connection = (HttpURLConnection) new URL(link).openConnection();
                connection.setConnectTimeout(20000);
                connection.setReadTimeout(30000);
                connection.setUseCaches(false);
                if (connection.getResponseCode() != 200) throw new Exception("The download failed (" + connection.getResponseCode() + ").");
                long total = connection.getContentLengthLong();
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                long done = 0;
                int last = -1;
                try (InputStream in = connection.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] buffer = new byte[65536];
                    int read;
                    while ((read = in.read(buffer)) > 0) {
                        out.write(buffer, 0, read);
                        digest.update(buffer, 0, read);
                        done += read;
                        int percent = total > 0 ? (int) (done * 100 / total) : 0;
                        if (percent != last) {
                            last = percent;
                            JSObject progress = new JSObject();
                            progress.put("percent", percent);
                            notifyListeners("updateProgress", progress);
                        }
                    }
                }
                StringBuilder hex = new StringBuilder();
                for (byte item : digest.digest()) hex.append(String.format("%02x", item));
                if (sha != null && !sha.isEmpty() && !sha.equalsIgnoreCase(hex.toString())) {
                    //noinspection ResultOfMethodCallIgnored
                    apk.delete();
                    throw new Exception("The download is damaged. Please try again.");
                }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent install = new Intent(Intent.ACTION_VIEW);
                install.setDataAndType(uri, "application/vnd.android.package-archive");
                install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(install);
                call.resolve();
            } catch (Exception problem) {
                call.reject(problem.getMessage() == null ? "The update could not be downloaded." : problem.getMessage());
            }
        }).start();
    }
}
