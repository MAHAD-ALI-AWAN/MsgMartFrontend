package com.msgmart.app;

import android.app.Activity;
import android.content.Context;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The phone's fingerprint (or face) check, used to open the app lock and locked chats. */
@CapacitorPlugin(name = "Biometric")
public class BiometricPlugin extends Plugin {
    private static final int KINDS = BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.BIOMETRIC_WEAK;

    private static final String PREFS = "msgmart_lock";
    /** True once the fingerprint asked for at app start was accepted. */
    static volatile boolean startUnlocked = false;
    /** The start-up fingerprint was cancelled or not recognised. */
    static volatile boolean startFailed = false;
    /** The start-up prompt is on screen now. */
    static volatile boolean startAsking = false;

    static boolean enabled(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("finger", false);
    }

    /** At app start, before anything shows: asks for the fingerprint when the setting is on. */
    static void askAtStart(FragmentActivity activity, WebView web) {
        if (!enabled(activity) || BiometricManager.from(activity).canAuthenticate(KINDS) != BiometricManager.BIOMETRIC_SUCCESS) return;
        startAsking = true;
        BiometricPrompt prompt = new BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), new BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                startUnlocked = true;
                startAsking = false;
                web.evaluateJavascript("window.dispatchEvent(new Event('msgmart:native-unlocked'))", null);
            }

            @Override
            public void onAuthenticationError(int code, @NonNull CharSequence message) {
                startFailed = true;
                startAsking = false;
                web.evaluateJavascript("window.dispatchEvent(new Event('msgmart:native-failed'))", null);
            }
        });
        prompt.authenticate(new BiometricPrompt.PromptInfo.Builder().setTitle("Unlock MsgMart").setNegativeButtonText("Use PIN").setAllowedAuthenticators(KINDS).build());
    }

    @PluginMethod
    public void isEnabled(PluginCall call) {
        JSObject result = new JSObject();
        result.put("enabled", enabled(getContext()));
        result.put("startUnlocked", startUnlocked);
        result.put("asking", startAsking);
        call.resolve(result);
    }

    @PluginMethod
    public void setEnabled(PluginCall call) {
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("finger", Boolean.TRUE.equals(call.getBoolean("enabled", false))).apply();
        call.resolve();
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", BiometricManager.from(getContext()).canAuthenticate(KINDS) == BiometricManager.BIOMETRIC_SUCCESS);
        call.resolve(result);
    }

    /** Resolves {ok: true} only when the phone recognised the person; anything else is {ok: false}. */
    @PluginMethod
    public void verify(PluginCall call) {
        String title = call.getString("title", "Unlock MsgMart");
        getActivity().runOnUiThread(() -> {
            try {
                BiometricPrompt prompt = new BiometricPrompt((FragmentActivity) getActivity(), ContextCompat.getMainExecutor(getContext()), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        answer(call, true);
                    }

                    @Override
                    public void onAuthenticationError(int code, @NonNull CharSequence message) {
                        answer(call, false);
                    }
                });
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setNegativeButtonText("Use PIN")
                    .setAllowedAuthenticators(KINDS)
                    .build();
                prompt.authenticate(info);
            } catch (RuntimeException error) {
                answer(call, false);
            }
        });
    }

    private void answer(PluginCall call, boolean ok) {
        JSObject result = new JSObject();
        result.put("ok", ok);
        call.resolve(result);
    }
}
