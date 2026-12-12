import type { CapacitorConfig } from "@capacitor/cli";

// The phone app: the files built by `npm run build:app` (./out) inside an Android shell.
const config: CapacitorConfig = {
  appId: "com.msgmart.app",
  appName: "MsgMart",
  webDir: "out",
  backgroundColor: "#0d1326",
  android: { allowMixedContent: false },
  // Without this a notification that arrives while the app is open is not shown at all.
  plugins: {
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
    // The chat camera shows the latest pictures of the whole phone, like WhatsApp.
    Media: { androidGalleryMode: true },
  },
};

export default config;
