package com.msgmart.app;

import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** What the web app needs from Android: the notification key, the preview switch and the call tap. */
@CapacitorPlugin(name = "MsgMartNative")
public class MsgMartNativePlugin extends Plugin {
    static final String EXTRA_URL = "msgmart_url";
    static final String EXTRA_ANSWER = "msgmart_answer";
    static final String EXTRA_DECLINE = "msgmart_decline";

    private static MsgMartNativePlugin instance;
    private static String pendingUrl;
    private static boolean pendingAnswer;
    private static boolean pendingDecline;

    @Override
    public void load() {
        instance = this;
    }

    /** Called by the activity when a notification opened the app. */
    static void remember(Intent intent) {
        if (intent == null || !intent.hasExtra(EXTRA_URL)) return;
        pendingUrl = intent.getStringExtra(EXTRA_URL);
        pendingAnswer = intent.getBooleanExtra(EXTRA_ANSWER, false);
        pendingDecline = intent.getBooleanExtra(EXTRA_DECLINE, false);
        intent.removeExtra(EXTRA_DECLINE);
        intent.removeExtra(EXTRA_URL);
        intent.removeExtra(EXTRA_ANSWER);
        // A page already running is told at once; a page starting up asks with takeLaunchAction.
        if (instance != null && instance.hasListeners("launchAction")) {
            instance.notifyListeners("launchAction", action(), true);
            // Told once: the page that reloads next must not be told again.
            pendingUrl = null;
            pendingAnswer = false;
            pendingDecline = false;
        }
    }

    private static JSObject action() {
        JSObject result = new JSObject();
        result.put("url", pendingUrl);
        result.put("answer", pendingAnswer);
        result.put("decline", pendingDecline);
        return result;
    }

    @PluginMethod
    public void takeLaunchAction(PluginCall call) {
        JSObject result = pendingUrl == null ? new JSObject() : action();
        pendingUrl = null;
        pendingAnswer = false;
        pendingDecline = false;
        call.resolve(result);
    }

    @PluginMethod
    public void notifyKey(PluginCall call) {
        try {
            JSObject result = new JSObject();
            result.put("publicKey", NotificationKeys.publicKey());
            call.resolve(result);
        } catch (Exception error) {
            call.reject("No notification key: " + error.getMessage());
        }
    }

    @PluginMethod
    public void setPreview(PluginCall call) {
        NativeNotifications.setPreview(getContext(), Boolean.TRUE.equals(call.getBoolean("enabled", true)));
        call.resolve();
    }

    /** Loudspeaker or earpiece for a call. Turning it off also puts the phone's audio back to normal. */
    @PluginMethod
    public void setSpeaker(PluginCall call) {
        android.media.AudioManager audio = (android.media.AudioManager) getContext().getSystemService(android.content.Context.AUDIO_SERVICE);
        boolean on = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        boolean active = Boolean.TRUE.equals(call.getBoolean("inCall", true));
        audio.setMode(active ? android.media.AudioManager.MODE_IN_COMMUNICATION : android.media.AudioManager.MODE_NORMAL);
        audio.setSpeakerphoneOn(active && on);
        call.resolve();
    }

    /** Android 14 and later may need the person to allow the full-screen call page. */
    @PluginMethod
    public void fullScreenAllowed(PluginCall call) {
        boolean allowed = true;
        if (Build.VERSION.SDK_INT >= 34) allowed = getContext().getSystemService(NotificationManager.class).canUseFullScreenIntent();
        JSObject result = new JSObject();
        result.put("allowed", allowed);
        call.resolve(result);
    }

    @PluginMethod
    public void openFullScreenSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 34) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
        call.resolve();
    }
}
