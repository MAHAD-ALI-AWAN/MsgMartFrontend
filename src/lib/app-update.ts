// Whether msgmart.online has a newer MsgMart than the one installed. The site's version.json is rewritten with every new APK.
import { AppTools, hasAppTools } from "@/lib/app-tools";

export interface LatestApp {
  versionCode: number;
  versionName: string;
  sha256: string;
  url: string;
  size?: string;
  notes?: string[];
}

export interface UpdateCheck {
  current: { code: number; name: string };
  latest: LatestApp;
  newer: boolean;
}

/** null when this is not the phone app or the site cannot be reached. */
export async function checkForUpdate(): Promise<UpdateCheck | null> {
  if (!hasAppTools()) return null;
  try {
    const [current, response] = await Promise.all([AppTools.version(), fetch(`https://msgmart.online/version.json?t=${Date.now()}`, { cache: "no-store" })]);
    if (!response.ok) return null;
    const latest = (await response.json()) as LatestApp;
    if (!Number.isInteger(latest.versionCode)) return null;
    return { current, latest, newer: latest.versionCode > current.code };
  } catch {
    return null;
  }
}
