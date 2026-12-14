// What a backup holds besides the chats: the things kept only on this phone, and a record of the account.
import { storeApi, type StoreOrder } from "@/lib/store";
import { writeStored } from "@/lib/local-store";
import { getSession, storeKey } from "@/lib/session";
import { messagesApi } from "./api";

/** Lists that already live in the account and come back by themselves when you sign in. */
const IN_ACCOUNT = ["store-cart", "warranties", "prefs", "notifications", "locked-deals", "goals", "wishlist", "saved", "alerts", "orders"];
/** Never carried to another phone: they belong to this install or to its lock. */
const NEVER = ["device", "backup-erase", "threads", "lock", "chat-pin", "prefs-synced"];
/** Kept on every account of this phone, not just this one. */
const SHARED = ["msgmart:theme", "msgmart:stickers", "msgmart:emoji-recent", "msgmart:country-choice"];
const MAX_BYTES = 6 * 1024 * 1024;

/** The account as it was when the backup was made. */
export interface AccountRecord {
  savedAt: string;
  phone: string;
  username: string;
  email: string;
  profile: { name: string; avatar: string } | null;
  /** The orders in the account, as a record: the account itself keeps them. */
  orders: StoreOrder[];
}

export interface Extras {
  /** Everything saved only on this phone, by storage key. */
  local: Record<string, string>;
  account: AccountRecord | null;
}

const skipped = (userKey: string, key: string) => {
  const name = key.slice(storeKey(userKey, "").length);
  return NEVER.includes(name) || name.endsWith("-unsaved") || name.endsWith("-synced") || IN_ACCOUNT.includes(name);
};

/** Reads every key this account keeps on the phone, biggest last so the size cap drops those first. */
function collectLocal(userKey: string): Record<string, string> {
  const prefix = storeKey(userKey, "");
  const found: Array<[string, string]> = [];
  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      const value = key ? window.localStorage.getItem(key) : null;
      if (!key || value === null) continue;
      if ((key.startsWith(prefix) && !skipped(userKey, key)) || SHARED.includes(key)) found.push([key, value]);
    }
  } catch {
    return {};
  }
  found.sort((a, b) => a[1].length - b[1].length);
  const kept: Record<string, string> = {};
  let size = 0;
  for (const [key, value] of found) {
    if (size + value.length > MAX_BYTES) continue;
    kept[key] = value;
    size += value.length;
  }
  return kept;
}

async function collectAccount(): Promise<AccountRecord | null> {
  const session = getSession();
  if (!session) return null;
  const [profile, orders] = await Promise.all([
    session.userId ? messagesApi<{ profiles: Array<{ name: string; avatar: string }> }>("profiles", { ids: [session.userId] }).then((answer) => answer.profiles[0] ?? null, () => null) : null,
    storeApi<{ orders: StoreOrder[] }>("orders").then((answer) => answer.orders, () => [] as StoreOrder[]),
  ]);
  return {
    savedAt: new Date().toISOString(),
    phone: session.phoneSet === false ? "" : session.phone,
    username: session.username ?? "",
    email: session.email ?? "",
    profile: profile && { name: profile.name, avatar: profile.avatar },
    orders,
  };
}

export async function collectExtras(userKey: string): Promise<Extras> {
  return { local: collectLocal(userKey), account: await collectAccount().catch(() => null) };
}

/** Puts back what this phone lacks. Newer things already here are left alone. Returns what came back. */
export async function applyExtras(userKey: string, extras: Extras | undefined) {
  const back: string[] = [];
  if (!extras) return back;
  const prefix = storeKey(userKey, "");
  let count = 0;
  for (const [key, value] of Object.entries(extras.local ?? {})) {
    if (!(key.startsWith(prefix) || SHARED.includes(key)) || key.startsWith(prefix) && skipped(userKey, key)) continue;
    try {
      const have = window.localStorage.getItem(key);
      if (have && have !== "[]" && have !== "null" && have !== "{}") continue;
      // Through the store, so screens that already show this key update at once.
      if (writeStored(key, JSON.parse(value) as unknown)) count += 1;
    } catch {
      // Storage full: the rest still comes back.
    }
  }
  if (count) back.push(`${count} saved ${count === 1 ? "item" : "items"} (addresses, shop chats, settings, statuses)`);
  const profile = extras.account?.profile;
  const session = getSession();
  if (profile?.name && session?.userId) {
    const mine = await messagesApi<{ profiles: Array<{ name: string }> }>("profiles", { ids: [session.userId] }).then((answer) => answer.profiles[0], () => undefined);
    // Only a missing name is filled in: one the person chose since is kept.
    if (!mine?.name) {
      await messagesApi("profile", { name: profile.name, avatar: profile.avatar ?? "" }).then(() => back.push("your profile name and photo"), () => undefined);
    }
  }
  return back;
}
