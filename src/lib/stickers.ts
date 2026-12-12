// Emoji and stickers for the message box. A sticker is a picture sent as a file named "sticker…",
// which the chat shows large and without a bubble. Nothing here goes to the server except as an ordinary encrypted file.
import { readStored, writeStored } from "@/lib/local-store";

const split = (text: string) => text.trim().split(/\s+/);

export const EMOJI_GROUPS: Array<{ id: string; icon: string; label: string; emoji: string[] }> = [
  { id: "smileys", icon: "😀", label: "Smileys", emoji: split("😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾 🙈 🙉 🙊") },
  { id: "people", icon: "👍", label: "People", emoji: split("👋 🤚 🖐️ ✋ 🖖 🫱 🫲 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦵 🦶 👂 🦻 👃 🧠 🫀 🫁 🦷 👀 👁️ 👅 👄 👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧓 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 👮 🕵️ 💂 👷 🤴 👸 👳 🧕 🤵 👰 🤰 🤱 👼 🎅 🤶 🦸 🦹 🧙 🧚 🧛 🧜 🧝 🧞 🧟 💆 💇 🚶 🧍 🧎 🏃 💃 🕺 👯 🧖 👫 👬 👭 💏 💑 👪") },
  { id: "hearts", icon: "❤️", label: "Hearts", emoji: split("❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 ❤️‍🩹 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ♥️ 💌 💋 💯 💢 💥 💫 💦 💨 🕳️ 💬 🗯️ 💭 💤 ✨ 🌟 ⭐ 🔥 🎉 🎊 🎈 🎁 🏆 🥇 🥈 🥉 🏅 🎖️") },
  { id: "animals", icon: "🐶", label: "Animals", emoji: split("🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🪱 🐛 🦋 🐌 🐞 🐜 🪰 🪲 🦗 🕷️ 🦂 🐢 🐍 🦎 🐙 🦑 🦐 🦞 🦀 🐡 🐠 🐟 🐬 🐳 🐋 🦈 🐊 🐅 🐆 🦓 🦍 🐘 🦛 🦏 🐪 🐫 🦒 🦘 🐃 🐂 🐄 🐎 🐖 🐏 🐑 🐐 🦌 🐕 🐩 🐈 🐓 🦃 🦚 🦜 🕊️ 🐇 🦝 🦨 🦡 🦫 🐁 🐀 🐿️ 🦔 🌵 🎄 🌲 🌳 🌴 🌱 🌿 ☘️ 🍀 🍁 🍂 🍃 🌺 🌻 🌹 🥀 🌷 🌼 🌸 💐 🍄 🌾 🌍 🌙 ☀️ ⛅ ☁️ 🌧️ ⚡ ❄️ ☃️ 🌈 🌊") },
  { id: "food", icon: "🍔", label: "Food", emoji: split("🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🍆 🥑 🥦 🥬 🥒 🌶️ 🫑 🌽 🥕 🧄 🧅 🥔 🍠 🥐 🍞 🥖 🥨 🧀 🥚 🍳 🥞 🧇 🥓 🥩 🍗 🍖 🌭 🍔 🍟 🍕 🥪 🥙 🧆 🌮 🌯 🥗 🥘 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍙 🍚 🍘 🍥 🥠 🍢 🍡 🍧 🍨 🍦 🥧 🧁 🍰 🎂 🍮 🍭 🍬 🍫 🍿 🍩 🍪 🌰 🥜 🍯 🥛 🍼 ☕ 🍵 🧃 🥤 🧋 🍶 🍺 🍻 🥂 🍷 🥃 🍸 🍹 🧉 🧊 🥢 🍽️ 🍴 🥄") },
  { id: "activity", icon: "⚽", label: "Activities", emoji: split("⚽ 🏀 🏈 ⚾ 🥎 🎾 🏐 🏉 🥏 🎱 🏓 🏸 🏒 🏑 🥍 🏏 🥅 ⛳ 🏹 🎣 🥊 🥋 🎽 🛹 🛼 ⛸️ 🥌 🎿 ⛷️ 🏂 🏋️ 🤼 🤸 ⛹️ 🤺 🤾 🏌️ 🏇 🧘 🏄 🏊 🤽 🚣 🧗 🚵 🚴 🎮 🕹️ 🎲 ♟️ 🎯 🎳 🎰 🧩 🎨 🎭 🎬 🎤 🎧 🎼 🎹 🥁 🎷 🎺 🎸 🪕 🎻 📚 🎓") },
  { id: "travel", icon: "🚗", label: "Travel", emoji: split("🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🛻 🚚 🚛 🚜 🏍️ 🛵 🚲 🛴 🚨 🚔 🚍 🚘 🚖 🚡 🚠 🚟 🚃 🚋 🚞 🚝 🚄 🚅 🚈 🚂 🚆 🚇 🚊 🚉 ✈️ 🛫 🛬 🛩️ 🚀 🛸 🚁 🛶 ⛵ 🚤 🛥️ 🛳️ ⛴️ 🚢 ⚓ ⛽ 🚧 🚦 🗺️ 🗿 🗽 🗼 🏰 🏯 🏟️ 🎡 🎢 🎠 ⛲ ⛱️ 🏖️ 🏝️ 🏜️ 🌋 ⛰️ 🏔️ 🗻 🏕️ 🏠 🏡 🏢 🏬 🏥 🏦 🏨 🕌 🛕 🕍 ⛪ 🌅 🌆 🌃 🌉 🌌 🎆 🎇") },
  { id: "objects", icon: "💡", label: "Objects", emoji: split("⌚ 📱 📲 💻 ⌨️ 🖥️ 🖨️ 🖱️ 💽 💾 💿 📷 📸 📹 🎥 📞 ☎️ 📺 📻 🎙️ ⏰ ⏳ 📡 🔋 🔌 💡 🔦 🕯️ 🧯 🛒 💰 💳 💎 ⚖️ 🔧 🔨 ⚒️ 🛠️ ⛏️ 🔩 ⚙️ 🧰 🧲 🔫 💣 🧨 🔪 🗡️ 🛡️ 🚬 ⚰️ 🔮 📿 💈 🔭 🔬 💊 💉 🩺 🩹 🌡️ 🧹 🧺 🧻 🚽 🚿 🛁 🧼 🧽 🔑 🗝️ 🚪 🛋️ 🛏️ 🧸 🖼️ 🛍️ 🎁 🎀 📦 📫 📬 ✉️ 📧 📝 📁 📅 📆 📈 📉 📊 📌 📍 📎 ✂️ 🔒 🔓 🔔 🔕") },
  { id: "symbols", icon: "✅", label: "Symbols", emoji: split("✅ ❌ ❎ ⭕ ❗ ❓ ❕ ❔ ‼️ ⁉️ 💯 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 🔺 🔻 🔸 🔹 🔶 🔷 ➕ ➖ ➗ ✖️ ♾️ 💲 ™️ ©️ ®️ 🔝 🔙 🔚 🔛 🔜 ⬆️ ⬇️ ⬅️ ➡️ ↗️ ↘️ ↙️ ↖️ ↕️ ↔️ 🔄 🔁 ▶️ ⏸️ ⏯️ ⏹️ ⏺️ ⏭️ ⏮️ 🔀 🔇 🔈 🔉 🔊 ☪️ 🕉️ ✝️ ☮️ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆗 🆒 🆕 🆓 🆙 🅰️ 🅱️ 🆎 🆘 🚫 ⛔ 🔞 ☢️ ♻️ ⚠️ 🏁 🚩 🎌 🏴 🏳️ 🇵🇰") },
];

