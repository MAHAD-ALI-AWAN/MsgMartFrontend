package com.msgmart.app;

import android.app.Activity;
import android.content.Intent;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.activity.result.ActivityResult;
import androidx.media3.common.Effect;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.effect.Presentation;
import androidx.media3.transformer.Composition;
import androidx.media3.transformer.DefaultEncoderFactory;
import androidx.media3.transformer.EditedMediaItem;
import androidx.media3.transformer.Effects;
import androidx.media3.transformer.ExportException;
import androidx.media3.transformer.ExportResult;
import androidx.media3.transformer.ProgressHolder;
import androidx.media3.transformer.Transformer;
import androidx.media3.transformer.VideoEncoderSettings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/** Gets a reel ready on the phone: record it, or pick one and make it small with the video chip. */
@CapacitorPlugin(name = "ReelStudio")
public class ReelStudioPlugin extends Plugin {
    private static final int MAX_SECONDS = 61;
    /** A video already this small, per second, is not worth compressing again. */
    private static final long SMALL_BYTES_PER_SECOND = 450_000;
    private final Handler main = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void record(PluginCall call) {
        clearOldFiles();
        startActivityForResult(call, new Intent(getContext(), ReelCameraActivity.class), "recorded");
    }

    @ActivityCallback
    private void recorded(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        String path = data == null ? null : data.getStringExtra(ReelCameraActivity.EXTRA_PATH);
        if (result.getResultCode() != Activity.RESULT_OK || path == null) {
            cancelled(call);
            return;
        }
        File file = new File(path);
        double length = seconds(Uri.fromFile(file));
        // Some phones record the sound in an old phone-call format that players cannot play.
        // Only the sound is converted then; the picture is copied exactly as recorded.
        if (hasOtherSound(file)) compress(call, file, length, true);
        else done(call, file, length);
    }

