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
        super.onCreate(state);
        MsgMartNativePlugin.remember(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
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
