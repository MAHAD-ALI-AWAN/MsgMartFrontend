// The latest pictures and videos of the phone for the chat camera (GalleryPlugin.java). The website has none.
import { Capacitor, registerPlugin } from "@capacitor/core";

export interface GalleryItem {
  uri: string;
  video: boolean;
  mime: string;
  name: string;
  /** A small picture of it, as a data URL. */
  thumb: string;
}

interface GalleryPlugin {
  recent(options: { limit: number; size?: number }): Promise<{ items: GalleryItem[] }>;
  copy(options: { uri: string; name: string }): Promise<{ path: string }>;
}

const Gallery = registerPlugin<GalleryPlugin>("Gallery");

export const hasGallery = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Gallery");

/** Asks for photo access the first time. Rejects when it is refused. */
export const recentPictures = async (limit: number) => (await Gallery.recent({ limit })).items;

/** The chosen picture or video as a file, ready to send. */
export async function openPicture(item: GalleryItem): Promise<File> {
  const { path } = await Gallery.copy({ uri: item.uri, name: item.name });
  const blob = await (await fetch(Capacitor.convertFileSrc(`file://${path}`))).blob();
  return new File([blob], item.name, { type: item.mime || blob.type });
}
