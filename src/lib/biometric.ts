// The phone's fingerprint check. Only exists in the Android app; the browser has none.
import { Capacitor, registerPlugin } from "@capacitor/core";

interface BiometricPlugin {
  available(): Promise<{ available: boolean }>;
  isEnabled(): Promise<{ enabled: boolean; startUnlocked: boolean; asking: boolean }>;
  setEnabled(options: { enabled: boolean }): Promise<void>;
  verify(options: { title: string }): Promise<{ ok: boolean }>;
}

const Biometric = registerPlugin<BiometricPlugin>("Biometric");

/** True when this is the app and the phone has a fingerprint (or face) set up. */
export async function fingerprintAvailable() {
  if (!Capacitor.isNativePlatform()) return false;
  return Biometric.available().then((result) => result.available, () => false);
}

/** Asks the phone to recognise the person. False when cancelled or not recognised. */
export async function verifyFingerprint(title: string) {
  return Biometric.verify({ title }).then((result) => result.ok, () => false);
}

/** The fingerprint setting (kept on the phone so the app can ask before anything shows), and whether the start-up check already passed. */
export async function fingerprintSetting() {
  if (!Capacitor.isNativePlatform()) return { enabled: false, startUnlocked: false, asking: false };
  return Biometric.isEnabled().catch(() => ({ enabled: false, startUnlocked: false, asking: false }));
}

export const setFingerprintSetting = (enabled: boolean) => Biometric.setEnabled({ enabled }).catch(() => undefined);
