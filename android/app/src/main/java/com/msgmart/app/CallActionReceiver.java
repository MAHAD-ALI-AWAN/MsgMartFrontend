package com.msgmart.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The Decline button of the call notification. */
public class CallActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        NativeNotifications.dismissCall(context);
    }
}
