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
    static final String EXTRA_FROM = "msgmart_from";
    static final String EXTRA_GROUP = "msgmart_group";
    /** The chat notification a reply was typed into. */
    static final String EXTRA_REPLIED_TAG = "msgmart_replied_tag";

    private static MsgMartNativePlugin instance;
    private static String pendingUrl;
    private static boolean pendingAnswer;
    private static boolean pendingDecline;
    private static String pendingFrom;
    private static String pendingGroup;
    private static String pendingReply;
    /** A shop's link (msgmart://shop?id=12) opened the app: that shop's chat opens. */
    private static String pendingShop;
    private static android.os.PowerManager.WakeLock proximity;

    @Override
    public void load() {
        instance = this;
    }

    /** Called by the activity when a notification opened the app. */
    static void remember(Intent intent) {
        android.net.Uri link = intent == null ? null : intent.getData();
        if (link != null && "msgmart".equals(link.getScheme()) && "shop".equals(link.getHost())) {
            String id = link.getQueryParameter("id");
            if (id != null && id.matches("\\d{1,9}")) {
                pendingShop = id;
                intent.putExtra(EXTRA_URL, "/chats");
            }
            // Handled once: coming back to the app later must not open the shop again.
            intent.setData(null);
        }
        if (intent == null || !intent.hasExtra(EXTRA_URL)) return;
        pendingUrl = intent.getStringExtra(EXTRA_URL);
        pendingAnswer = intent.getBooleanExtra(EXTRA_ANSWER, false);
        pendingDecline = intent.getBooleanExtra(EXTRA_DECLINE, false);
        pendingFrom = intent.getStringExtra(EXTRA_FROM);
        pendingGroup = intent.getStringExtra(EXTRA_GROUP);
        android.os.Bundle typed = androidx.core.app.RemoteInput.getResultsFromIntent(intent);
        CharSequence text = typed == null ? null : typed.getCharSequence(NativeNotifications.REPLY_KEY);
        pendingReply = text == null ? null : text.toString();
        intent.removeExtra(EXTRA_FROM);
        intent.removeExtra(EXTRA_GROUP);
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
            pendingFrom = null;
            pendingGroup = null;
            pendingReply = null;
            pendingShop = null;
        }
    }

    private static JSObject action() {
        JSObject result = new JSObject();
        result.put("url", pendingUrl);
        result.put("answer", pendingAnswer);
        result.put("decline", pendingDecline);
        if (pendingFrom != null) result.put("from", pendingFrom);
        if (pendingGroup != null) result.put("group", pendingGroup);
        if (pendingReply != null) result.put("reply", pendingReply);
        if (pendingShop != null) result.put("shop", pendingShop);
        return result;
    }

    @PluginMethod
    public void takeLaunchAction(PluginCall call) {
        JSObject result = pendingUrl == null ? new JSObject() : action();
        pendingUrl = null;
        pendingAnswer = false;
        pendingDecline = false;
        pendingFrom = null;
        pendingGroup = null;
        pendingReply = null;
        pendingShop = null;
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

    /** The call was dealt with in the app (answered, declined, ended, or taken on another device). */
    @PluginMethod
    public void dismissCall(PluginCall call) {
        NativeNotifications.dismissCall(getContext());
        IncomingCallActivity.close();
        call.resolve();
    }

    @PluginMethod
    public void getPreview(PluginCall call) {
        JSObject result = new JSObject();
        result.put("enabled", NativeNotifications.previewOn(getContext()));
        call.resolve(result);
    }

    /** Is a Bluetooth headset connected? Also asks for the permission Android 12 needs to see it. */
    @PluginMethod
    public void audioRoutes(PluginCall call) {
        android.content.Context context = getContext();
        if (Build.VERSION.SDK_INT >= 31
            && androidx.core.content.ContextCompat.checkSelfPermission(context, android.Manifest.permission.BLUETOOTH_CONNECT) != android.content.pm.PackageManager.PERMISSION_GRANTED
            && getActivity() != null) {
            androidx.core.app.ActivityCompat.requestPermissions(getActivity(), new String[] { android.Manifest.permission.BLUETOOTH_CONNECT }, 9201);
        }
        boolean bluetooth = false;
        try {
            android.media.AudioManager audio = (android.media.AudioManager) context.getSystemService(android.content.Context.AUDIO_SERVICE);
            for (android.media.AudioDeviceInfo device : audio.getDevices(android.media.AudioManager.GET_DEVICES_OUTPUTS)) {
                int type = device.getType();
                if (type == android.media.AudioDeviceInfo.TYPE_BLUETOOTH_SCO || type == android.media.AudioDeviceInfo.TYPE_BLUETOOTH_A2DP) bluetooth = true;
            }
        } catch (Exception ignored) {
            // No Bluetooth information: the button just stays out.
        }
        JSObject result = new JSObject();
        result.put("bluetooth", bluetooth);
        call.resolve(result);
    }

    /** Where the call's sound comes out: "earpiece", "speaker" or "bluetooth". inCall false puts everything back. */
    @PluginMethod
    public void setAudioRoute(PluginCall call) {
        android.media.AudioManager audio = (android.media.AudioManager) getContext().getSystemService(android.content.Context.AUDIO_SERVICE);
        boolean inCall = Boolean.TRUE.equals(call.getBoolean("inCall", true));
        String route = call.getString("route", "earpiece");
        boolean video = Boolean.TRUE.equals(call.getBoolean("video", false));
        try {
            if (!inCall) {
                if (Build.VERSION.SDK_INT >= 31) audio.clearCommunicationDevice();
                audio.stopBluetoothSco();
                audio.setSpeakerphoneOn(false);
                audio.setMode(android.media.AudioManager.MODE_NORMAL);
            } else {
                audio.setMode(android.media.AudioManager.MODE_IN_COMMUNICATION);
                if (Build.VERSION.SDK_INT >= 31) {
                    int want = "speaker".equals(route) ? android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER : "bluetooth".equals(route) ? android.media.AudioDeviceInfo.TYPE_BLUETOOTH_SCO : android.media.AudioDeviceInfo.TYPE_BUILTIN_EARPIECE;
                    for (android.media.AudioDeviceInfo device : audio.getAvailableCommunicationDevices()) {
                        boolean match = device.getType() == want || ("bluetooth".equals(route) && device.getType() == android.media.AudioDeviceInfo.TYPE_BLE_HEADSET);
                        if (match) {
                            audio.setCommunicationDevice(device);
                            break;
                        }
                    }
                } else if ("bluetooth".equals(route)) {
                    audio.setSpeakerphoneOn(false);
                    audio.startBluetoothSco();
                    audio.setBluetoothScoOn(true);
                } else {
                    audio.stopBluetoothSco();
                    audio.setBluetoothScoOn(false);
                    audio.setSpeakerphoneOn("speaker".equals(route));
                }
            }
        } catch (Exception ignored) {
            // The route stays as it was.
        }
        // Held against the ear on a voice call, the screen turns off.
        boolean near = inCall && !video && "earpiece".equals(route);
        if (near && proximity == null) {
            android.os.PowerManager power = (android.os.PowerManager) getContext().getSystemService(android.content.Context.POWER_SERVICE);
            if (power.isWakeLockLevelSupported(android.os.PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) {
                proximity = power.newWakeLock(android.os.PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "msgmart:call");
                proximity.acquire(60 * 60 * 1000L);
            }
        } else if (!near && proximity != null) {
            if (proximity.isHeld()) proximity.release();
            proximity = null;
        }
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
