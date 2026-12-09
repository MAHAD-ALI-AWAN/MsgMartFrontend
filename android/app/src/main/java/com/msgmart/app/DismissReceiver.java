package com.msgmart.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** "Mark as read" on a chat notification: it goes away. */
public class DismissReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String tag = intent.getStringExtra("tag");
        if (tag != null) context.getSystemService(NotificationManager.class).cancel(tag, 1);
    }
}
