// The Android app's own reel camera and compressor (ReelStudioPlugin.java). The website has neither.
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

type Result = { cancelled?: boolean; path?: string; seconds?: number; size?: number };

interface Studio {
  record(): Promise<Result>;
  pick(): Promise<Result>;
  addListener(event: "reelProgress", listener: (update: { percent: number }) => void): Promise<PluginListenerHandle>;
}

const ReelStudio = registerPlugin<Studio>("ReelStudio");

export const hasStudio = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("ReelStudio");

/** Records or picks a video; what comes back is ready to upload. null if the person backed out. */
export async function studioVideo(from: "record" | "pick", onProgress: (percent: number) => void) {
  const listener = await ReelStudio.addListener("reelProgress", (update) => onProgress(update.percent));
  try {
    const result = await ReelStudio[from]();
    if (result.cancelled || !result.path) return null;
    const response = await fetch(Capacitor.convertFileSrc(result.path));
    if (!response.ok) throw new Error("That video cannot be opened.");
    const file = new File([await response.blob()], "reel.mp4", { type: "video/mp4" });
    return { file, seconds: result.seconds ?? 0 };
  } finally {
    await listener.remove();
  }
}
