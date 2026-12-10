package com.msgmart.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.video.FallbackStrategy;
import androidx.camera.video.FileOutputOptions;
import androidx.camera.video.PendingRecording;
import androidx.camera.video.Quality;
import androidx.camera.video.QualitySelector;
import androidx.camera.video.Recorder;
import androidx.camera.video.Recording;
import androidx.camera.video.VideoCapture;
import androidx.camera.video.VideoRecordEvent;
import androidx.camera.view.PreviewView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.google.common.util.concurrent.ListenableFuture;
import java.io.File;
import java.util.Locale;

/**
 * The camera for reels. It records 720p at a modest bit rate, so the file is already
 * small when recording stops and can be uploaded as it is.
 */
public class ReelCameraActivity extends AppCompatActivity {
    static final String EXTRA_PATH = "msgmart_reel_path";
    private static final int MAX_SECONDS = 60;
    private static final int ASK = 4101;

    private PreviewView preview;
    private TextView timer;
    private TextView flip;
    private View dot;
    private ProcessCameraProvider provider;
    private VideoCapture<Recorder> capture;
    private Recording recording;
    private File output;
    private boolean front = false;
    private boolean discard = false;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(layout());
        if (granted(Manifest.permission.CAMERA) && granted(Manifest.permission.RECORD_AUDIO)) startCamera();
        else ActivityCompat.requestPermissions(this, new String[] { Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO }, ASK);
    }

    private boolean granted(String permission) {
        return ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, @NonNull String[] permissions, @NonNull int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != ASK) return;
        if (granted(Manifest.permission.CAMERA) && granted(Manifest.permission.RECORD_AUDIO)) startCamera();
        else fail("Allow the camera and microphone to record a reel.");
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private static GradientDrawable circle(int fill, int stroke, int width) {
        GradientDrawable shape = new GradientDrawable();
        shape.setShape(GradientDrawable.OVAL);
        shape.setColor(fill);
        if (width > 0) shape.setStroke(width, stroke);
        return shape;
    }

    private TextView label(String text, int size, String description) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(Color.WHITE);
        view.setGravity(Gravity.CENTER);
        view.setShadowLayer(8, 0, 0, Color.BLACK);
        view.setContentDescription(description);
        return view;
    }

    private View layout() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.setFitsSystemWindows(true);

        preview = new PreviewView(this);
        root.addView(preview, new FrameLayout.LayoutParams(-1, -1));

        TextView close = label("✕", 28, "Close");
        close.setOnClickListener(v -> finish());
        root.addView(close, place(dp(56), dp(56), Gravity.TOP | Gravity.START, dp(8), dp(24)));

        timer = label("0:00", 18, "Recording time");
        root.addView(timer, place(dp(90), dp(56), Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, dp(24)));

        FrameLayout button = new FrameLayout(this);
        button.setBackground(circle(Color.TRANSPARENT, Color.WHITE, dp(5)));
        button.setContentDescription("Record");
        dot = new View(this);
        dot.setBackground(circle(Color.rgb(255, 48, 64), 0, 0));
        button.addView(dot, new FrameLayout.LayoutParams(dp(62), dp(62), Gravity.CENTER));
        button.setOnClickListener(v -> toggle());
        root.addView(button, place(dp(82), dp(82), Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL, 0, dp(48)));

        flip = label("⟲", 34, "Switch camera");
        flip.setOnClickListener(v -> {
            front = !front;
            bind();
        });
        root.addView(flip, place(dp(64), dp(64), Gravity.BOTTOM | Gravity.END, dp(28), dp(57)));
        return root;
    }

    /** x and y are distances from the edges named in gravity. */
    private static FrameLayout.LayoutParams place(int width, int height, int gravity, int x, int y) {
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(width, height, gravity);
        params.setMargins(x, y, x, y);
        return params;
    }

    private void startCamera() {
        ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(this);
        future.addListener(() -> {
            try {
                provider = future.get();
                bind();
            } catch (Exception error) {
                fail("The camera could not be opened.");
            }
        }, ContextCompat.getMainExecutor(this));
    }

    private void bind() {
        if (provider == null) return;
        try {
            Preview view = new Preview.Builder().build();
            view.setSurfaceProvider(preview.getSurfaceProvider());
            Recorder recorder = new Recorder.Builder()
                .setQualitySelector(QualitySelector.from(Quality.HD, FallbackStrategy.lowerQualityOrHigherThan(Quality.HD)))
                .setTargetVideoEncodingBitRate(2_500_000)
                .build();
            capture = VideoCapture.withOutput(recorder);
            CameraSelector selector = front ? CameraSelector.DEFAULT_FRONT_CAMERA : CameraSelector.DEFAULT_BACK_CAMERA;
            provider.unbindAll();
            provider.bindToLifecycle(this, selector, view, capture);
        } catch (Exception error) {
            // A phone with one camera: go back to it.
            if (front) {
                front = false;
                bind();
            } else fail("The camera could not be opened.");
        }
    }

    @SuppressWarnings("MissingPermission")
    private void toggle() {
        if (recording != null) {
            recording.stop();
            return;
        }
        if (capture == null || !granted(Manifest.permission.RECORD_AUDIO)) return;
        File folder = new File(getCacheDir(), "reels");
        folder.mkdirs();
        output = new File(folder, "rec-" + System.currentTimeMillis() + ".mp4");
        FileOutputOptions options = new FileOutputOptions.Builder(output).setDurationLimitMillis(MAX_SECONDS * 1000L).build();
        PendingRecording pending = capture.getOutput().prepareRecording(this, options).withAudioEnabled();
        recording = pending.start(ContextCompat.getMainExecutor(this), this::onRecordEvent);
        flip.setVisibility(View.INVISIBLE);
        shape(true);
    }

    private void shape(boolean busy) {
        GradientDrawable shape = circle(Color.rgb(255, 48, 64), 0, 0);
        if (busy) {
            shape.setShape(GradientDrawable.RECTANGLE);
            shape.setCornerRadius(dp(8));
        }
        dot.setBackground(shape);
        int size = busy ? dp(34) : dp(62);
        dot.setLayoutParams(new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
    }

    private void onRecordEvent(VideoRecordEvent event) {
        if (event instanceof VideoRecordEvent.Status) {
            long seconds = event.getRecordingStats().getRecordedDurationNanos() / 1_000_000_000L;
            timer.setText(String.format(Locale.US, "%d:%02d", seconds / 60, seconds % 60));
            return;
        }
        if (!(event instanceof VideoRecordEvent.Finalize)) return;
        VideoRecordEvent.Finalize done = (VideoRecordEvent.Finalize) event;
        recording = null;
        if (discard) {
            output.delete();
            return;
        }
        boolean usable = !done.hasError() || done.getError() == VideoRecordEvent.Finalize.ERROR_DURATION_LIMIT_REACHED || done.getError() == VideoRecordEvent.Finalize.ERROR_SOURCE_INACTIVE;
        if (usable && output.length() > 0) {
            setResult(RESULT_OK, new Intent().putExtra(EXTRA_PATH, output.getAbsolutePath()));
            finish();
        } else {
            output.delete();
            shape(false);
            flip.setVisibility(View.VISIBLE);
            timer.setText("0:00");
            Toast.makeText(this, "That was not recorded. Try again.", Toast.LENGTH_SHORT).show();
        }
    }

    private void fail(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
        finish();
    }

    /** Closing, or leaving the app, while recording throws the recording away. */
    @Override
    public void finish() {
        if (recording != null) {
            discard = true;
            recording.stop();
        }
        super.finish();
    }

    @Override
    protected void onStop() {
        // Switching away stops the recording; what was filmed so far is kept.
        if (recording != null) recording.stop();
        super.onStop();
    }
}
