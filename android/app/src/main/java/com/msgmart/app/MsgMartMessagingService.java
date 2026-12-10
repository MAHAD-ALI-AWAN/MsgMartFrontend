package com.msgmart.app;

import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * Receives Firebase messages even when the app is closed. A chat message or a call arrives as data
 * only, and this code builds the notification (opening the preview with the phone's own key).
 * Everything else is passed to the push plugin as before.
 */
public class MsgMartMessagingService extends FirebaseMessagingService {
    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        Map<String, String> data = message.getData();
        String type = data.get("type");
        if ("message".equals(type) || "call".equals(type) || "call-end".equals(type)) {
            // With the app open, it shows the message or the call itself.
            if ("call-end".equals(type)) {
                NativeNotifications.callEnded(this, data.get("name"), data.get("peer"));
                return;
            }
            if (MainActivity.visible) return;
            if ("call".equals(type)) {
                String name = data.get("name");
                NativeNotifications.showCall(this, name != null ? name : data.get("title"), data.get("peer"));
            } else {
                String body = data.get("body");
                if (NativeNotifications.previewOn(this)) {
                    String preview = NotificationKeys.decrypt(data.get("preview"));
                    if (preview != null && !preview.isEmpty()) body = preview;
                }
                NativeNotifications.showMessage(this, data.get("title"), body, data.get("url"), data.get("peer"), data.get("group"));
            }
            return;
        }
        PushNotificationsPlugin.sendRemoteMessage(message);
    }

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        PushNotificationsPlugin.onNewToken(token);
    }
}
