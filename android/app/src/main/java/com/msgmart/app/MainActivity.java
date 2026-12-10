package com.msgmart.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** True while the app is on screen. The messaging service stays quiet then. */
    static volatile boolean visible = false;

    @Override
    public void onCreate(Bundle state) {
        registerPlugin(MsgMartNativePlugin.class);
        registerPlugin(ReelStudioPlugin.class);
        super.onCreate(state);
        stopRinging(getIntent());
        MsgMartNativePlugin.remember(getIntent());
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