/** Large, expressive emoji turned into stickers of their own. */
export const STICKER_EMOJI = split("😂 🤣 😍 🥰 😘 😎 🥳 🤩 😭 😡 🤯 😱 🥺 😴 🤔 🙄 🤗 😇 🤪 😜 👍 👎 👏 🙏 💪 🤝 ✌️ 🤞 🫶 👋 🔥 ❤️ 💔 💯 ✨ 🎉 🎂 🎁 🌹 ☕ 🍕 🍔 🍫 🍦 🚀 ⚽ 🏆 💰 🛒 📦 ✅ ❌ ❓ 🙈 🙉 🙊 💀 👻 🤡 💩 🐶 🐱 🦁");

/** Sticker packs drawn on the phone: a big emoji with a few words under it. */
export const PACKS: Array<{ id: string; name: string; icon: string; items: Array<[emoji: string, text: string]> }> = [
  { id: "english", name: "English", icon: "💬", items: [["🙏", "Thanks!"], ["😱", "OMG"], ["😂", "LOL"], ["🌙", "Good night"], ["☀️", "Good morning"], ["😍", "Love it"], ["😔", "Sorry"], ["🚗", "On my way"], ["🤝", "Deal!"], ["🎊", "Congrats!"], ["👀", "Seen"], ["💯", "100%"], ["😎", "Cool"], ["🤷", "No idea"], ["🥳", "Party time"], ["😴", "So tired"]] },
  { id: "shop", name: "Shopping", icon: "🛍️", items: [["🛒", "Order placed"], ["🔥", "Sale!"], ["✅", "Paid"], ["📦", "Delivered"], ["💸", "Lower the price?"], ["💵", "Cash on delivery"], ["❓", "In stock?"], ["🙏", "Thanks for order"], ["⭐", "5 stars"], ["🚚", "On the way"], ["🤝", "Final price?"], ["😍", "I love it"]] },
  { id: "eid", name: "Eid & Duas", icon: "🌙", items: [["🌙", "Eid Mubarak"], ["🕌", "Ramadan Mubarak"], ["🤲", "JazakAllah"], ["✨", "MashaAllah"], ["🤲", "InshaAllah"], ["👋", "Assalamualaikum"], ["🤲", "Alhamdulillah"], ["🙏", "Allah Hafiz"], ["🎂", "Happy birthday"], ["💐", "Get well soon"], ["💪", "Stay strong"], ["🥳", "Congratulations"]] },
];

