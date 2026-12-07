// A screen lock for this browser. It hides the chats; it does not encrypt them.

export interface Lock {
  salt: string;
  hash: string;
}

async function digest(pin: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 200_000 }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

export async function makeLock(pin: string): Promise<Lock> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: btoa(String.fromCharCode(...salt)), hash: await digest(pin, salt) };
}

export const opens = async (lock: Lock, pin: string) =>
  (await digest(pin, Uint8Array.from(atob(lock.salt), (char) => char.charCodeAt(0)))) === lock.hash;
