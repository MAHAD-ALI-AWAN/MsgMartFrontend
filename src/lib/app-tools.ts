// Small Android jobs (AppToolsPlugin.java): the app's version, saving a picture to the Gallery, sharing a picture to WhatsApp, installing an update.
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

interface AppTools {
  version(): Promise<{ code: number; name: string }>;
  savePicture(options: { data: string; name: string }): Promise<void>;
  shareImage(options: { data: string; name: string; text: string; app?: "whatsapp" }): Promise<{ direct: boolean }>;
  /** Keeps sending the rider's place with the screen off (an Android service with a notification). */
  startTracking(options: { url: string; token: string }): Promise<void>;
  stopTracking(): Promise<void>;
  installUpdate(options: { url: string; sha256: string }): Promise<void>;
  addListener(event: "updateProgress", listener: (update: { percent: number }) => void): Promise<PluginListenerHandle>;
}

export const AppTools = registerPlugin<AppTools>("AppTools");

export const hasAppTools = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("AppTools");

/** The picture of a data URL as the plain base64 the phone expects. */
export const base64Of = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(",") + 1);
