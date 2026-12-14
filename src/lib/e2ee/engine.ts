// End-to-end encryption for chats, using the Matrix project's Olm (double ratchet).
// Only public keys and ciphertext ever leave this file. The encryption library and
// the server calls are passed in, so the same code can be tested outside a browser.
import type * as Sdk from "@matrix-org/matrix-sdk-crypto-wasm";
import type { MartAnswer } from "@/lib/mart";
import { previewFor, publishNotifyKey } from "@/lib/notify-key";

/** Calls a messaging route; GET when there is no body. */
export type Api = <T>(path: string, body?: unknown) => Promise<T>;

export interface MediaInfo {
  /** Name of the encrypted file on the server. */
  mediaId: string;
  key: string;
  iv: string;
  hash: string;
  name: string;
  mime: string;
  size: number;
}

export interface CallSignal {
  action: "offer" | "ringing" | "upgrade" | "upgrade-answer" | "upgrade-decline" | "answer" | "end" | "busy" | "taken" | "invite" | "join" | "leave";
  callId: string;
  video?: boolean;
  sdp?: string;
  /** For a call in a group. */
  groupId?: string;
}

/** Everything one person sends another travels in this, encrypted. */
export interface SecureText {
  id: string;
  sentAt: string;
  /** A plain message when absent. */
  kind?: "receipt" | "typing" | "call" | "delete" | "react" | "edit" | "status" | "status-delete" | "status-view" | "timer" | "vote";
  text?: string;
  media?: MediaInfo;
  replyTo?: string;
  /** For receipts: which of the reader's messages. */
  ids?: string[];
  status?: "delivered" | "read";
  /** For delete, edit and react: the message meant, and who wrote it. */
  targetId?: string;
  author?: number;
  forwarded?: boolean;
  /** The message disappears this many seconds after it was sent. */
  expiresIn?: number;
  /** Set on the copy to my own devices: which chat it belongs to. */
  mirror?: { peerId?: number; groupId?: string; phone?: string };
  emoji?: string;
  /** For a vote: the product chosen, or -1 to take it back. */
  choice?: number;
  call?: CallSignal;
  /** The AI's answer, posted by the member who asked. */
  mart?: MartAnswer;
}

export interface Received {
  envelopeId: number;
  from: number;
  phone: string;
  accepted: boolean;
  /** Set by the server, which checked that both are members. */
  groupId?: string | null;
  sentAt: string;
  /** Null when the message could not be decrypted. */
  message: SecureText | null;
}

interface Inbox {
  replaced: boolean;
  messages: Array<{ id: number; from: number; phone: string; accepted: boolean; groupId: string | null; content: unknown; sentAt: string }>;
  oneTimeKeys: number;
  unusedFallback: boolean;
}

export interface SendOptions {
  /** No notification on the other side. */
  silent?: boolean;
  /** A call is starting. */
  ring?: boolean;
  /** The caller gave up before it was answered. */
  callEnd?: boolean;
  groupId?: string;
}

/** What a notification says for a file, as a messenger would. */
function mediaLabel(media: MediaInfo) {
  if (media.mime.startsWith("image/")) return "📷 Photo";
  if (media.mime.startsWith("video/")) return "🎥 Video";
  if (media.mime.startsWith("audio/")) return "🎤 Voice message";
  return `📎 ${media.name}`;
}

const EVENT_TYPE = "com.msgmart.message";
// How long a looked-up device is trusted before asking the server again.
const KEYS_FRESH_MS = 60 * 1000;

export const matrixId = (userId: number) => `@u${userId}:msgmart.local`;
const userIdOf = (id: string) => Number(/^@u(\d+):/.exec(id)?.[1] ?? 0);

export class SecureMessenger {
  private readonly sdk: typeof Sdk;
  private readonly api: Api;
  private readonly machine: Sdk.OlmMachine;
  readonly userId: number;
  readonly deviceId: string;
  private readonly label: string;
  /** Asked to be linked by a device that is already linked, rather than let in by the sign-in. */
  private readonly link: boolean;
  private readonly keysCheckedAt = new Map<number, number>();
  // The ratchet must advance one step at a time.
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(sdk: typeof Sdk, api: Api, machine: Sdk.OlmMachine, userId: number, deviceId: string, label: string, link: boolean) {
    this.sdk = sdk;
    this.api = api;
    this.machine = machine;
    this.userId = userId;
    this.deviceId = deviceId;
    this.label = label;
    this.link = link;
  }

  /** Without a store name the keys live only in memory, which suits tests. */
  static async open(options: { sdk: typeof Sdk; api: Api; userId: number; deviceId: string; storeName?: string; label?: string; link?: boolean }) {
    const { sdk, api, userId, deviceId, storeName, label = "", link = false } = options;
    const machine = await sdk.OlmMachine.initialize(new sdk.UserId(matrixId(userId)), new sdk.DeviceId(deviceId), storeName);
    return new SecureMessenger(sdk, api, machine, userId, deviceId, label, link);
  }