    @PluginMethod
    public void pick(PluginCall call) {
        clearOldFiles();
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT).setType("video/*").addCategory(Intent.CATEGORY_OPENABLE);
        startActivityForResult(call, intent, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            cancelled(call);
            return;
        }
        // Copying can take a moment for a big video, so it is done off the screen's thread.
        new Thread(() -> {
            try {
                File source = copy(uri);
                double length = seconds(Uri.fromFile(source));
                if (length > MAX_SECONDS) {
                    source.delete();
                    call.reject("A reel can be up to 60 seconds. This one is " + Math.round(length) + ".");
                    return;
                }
                if (length > 0 && source.length() / length <= SMALL_BYTES_PER_SECOND) done(call, source, length);
                else main.post(() -> compress(call, source, length, false));
            } catch (Exception error) {
                call.reject("That video cannot be opened.");
            }
        }).start();
    }

    /** To 720p H.264 with AAC sound, or with soundOnly just the sound to AAC. */
    private void compress(PluginCall call, File source, double length, boolean soundOnly) {
        File target = new File(folder(), "small-" + System.currentTimeMillis() + ".mp4");
        try {
            List<Effect> picture = new ArrayList<>();
            if (!soundOnly) {
                int[] size = size(source);
                int shortSide = Math.min(size[0], size[1]);
                if (shortSide > 720) picture.add(Presentation.createForHeight(Math.round(size[1] * 720f / shortSide / 2) * 2));
            }
            EditedMediaItem item = new EditedMediaItem.Builder(MediaItem.fromUri(Uri.fromFile(source)))
                .setEffects(new Effects(new ArrayList<AudioProcessor>(), picture))
                .build();
            Handler ticker = new Handler(Looper.getMainLooper());
            Transformer.Builder builder = new Transformer.Builder(getContext()).setAudioMimeType(MimeTypes.AUDIO_AAC);
            if (!soundOnly) {
                builder.setVideoMimeType(MimeTypes.VIDEO_H264)
                    .setEncoderFactory(new DefaultEncoderFactory.Builder(getContext())
                        .setRequestedVideoEncoderSettings(new VideoEncoderSettings.Builder().setBitrate(2_500_000).build())
                        .build());
            }
            Transformer transformer = builder
                .addListener(new Transformer.Listener() {
                    @Override
                    public void onCompleted(Composition composition, ExportResult exportResult) {
                        ticker.removeCallbacksAndMessages(null);
                        source.delete();
                        done(call, target, length);
                    }

                    @Override
                    public void onError(Composition composition, ExportResult exportResult, ExportException error) {
                        ticker.removeCallbacksAndMessages(null);
                        target.delete();
                        // This phone cannot compress it: send it as it is, and the server makes it small.
                        done(call, source, length);
                    }
                })
                .build();
            transformer.start(item, target.getAbsolutePath());
            ProgressHolder progress = new ProgressHolder();
            ticker.post(new Runnable() {
                @Override
                public void run() {
                    if (transformer.getProgress(progress) == Transformer.PROGRESS_STATE_AVAILABLE) {
                        JSObject update = new JSObject();
                        update.put("percent", progress.progress);
                        notifyListeners("reelProgress", update);
                    }
                    ticker.postDelayed(this, 300);
                }
            });
        } catch (Exception error) {
            target.delete();
            done(call, source, length);
        }
    }

    private void done(PluginCall call, File file, double length) {
        JSObject result = new JSObject();
        result.put("path", file.getAbsolutePath());
        result.put("seconds", length);
        result.put("size", file.length());
        call.resolve(result);
    }

    private void cancelled(PluginCall call) {
        JSObject result = new JSObject();
        result.put("cancelled", true);
        call.resolve(result);
    }

    private File folder() {
        File folder = new File(getContext().getCacheDir(), "reels");
        folder.mkdirs();
        return folder;
    }

    /** Videos from earlier posts are not needed any more. */
    private void clearOldFiles() {
        File[] files = folder().listFiles();
        if (files != null) for (File file : files) file.delete();
    }

    private File copy(Uri uri) throws Exception {
        File file = new File(folder(), "picked-" + System.currentTimeMillis() + ".mp4");
        try (InputStream in = getContext().getContentResolver().openInputStream(uri); OutputStream out = new FileOutputStream(file)) {
            byte[] part = new byte[64 * 1024];
            int read;
            while ((read = in.read(part)) > 0) out.write(part, 0, read);
        }
        return file;
    }

    private double seconds(Uri uri) {
        MediaMetadataRetriever reader = new MediaMetadataRetriever();
        try {
            reader.setDataSource(getContext(), uri);
            return Long.parseLong(reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)) / 1000.0;
        } catch (Exception error) {
            return 0;
        } finally {
            release(reader);
        }
    }

    /** True if the sound track is anything but AAC. */
    private boolean hasOtherSound(File file) {
        MediaExtractor reader = new MediaExtractor();
        try {
            reader.setDataSource(file.getAbsolutePath());
            for (int track = 0; track < reader.getTrackCount(); track++) {
                String type = reader.getTrackFormat(track).getString(MediaFormat.KEY_MIME);
                if (type != null && type.startsWith("audio/") && !type.equals(MimeTypes.AUDIO_AAC)) return true;
            }
            return false;
        } catch (Exception error) {
            return false;
        } finally {
            reader.release();
        }
    }

    /** Width and height as the video is shown, after the phone's rotation. */
    private int[] size(File file) {
        MediaMetadataRetriever reader = new MediaMetadataRetriever();
        try {
            reader.setDataSource(file.getAbsolutePath());
            int width = Integer.parseInt(reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH));
            int height = Integer.parseInt(reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
            String rotation = reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION);
            boolean turned = "90".equals(rotation) || "270".equals(rotation);
            return turned ? new int[] { height, width } : new int[] { width, height };
        } finally {
            release(reader);
        }
    }

    private static void release(MediaMetadataRetriever reader) {
        try {
            reader.release();
        } catch (Exception ignored) {
            // Nothing left to free.
        }
    }
}
