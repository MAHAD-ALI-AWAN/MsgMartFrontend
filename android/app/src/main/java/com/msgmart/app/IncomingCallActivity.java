package com.msgmart.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The full-screen "Answer / Decline" page, shown over the lock screen. The ringing is the notification's. */
public class IncomingCallActivity extends Activity {
    private static IncomingCallActivity current;

    /** Closes the page when the caller hangs up. */
    static void close() {
        IncomingCallActivity page = current;
        if (page != null) page.runOnUiThread(page::finish);
    }

    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        current = this;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        String name = getIntent().getStringExtra("name");
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(Color.parseColor("#0D1326"));
        root.setPadding(48, 160, 48, 96);

        TextView label = text("MsgMart call", 16, "#9CA3AF");
        TextView who = text(name == null || name.isEmpty() ? "Someone" : name, 34, "#FFFFFF");
        who.setPadding(0, 24, 0, 24);
        TextView hint = text("Incoming call…", 18, "#C4B5FD");
        root.addView(label);
        root.addView(who);
        root.addView(hint);

        View filler = new View(this);
        root.addView(filler, new LinearLayout.LayoutParams(1, 0, 1f));

        LinearLayout buttons = new LinearLayout(this);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        buttons.setGravity(Gravity.CENTER);
        Button decline = button("Decline", "#DC2626");
        Button answer = button("Answer", "#16A34A");
        LinearLayout.LayoutParams half = new LinearLayout.LayoutParams(0, 168, 1f);
        half.setMargins(16, 0, 16, 0);
        buttons.addView(decline, half);
        buttons.addView(answer, half);
        root.addView(buttons, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        setContentView(root);

        decline.setOnClickListener(view -> decline());
        answer.setOnClickListener(view -> answer());
        // The call stops ringing after 45 seconds, so the page goes too.
        handler.postDelayed(this::end, 45_000);
    }

    private void answer() {
        NativeNotifications.dismissCall(this);
        KeyguardManager keyguard = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && keyguard != null) keyguard.requestDismissKeyguard(this, null);
        startActivity(
            new Intent(this, MainActivity.class)
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra(MsgMartNativePlugin.EXTRA_URL, "/chats/")
                .putExtra(MsgMartNativePlugin.EXTRA_ANSWER, true)
        );
        finish();
    }

    private void decline() {
        NativeNotifications.dismissCall(this);
        startActivity(
            new Intent(this, MainActivity.class)
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra(MsgMartNativePlugin.EXTRA_URL, "/chats/")
                .putExtra(MsgMartNativePlugin.EXTRA_DECLINE, true)
        );
        finish();
    }

    private void end() {
        NativeNotifications.dismissCall(this);
        finish();
    }

    @Override
    protected void onDestroy() {
        if (current == this) current = null;
        handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private TextView text(String value, int size, String color) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(Color.parseColor(color));
        view.setGravity(Gravity.CENTER);
        return view;
    }

    private Button button(String label, String color) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextColor(Color.WHITE);
        button.setTextSize(18);
        button.setAllCaps(false);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(Color.parseColor(color));
        shape.setCornerRadius(96);
        button.setBackground(shape);
        return button;
    }
}
