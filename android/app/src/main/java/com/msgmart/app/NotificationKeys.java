package com.msgmart.app;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import javax.crypto.Cipher;

/**
 * This phone's notification key. The private half is made inside the Android Keystore and never
 * leaves the phone; the public half goes to the server so a sender can lock a short preview for it.
 * RSA-2048 with OAEP and SHA-1 (what both the Keystore and the browser's WebCrypto agree on).
 */
final class NotificationKeys {
    private static final String ALIAS = "msgmart-notification-key";
    private static final String TRANSFORM = "RSA/ECB/OAEPWithSHA-1AndMGF1Padding";

    private NotificationKeys() {}

    /** The public key as base64 (X.509 SubjectPublicKeyInfo), made on first use. */
    static String publicKey() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (!store.containsAlias(ALIAS)) {
            KeyPairGenerator generator = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA, "AndroidKeyStore");
            generator.initialize(
                new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_DECRYPT)
                    .setKeySize(2048)
                    .setDigests(KeyProperties.DIGEST_SHA1, KeyProperties.DIGEST_SHA256)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_RSA_OAEP)
                    .build()
            );
            generator.generateKeyPair();
        }
        return Base64.encodeToString(store.getCertificate(ALIAS).getPublicKey().getEncoded(), Base64.NO_WRAP);
    }

    /** The text locked for this phone, or null when it cannot be opened. */
    static String decrypt(String base64) {
        if (base64 == null || base64.isEmpty()) return null;
        try {
            KeyStore store = KeyStore.getInstance("AndroidKeyStore");
            store.load(null);
            return decrypt((PrivateKey) store.getKey(ALIAS, null), base64);
        } catch (Exception error) {
            return null;
        }
    }

    /** The same, with any private key (this is what the tests on a laptop use). */
    static String decrypt(PrivateKey key, String base64) {
        if (key == null || base64 == null) return null;
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORM);
            cipher.init(Cipher.DECRYPT_MODE, key);
            byte[] plain = cipher.doFinal(Base64.decode(base64, Base64.DEFAULT));
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception error) {
            return null;
        }
    }
}