  /** This device's public identity key, to compare with what the server holds. */
  get identityKey(): string {
    return this.machine.identityKeys.curve25519.toBase64();
  }

  close() {
    this.machine.close();
  }

  /** Publishes this device's keys and answers whatever else the library asks for. */
  register() {
    return this.serial(async () => {
      await this.flush();
      void publishNotifyKey(this.deviceId);
    });
  }

  /** Encrypts for every device of that person; my own id means my other devices. */
  send(peerId: number, message: SecureText, options: SendOptions = {}) {
    return this.serial(async () => {
      try {
        await this.encryptAndSend(peerId, message, options);
      } catch (error) {
        // The other person may have just changed device: look them up again once.
        if (!(error instanceof Error) || !error.message.includes("changed device")) throw error;
        this.keysCheckedAt.delete(peerId);
        await this.encryptAndSend(peerId, message, options);
      }
    });
  }

  /** Signs for a new device of mine, so the server lets it in. */
  approval(deviceId: string, identityKey: string) {
    return this.serial(async () => {
      const text = `msgmart-link:${this.userId}:${deviceId}:${identityKey}`;
      const signatures = JSON.parse((await this.machine.sign(text)).asJSON()) as Record<string, Record<string, string>>;
      return signatures[matrixId(this.userId)]?.[`ed25519:${this.deviceId}`] ?? "";
    });
  }

  /** Resolves when something arrives, or after a while. Runs beside sending. */
  wait() {
    return this.api(`wait?deviceId=${this.deviceId}`);
  }

  /** Decrypts what is waiting. Call `ack` only after the messages are saved. */
  receive() {
    return this.serial(async () => {
      const inbox = await this.api<Inbox>(`inbox?deviceId=${this.deviceId}`);
      if (inbox.replaced) return { replaced: true, messages: [] as Received[] };

      const senders = [...new Set(inbox.messages.map((item) => item.from))];
      for (const sender of senders) await this.queryKeys(sender);

      const messages: Received[] = [];
      for (const item of inbox.messages) {
        const event = { type: "m.room.encrypted", sender: matrixId(item.from), content: item.content };
        // One unreadable envelope must not lose the others.
        let [result] = await this.sync([event], inbox).catch(() => []);
        if (result && result.type !== this.sdk.ProcessedToDeviceEventType.Decrypted) {
          this.keysCheckedAt.delete(item.from);
          await this.queryKeys(item.from).catch(() => undefined);
          [result] = await this.sync([event], inbox).catch(() => [result]);
        }
        const received: Received = {
          envelopeId: item.id,
          from: item.from,
          phone: item.phone,
          accepted: item.accepted,
          groupId: item.groupId,
          sentAt: item.sentAt,
          message: null,
        };
        if (result?.type === this.sdk.ProcessedToDeviceEventType.Decrypted) {
          const raw = JSON.parse(result.rawEvent) as { type: string; sender: string; content: SecureText };
          // The library has checked the sender against their keys.
          // A mismatch is dropped, and acknowledged so it is not fetched forever.
          if (userIdOf(raw.sender) !== item.from) {
            await this.ack([item.id]).catch(() => undefined);
            continue;
          }
          // Upkeep events carry no message; they are only acknowledged.
          if (raw.type !== EVENT_TYPE) {
            await this.ack([item.id]).catch(() => undefined);
            continue;
          }
          received.message = raw.content;
        }
        messages.push(received);
      }
      if (inbox.messages.length === 0) await this.sync([], inbox);
      // A decrypted message cannot be decrypted again, so a failed upload here is
      // left for the next round instead of throwing these away.
      await this.flush().catch(() => undefined);
      return { replaced: false, messages };
    });
  }

  ack(ids: number[]) {
    return this.api("ack", { ids });
  }

  /** Both people see the same digits only if nobody swapped or added a key. */
  securityCode(peerId: number) {
    return this.serial(async () => {
      this.keysCheckedAt.delete(peerId);
      this.keysCheckedAt.delete(this.userId);
      const theirs = await this.devicesOf(peerId);
      if (theirs.length === 0) throw new Error("This person has not turned on messaging.");
      const entry = (userId: number, key: string) => `${matrixId(userId)}:${key}`;
      const keys = [
        entry(this.userId, this.machine.identityKeys.ed25519.toBase64()),
        ...(await this.devicesOf(this.userId)).map((device) => entry(this.userId, device.ed25519Key?.toBase64() ?? "")),
        ...theirs.map((device) => entry(peerId, device.ed25519Key?.toBase64() ?? "")),
      ];
      const bytes = new TextEncoder().encode(keys.sort().join("|"));
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      return Array.from({ length: 6 }, (_, group) => {
        const value = hash.slice(group * 5, group * 5 + 5).reduce((total, byte) => total * 256 + byte, 0);
        return String(value % 100000).padStart(5, "0");
      }).join(" ");
    });
  }