/** A big emoji with words under it, in white with a dark edge so it reads on any background. */
export function stickerFromText(emoji: string, text: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d")!;
  context.font = `${Math.round(SIZE * 0.55)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(emoji, SIZE / 2, SIZE * 0.36);
  let font = 64;
  do {
    context.font = `800 ${font}px system-ui,"Segoe UI",Roboto,sans-serif`;
    font -= 4;
  } while (context.measureText(text).width > SIZE - 36 && font > 20);
  context.textBaseline = "alphabetic";
  context.lineJoin = "round";
  context.lineWidth = Math.max(6, font / 5);
  context.strokeStyle = "#101828";
  context.strokeText(text, SIZE / 2, SIZE - 36);
  context.fillStyle = "#ffffff";
  context.fillText(text, SIZE / 2, SIZE - 36);
  return toDataUrl(canvas);
}

const RECENT_KEY = "msgmart:emoji-recent";
const MINE_KEY = "msgmart:stickers";
const MAX_MINE = 30;

export const recentEmoji = () => readStored<string[]>(RECENT_KEY, []);
export function rememberEmoji(emoji: string) {
  writeStored(RECENT_KEY, [emoji, ...recentEmoji().filter((item) => item !== emoji)].slice(0, 24));
}

export const myStickers = () => readStored<string[]>(MINE_KEY, []);
export const MINE_STORAGE_KEY = MINE_KEY;

/** Keeps a sticker for later; the newest first, and the oldest go when there are too many. */
export function keepSticker(dataUrl: string): boolean {
  return writeStored(MINE_KEY, [dataUrl, ...myStickers().filter((item) => item !== dataUrl)].slice(0, MAX_MINE));
}

export function dropSticker(dataUrl: string) {
  writeStored(MINE_KEY, myStickers().filter((item) => item !== dataUrl));
}

export const isStickerName = (name: string) => /^(sticker|gif)[^/]*\.(webp|png|gif)$/i.test(name);

const SIZE = 384;

function toDataUrl(canvas: HTMLCanvasElement) {
  const webp = canvas.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png");
}

/** A picture from the gallery, cut square and made small enough to keep. */
export async function stickerFromImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d")!;
  const side = Math.min(bitmap.width, bitmap.height);
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  return toDataUrl(canvas);
}

/** An emoji drawn large on a clear background. */
export function stickerFromEmoji(emoji: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d")!;
  context.font = `${Math.round(SIZE * 0.78)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(emoji, SIZE / 2, SIZE / 2 + SIZE * 0.05);
  return toDataUrl(canvas);
}

/** The file a sticker is sent as. */
export async function stickerFile(dataUrl: string): Promise<File> {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], `sticker.${blob.type === "image/webp" ? "webp" : "png"}`, { type: blob.type });
}

/** A received sticker's picture, as text to keep. */
export function dataUrlOf(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export interface Gif {
  id: string;
  title: string;
  preview: string;
  width: number;
  height: number;
}

/** GIFs, trending or for a search. Asked through MsgMart's server. */
export async function findGifs(query: string, token: string): Promise<Gif[]> {
  const response = await fetch(`${API_URL}/gifs?q=${encodeURIComponent(query)}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = (await response.json().catch(() => ({}))) as { gifs?: Gif[]; message?: string };
  if (!response.ok) throw new Error(data.message ?? "GIFs could not be loaded.");
  return data.gifs ?? [];
}

/** The file a GIF is sent as. */
export async function gifFile(id: string, token: string): Promise<File> {
  const response = await fetch(`${API_URL}/gifs/${id}/file`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error("That GIF could not be loaded.");
  return new File([await response.blob()], "gif.gif", { type: "image/gif" });
}

/** One to three emoji and nothing else: shown large, like a sticker. */
export function isBigEmoji(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 24) return false;
  if (/[\p{L}\p{N}]/u.test(trimmed.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, ""))) return false;
  const parts = typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(trimmed.replace(/\s/g, ""))] : [];
  return parts.length > 0 && parts.length <= 3 && /\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]/u.test(trimmed);
}
