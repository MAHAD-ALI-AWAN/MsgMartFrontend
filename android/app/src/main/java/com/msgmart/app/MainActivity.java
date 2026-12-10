package com.msgmart.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** True while the app is on screen. The messaging service stays quiet then. */
    static volatile boolean visible = false;

    @Override
    public void onCreate(Bundle state) {
        registerPlugin(MsgMartNativePlugin.class);
        registerPlugin(ReelStudioPlugin.class);
        super.onCreate(state);
        // Made now, so a notification that arrives while the app is closed can use it.
        NativeNotifications.channels(this);
        stopRinging(getIntent());
        MsgMartNativePlugin.remember(getIntent());
        handleBack();
    }

    /**
     * The back button: first the page may close something it has open (an open chat,
     * a tab), then it goes to the page before, and from the first page leaves the app.
     */
    private void handleBack() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge().getWebView();
                web.evaluateJavascript("!window.dispatchEvent(new Event('msgmart:back', { cancelable: true }))", handled -> {
                    if ("true".equals(handled)) return;
                    if (web.canGoBack()) web.goBack();
                    else moveTaskToBack(true);
                });
            }
        });
    }

    /** Answer or Decline was pressed on the call notification: it must stop ringing now. */
    private void stopRinging(Intent intent) {
        if (intent != null && (intent.getBooleanExtra(MsgMartNativePlugin.EXTRA_ANSWER, false) || intent.getBooleanExtra(MsgMartNativePlugin.EXTRA_DECLINE, false))) {
            NativeNotifications.dismissCall(this);
            IncomingCallActivity.close();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        stopRinging(intent);
        MsgMartNativePlugin.remember(intent);
    }

    @Override
    public void onStart() {
        super.onStart();
        visible = true;
    }

    @Override
    public void onStop() {
        visible = false;
        super.onStop();
    }
}