  private serial<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async encryptAndSend(peerId: number, message: SecureText, options: SendOptions) {
    const devices = await this.devicesOf(peerId);
    if (devices.length === 0) {
      if (peerId === this.userId) return;
      throw new Error("This person has not turned on messaging.");
    }
    let sent = 0;
    let failure: unknown;
    for (const device of devices) {
      try {
        const content = JSON.parse(await device.encryptToDeviceEvent(EVENT_TYPE, message)) as unknown;
        const id = device.deviceId.toString();
        await this.api("send", { toUserId: peerId, deviceId: id, content, ...options, ...(await this.previewOf(peerId, id, message, options)) });
        sent += 1;
      } catch (error) {
        failure = error;
      }
    }
    // One reachable device is enough; the list is refreshed for next time.
    if (failure) this.keysCheckedAt.delete(peerId);
    if (sent === 0) throw failure;
  }

  /** The notification preview for one phone: only plain text, never to myself or for upkeep. */
  private async previewOf(peerId: number, deviceId: string, message: SecureText, options: SendOptions) {
    if (options.silent || peerId === this.userId || message.kind) return {};
    const label = message.media ? mediaLabel(message.media) : "";
    const words = [label, message.text].filter(Boolean).join(" ");
    if (!words) return {};
    const preview = await previewFor(peerId, deviceId, words);
    return preview ? { preview } : {};
  }

  /** That person's devices (not this one), each with a ratchet session ready. */
  private async devicesOf(peerId: number) {
    await this.queryKeys(peerId);
    const user = () => new this.sdk.UserId(matrixId(peerId));
    const claim = await this.machine.getMissingSessions([user()]);
    if (claim) {
      const response = await this.api("keys-claim", { request: JSON.parse(claim.body) as unknown });
      await this.machine.markRequestAsSent(claim.id, claim.type, JSON.stringify(response));
    }
    const devices = await this.machine.getUserDevices(user());
    return devices
      .devices()
      .filter((device) => !device.isDeleted() && !(peerId === this.userId && device.deviceId.toString() === this.deviceId));
  }

  private async queryKeys(peerId: number) {
    if (Date.now() - (this.keysCheckedAt.get(peerId) ?? 0) < KEYS_FRESH_MS) return;
    await this.machine.updateTrackedUsers([new this.sdk.UserId(matrixId(peerId))]);
    const query = this.machine.queryKeysForUsers([new this.sdk.UserId(matrixId(peerId))]);
    const response = await this.api("keys-query", { request: JSON.parse(query.body) as unknown });
    await this.machine.markRequestAsSent(query.id, query.type, JSON.stringify(response));
    this.keysCheckedAt.set(peerId, Date.now());
  }

  private sync(events: unknown[], inbox: Inbox) {
    return this.machine.receiveSyncChanges(
      JSON.stringify(events),
      new this.sdk.DeviceLists(),
      new Map([["signed_curve25519", inbox.oneTimeKeys]]),
      new Set(inbox.unusedFallback ? ["signed_curve25519"] : []),
      new this.sdk.DecryptionSettings(this.sdk.TrustRequirement.Untrusted)
    );
  }

  private async flush() {
    const { RequestType } = this.sdk;
    for (const request of await this.machine.outgoingRequests()) {
      const body = JSON.parse((request as { body: string }).body) as Record<string, unknown>;
      const id = (request as { id: string }).id;
      let response: unknown = {};
      if (request.type === RequestType.KeysUpload) {
        response = await this.api("keys-upload", { deviceId: this.deviceId, request: body, label: this.label, ...(this.link ? { link: true } : {}) });
      } else if (request.type === RequestType.KeysQuery) {
        response = await this.api("keys-query", { request: body });
      } else if (request.type === RequestType.KeysClaim) {
        response = await this.api("keys-claim", { request: body });
      } else if (request.type === RequestType.ToDevice) {
        await this.forward(request as Sdk.ToDeviceRequest, body);
      }
      await this.machine.markRequestAsSent(id, request.type, JSON.stringify(response));
    }
  }

  /** Session repair messages the library wants delivered. */
  private async forward(request: Sdk.ToDeviceRequest, body: Record<string, unknown>) {
    if (request.event_type !== "m.room.encrypted") return;
    const messages = body.messages as Record<string, Record<string, unknown>>;
    for (const [user, devices] of Object.entries(messages)) {
      for (const [deviceId, content] of Object.entries(devices)) {
        await this.api("send", { toUserId: userIdOf(user), deviceId, content, silent: true }).catch(() => undefined);
      }
    }
  }
}
