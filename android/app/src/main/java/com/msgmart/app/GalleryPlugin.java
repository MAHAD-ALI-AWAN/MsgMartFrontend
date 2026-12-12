package com.msgmart.app;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** The latest pictures and videos of the phone for the chat camera, like WhatsApp's strip. */
@CapacitorPlugin(
    name = "Gallery",
    permissions = {
        @Permission(strings = { Manifest.permission.READ_EXTERNAL_STORAGE }, alias = "legacy"),
        @Permission(strings = { Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO }, alias = "media")
    }
)
public class GalleryPlugin extends Plugin {
    private final Object lock = new Object();

    private String alias() {
        return Build.VERSION.SDK_INT >= 33 ? "media" : "legacy";
    }

    private boolean allowed() {
        return getPermissionState(alias()) == PermissionState.GRANTED;
    }

    /** The newest pictures and videos, each with a small picture of itself. */
    @PluginMethod
    public void recent(PluginCall call) {
        if (allowed()) {
            load(call);
            return;
        }
        requestPermissionForAlias(alias(), call, "afterPermission");
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (!allowed()) {
            call.reject("Photo access was not allowed.", "denied");
            return;
        }
        load(call);
    }

    private void load(PluginCall call) {
        final int limit = Math.max(1, Math.min(call.getInt("limit", 24), 200));
        final int side = Math.max(64, Math.min(call.getInt("size", 240), 512));
        new Thread(() -> {
            try {
                call.resolve(query(limit, side));
            } catch (Exception error) {
                call.reject("The pictures could not be read.", error);
            }
        }).start();
    }

    private JSObject query(int limit, int side) {
        ContentResolver resolver = getContext().getContentResolver();
        Uri files = MediaStore.Files.getContentUri("external");
        String[] columns = {
            MediaStore.Files.FileColumns._ID,
            MediaStore.Files.FileColumns.MEDIA_TYPE,
            MediaStore.Files.FileColumns.MIME_TYPE,
            MediaStore.Files.FileColumns.DISPLAY_NAME,
            MediaStore.Files.FileColumns.DATE_ADDED
        };
        String where = MediaStore.Files.FileColumns.MEDIA_TYPE + " IN (" + MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE + "," + MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO + ")";
        JSArray items = new JSArray();
        try (Cursor cursor = resolver.query(files, columns, where, null, MediaStore.Files.FileColumns.DATE_ADDED + " DESC")) {
            while (cursor != null && cursor.moveToNext() && items.length() < limit) {
                long id = cursor.getLong(0);
                boolean video = cursor.getInt(1) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO;
                Uri uri = ContentUris.withAppendedId(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id);
                String thumb = thumbnail(resolver, uri, video, side);
                if (thumb == null) continue;
                JSObject item = new JSObject();
                item.put("uri", uri.toString());
                item.put("video", video);
                item.put("mime", cursor.getString(2));
                item.put("name", cursor.getString(3));
                item.put("thumb", thumb);
                items.put(item);
            }
        }
        JSObject result = new JSObject();
        result.put("items", items);
        return result;
    }

    private String thumbnail(ContentResolver resolver, Uri uri, boolean video, int side) {
        try {
            Bitmap bitmap;
            if (Build.VERSION.SDK_INT >= 29) {
                bitmap = resolver.loadThumbnail(uri, new Size(side, side), null);
            } else if (video) {
                MediaMetadataRetriever retriever = new MediaMetadataRetriever();
                try {
                    retriever.setDataSource(getContext(), uri);
                    bitmap = retriever.getFrameAtTime();
                } finally {
                    retriever.release();
                }
            } else {
                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                try (InputStream in = resolver.openInputStream(uri)) {
                    BitmapFactory.decodeStream(in, null, bounds);
                }
                BitmapFactory.Options options = new BitmapFactory.Options();
                options.inSampleSize = Math.max(1, Math.max(bounds.outWidth, bounds.outHeight) / side);
                try (InputStream in = resolver.openInputStream(uri)) {
                    bitmap = BitmapFactory.decodeStream(in, null, options);
                }
            }
            if (bitmap == null) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.JPEG, 70, out);
            return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception error) {
            return null;
        }
    }

    /** Copies the chosen picture or video into the app's own cache and gives its path to open. */
    @PluginMethod
    public void copy(PluginCall call) {
        final String uriText = call.getString("uri");
        if (uriText == null) {
            call.reject("Which picture?");
            return;
        }
        new Thread(() -> {
            try {
                Uri uri = Uri.parse(uriText);
                String name = call.getString("name", "file");
                File dir = new File(getContext().getCacheDir(), "gallery");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("No cache folder.");
                File target = new File(dir, System.currentTimeMillis() + "-" + name.replaceAll("[^A-Za-z0-9._-]", "_"));
                synchronized (lock) {
                    try (InputStream in = getContext().getContentResolver().openInputStream(uri); OutputStream out = new FileOutputStream(target)) {
                        if (in == null) throw new Exception("Cannot open the file.");
                        byte[] buffer = new byte[64 * 1024];
                        int read;
                        while ((read = in.read(buffer)) > 0) out.write(buffer, 0, read);
                    }
                }
                JSObject result = new JSObject();
                result.put("path", target.getAbsolutePath());
                call.resolve(result);
            } catch (Exception error) {
                call.reject("The file could not be opened.", error);
            }
        }).start();
    }
}
