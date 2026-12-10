package com.msgmart.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.app.RemoteInput;

/** Builds the app's own notifications: chat messages, the incoming call and missed calls. */
final class NativeNotifications {
    static final String CHANNEL_MESSAGES = "messages";
    static final String CHANNEL_CALLS = "calls";
    /** Everything the server sends as a plain notification (named in the manifest too). */
    static final String CHANNEL_UPDATES = "updates";
    static final String REPLY_KEY = "msgmart_reply_text";
    static final int CALL_ID = 7001;
    private static final String PREFS = "msgmart-native";

    private NativeNotifications() {}

    static boolean previewOn(Context context) {
        return prefs(context).getBoolean("preview", true);
    }

    static void setPreview(Context context, boolean on) {
        prefs(context).edit().putBoolean("preview", on).apply();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void channels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL_MESSAGES, "Messages", NotificationManager.IMPORTANCE_HIGH));
        manager.createNotificationChannel(new NotificationChannel(CHANNEL_UPDATES, "Shops and alerts", NotificationManager.IMPORTANCE_HIGH));
        NotificationChannel calls = new NotificationChannel(CHANNEL_CALLS, "Calls", NotificationManager.IMPORTANCE_HIGH);
        Uri ring = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        calls.setSound(ring, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        calls.enableVibration(true);
        calls.setVibrationPattern(new long[] { 0, 800, 600, 800, 600 });
        calls.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(calls);
    }

    /** What a tap on a notification asks the app to do. */
    static Intent appIntent(Context context, String url) {
        return new Intent(context, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(MsgMartNativePlugin.EXTRA_URL, url);
    }

    private static PendingIntent openApp(Context context, int code, Intent intent, boolean mutable) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (mutable ? PendingIntent.FLAG_MUTABLE : PendingIntent.FLAG_IMMUTABLE);
        return PendingIntent.getActivity(context, code, intent, flags);
    }

    private static PendingIntent openApp(Context context, int code, String url, boolean answer, boolean decline) {
        return openApp(context, code, appIntent(context, url).putExtra(MsgMartNativePlugin.EXTRA_ANSWER, answer).putExtra(MsgMartNativePlugin.EXTRA_DECLINE, decline), false);
    }

    /** One notification per chat: later messages are added to it, like a messenger's. */
    static void showMessage(Context context, String title, String body, String url, String from, String group) {
        channels(context);
        String who = title == null || title.isEmpty() ? "New message" : title;
        String tag = "chat-" + (group != null && !group.isEmpty() ? group : (from != null ? from : who));
        int code = Math.abs(tag.hashCode() % 100000) + 10;
        NotificationManager manager = context.getSystemService(NotificationManager.class);

        NotificationCompat.MessagingStyle style = null;
        for (StatusBarNotification active : manager.getActiveNotifications()) {
            if (tag.equals(active.getTag())) style = NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(active.getNotification());
        }
        if (style == null) style = new NotificationCompat.MessagingStyle(new Person.Builder().setName("You").build());
        style.addMessage(body, System.currentTimeMillis(), new Person.Builder().setName(who).build());

        Intent open = appIntent(context, url == null ? "/chats/" : url);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_msgmart)
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setOnlyAlertOnce(false)
            .setContentIntent(openApp(context, code, open, false));

        // Reply: the app opens for a moment and sends it, as only the app can encrypt.
        Intent reply = appIntent(context, "/chats/").putExtra(MsgMartNativePlugin.EXTRA_REPLIED_TAG, tag);
        if (from != null) reply.putExtra(MsgMartNativePlugin.EXTRA_FROM, from);
        if (group != null) reply.putExtra(MsgMartNativePlugin.EXTRA_GROUP, group);
        RemoteInput input = new RemoteInput.Builder(REPLY_KEY).setLabel("Reply").build();
        builder.addAction(new NotificationCompat.Action.Builder(0, "Reply", openApp(context, code + 1, reply, true)).addRemoteInput(input).setAllowGeneratedReplies(false).build());

        Intent read = new Intent(context, DismissReceiver.class).putExtra("tag", tag);
        builder.addAction(0, "Mark as read", PendingIntent.getBroadcast(context, code + 2, read, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        manager.notify(tag, 1, builder.build());
    }

    /** from is the caller's id; a group call has none. */
    static void showCall(Context context, String name, String from) {
        channels(context);
        prefs(context).edit().putLong("ringingAt", System.currentTimeMillis()).putString("ringingFrom", from == null ? "" : from).apply();
        PendingIntent screen = PendingIntent.getActivity(
            context, CALL_ID, new Intent(context, IncomingCallActivity.class).putExtra("name", name).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new NotificationCompat.Builder(context, CHANNEL_CALLS)
            .setSmallIcon(R.drawable.ic_stat_msgmart)
            .setContentTitle(name)
            .setContentText("Incoming call")
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setOngoing(true)
            .setTimeoutAfter(45_000)
            .setFullScreenIntent(screen, true)
            .setContentIntent(openApp(context, CALL_ID, "/chats/", true, false))
            .addAction(0, "Decline", openApp(context, CALL_ID + 2, "/chats/", false, true))
            .addAction(0, "Answer", openApp(context, CALL_ID + 1, "/chats/", true, false))
            .build();
        // Keeps ringing until it is answered, declined or times out.
        notification.flags |= Notification.FLAG_INSISTENT;
        context.getSystemService(NotificationManager.class).notify(CALL_ID, notification);
    }

    static void dismissCall(Context context) {
        prefs(context).edit().remove("ringingAt").remove("ringingFrom").apply();
        context.getSystemService(NotificationManager.class).cancel(CALL_ID);
    }

    /** The caller hung up before it was answered: stop the ringing and note the missed call. */
    static void callEnded(Context context, String name, String from) {
        long since = System.currentTimeMillis() - prefs(context).getLong("ringingAt", 0);
        if (since < 0 || since > 60_000) return;
        // Someone else's call may be the one ringing now: that one goes on.
        if (from == null || from.equals(prefs(context).getString("ringingFrom", ""))) {
            dismissCall(context);
            IncomingCallActivity.close();
        }
        channels(context);
        Notification notification = new NotificationCompat.Builder(context, CHANNEL_MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_msgmart)
            .setContentTitle(name == null ? "Missed call" : name)
            .setContentText("Missed call")
            .setCategory(NotificationCompat.CATEGORY_MISSED_CALL)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(openApp(context, CALL_ID + 3, "/chats/", false, false))
            .build();
        context.getSystemService(NotificationManager.class).notify("missed", (from == null ? "x" : from).hashCode() & 0xffff, notification);
    }
}
