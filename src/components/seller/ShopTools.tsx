"use client";

// The seller's open/closed switch with opening hours, and the shop's own link with a QR poster to print or send.
import { useEffect, useState } from "react";
import { Clock, Copy, Download, Loader2, MapPin, QrCode, Share2 } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Message, small } from "@/components/seller/ui";
import { Button } from "@/components/ui/button";
import { AppTools, base64Of, hasAppTools } from "@/lib/app-tools";
import { isNativeApp } from "@/lib/native-push";
import { moneyReceiptUrl, sellerApi, type Shop } from "@/lib/seller";
import { opensText, type ShopHours } from "@/lib/store";
import { cn } from "@/lib/utils";

const SITE_URL = "https://msgmart.online";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Whether the shop takes orders now, as the server worked it out from the switch and the hours. */
export interface OpenState {
  open: boolean;
  opensAt: string | null;
  hours: ShopHours | null;
}

/** The shop's page on the web, like msgmart.online/shops/ali-mart-12. Only the number at the end finds the shop, so a new name never breaks it. */
export const shopLink = (shop: { id: number; name: string }) => {
  const slug = shop.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "") || "shop";
  return `${SITE_URL}/shops/${slug}-${shop.id}`;
};

export function OpenSwitch() {
  const [state, setState] = useState<OpenState | null>(null);
  const [hours, setHours] = useState<ShopHours>({ open: "09:00", close: "21:00", closedDays: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    sellerApi<{ shop: Shop | null; state: OpenState | null }>("shop").then(
      ({ shop, state: now }) => {
        setPlaced(typeof shop?.lat === "number" && typeof shop?.lng === "number");
        setState(now);
        if (now?.hours) setHours(now.hours);
      },
      (problem: Error) => setError(problem.message)
    );
  }, []);

  async function call(path: string, body: unknown, method: string, done: string) {
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const { state: next } = await sellerApi<{ shop: Shop; state: OpenState }>(path, body, method);
      setState(next);
      setSaved(done);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /** The owner stands in the shop and saves where it is, so MsgMart can tell which riders can reach it before it closes. */
  function saveHere() {
    if (!navigator.geolocation) return setError("This phone cannot find its location.");
    setBusy(true);
    setError("");
    setSaved("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        sellerApi("location", { lat: position.coords.latitude, lng: position.coords.longitude }, "PUT").then(
          () => { setPlaced(true); setSaved("Shop location saved."); },
          (problem: Error) => setError(problem.message)
        ).finally(() => setBusy(false));
      },
      (problem) => {
        setBusy(false);
        setError(problem.code === problem.PERMISSION_DENIED ? "Location is off for MsgMart. Turn it on in the phone's settings, then try again." : "Your location could not be found. Go near a window or outside.");
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 }
    );
  }

  if (!state) return error ? <Message error={error} /> : null;
  const toggleDay = (day: number) => setHours((old) => ({ ...old, closedDays: old.closedDays.includes(day) ? old.closedDays.filter((item) => item !== day) : [...old.closedDays, day].sort() }));
  return (
    <Card icon={Clock} title={state.open ? "Your shop is open" : "Your shop is closed"} description={state.open ? "Buyers can order now." : `${opensText(state.opensAt)}. Buyers can still order; you get the order and no rider is sent until you open.`}>
      <div className="space-y-3">
        <Button type="button" disabled={busy} onClick={() => void call("open", { open: !state.open }, "PUT", state.open ? "Closed until your next opening." : "Open now.")} className={cn("h-11 w-full rounded-full text-white", state.open ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-600 hover:bg-emerald-500")}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {state.open ? "Close shop for now" : "Open shop now"}
        </Button>
        <fieldset className="min-w-0 space-y-2 rounded-2xl border border-shade-800 p-3">
          <legend className="px-1 text-xs text-shade-400">Opening hours (Pakistan time)</legend>
          <div className="flex flex-wrap items-center gap-2 text-xs text-shade-300">
            <label className="flex items-center gap-1">Opens<input type="time" className={cn(small, "w-32")} value={hours.open} onChange={(event) => setHours({ ...hours, open: event.target.value })} /></label>
            <label className="flex items-center gap-1">Closes<input type="time" className={cn(small, "w-32")} value={hours.close} onChange={(event) => setHours({ ...hours, close: event.target.value })} /></label>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Days open">
            {DAYS.map((label, day) => (
              <button key={label} type="button" aria-pressed={!hours.closedDays.includes(day)} onClick={() => toggleDay(day)} className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", hours.closedDays.includes(day) ? "bg-shade-800 text-shade-500 line-through" : "bg-brand-500/20 text-brand-200")}>
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-shade-500">Tap a day to mark it closed. Closing before opening (for example 18:00 to 02:00) runs past midnight.</p>
          <div className="flex gap-2">
            <Button type="button" disabled={busy} onClick={() => void call("hours", hours, "PUT", "Hours saved.")} className="h-9 flex-1 rounded-full bg-brand-600 text-xs text-white hover:bg-brand-500">Save hours</Button>
            {state.hours && <Button type="button" variant="outline" disabled={busy} onClick={() => void call("hours", undefined, "DELETE", "Hours removed: open all the time.")} className="h-9 rounded-full text-xs">Remove hours</Button>}
          </div>
        </fieldset>
        <fieldset className="min-w-0 space-y-2 rounded-2xl border border-shade-800 p-3">
          <legend className="px-1 text-xs text-shade-400">Where your shop is</legend>
          <p className="text-[11px] text-shade-500">{placed ? "Saved. If you moved the shop, stand in it and save again." : "Stand inside your shop and save its place. MsgMart uses it to pick a rider who can reach you before you close. Buyers never see it."}</p>
          <Button type="button" variant="outline" disabled={busy} onClick={saveHere} className="h-10 w-full rounded-full"><MapPin className="mr-1 size-4" />{placed ? "Update my shop's location" : "Save my shop's location"}</Button>
        </fieldset>
        <Message error={error} />
        {saved && <p className="text-sm text-emerald-300">{saved}</p>}
      </div>
    </Card>
  );
}

interface MoneyRow { orderId: number; state: "waiting" | "hold" | "sent" | "received"; amount: number; waitingForRider: boolean; reference: string; confirmed: boolean; hasReceipt?: boolean }
interface MoneyData { on: boolean; toReceive: number; onHold: number; sent: number; received: number; owesMsgmart: number; rows: MoneyRow[] }

/** Where MsgMart sends this shop its money. Lives in the shop's settings. */
export function PayoutAccount({ shop }: { shop: Shop | null }) {
  const [payout, setPayout] = useState({ method: shop?.payoutMethod || "JazzCash", account: shop?.payoutAccount ?? "", name: shop?.payoutName ?? "" });
  const [saved, setSaved] = useState(Boolean(shop?.payoutAccount));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const set = (next: Partial<typeof payout>) => { setPayout({ ...payout, ...next }); setSaved(false); setNote(""); };
  function save() {
    setBusy(true);
    setError("");
    sellerApi("payout", { method: payout.method, account: payout.account.trim(), name: payout.name.trim() }, "PUT").then(
      () => { setSaved(true); setNote("Your payout account is saved."); },
      (problem: Error) => setError(problem.message)
    ).finally(() => setBusy(false));
  }
  return (
    <Card title="Where MsgMart sends your money" description="Your JazzCash, Easypaisa, bank or Raast account. MsgMart pays you here after every delivered order. Without it your shop cannot take orders. Only you and MsgMart see it.">
      <div className="space-y-2">
        <select className={cn(small, "w-full")} value={payout.method} onChange={(event) => set({ method: event.target.value })} aria-label="Payout method">
          {["JazzCash", "Easypaisa", "Bank transfer", "Raast"].map((method) => <option key={method}>{method}</option>)}
        </select>
        <input className={cn(small, "w-full")} placeholder="Account or phone number" value={payout.account} onChange={(event) => set({ account: event.target.value })} aria-label="Account number" />
        <input className={cn(small, "w-full")} placeholder="Name on the account" value={payout.name} onChange={(event) => set({ name: event.target.value })} aria-label="Account holder" />
        <Button type="button" disabled={busy || saved || payout.account.trim().length < 6 || payout.name.trim().length < 2} onClick={save} className="h-10 w-full rounded-full">{saved ? "Saved" : "Save payout account"}</Button>
        <Message error={error} />
        {note && <p className="text-sm text-emerald-300">{note}</p>}
      </div>
    </Card>
  );
}

/** The shop's money in one place: what MsgMart still has to send, what was sent, what the shop owes. */
export function MoneyBoard({ shop, onSetup }: { shop: Shop | null; onSetup?: () => void }) {
  const [data, setData] = useState<MoneyData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    sellerApi<MoneyData>("money").then(setData, () => undefined);
  }, []);
  function confirmAll(reference: string) {
    setBusy(true);
    setError("");
    sellerApi<MoneyData>("money/confirm", { reference }).then(setData, (problem: Error) => setError(problem.message)).finally(() => setBusy(false));
  }
  if (!data?.on) return null;
  const transfers = [...new Map(data.rows.filter((row) => row.state === "sent" && row.reference).map((row) => [row.reference, { reference: row.reference, amount: 0, orders: 0, receiptOrder: 0 }])).values()].map((transfer) => {
    const mine = data.rows.filter((row) => row.state === "sent" && row.reference === transfer.reference);
    return { ...transfer, amount: mine.reduce((sum, row) => sum + row.amount, 0), orders: mine.length, receiptOrder: mine.find((row) => row.hasReceipt)?.orderId ?? 0 };
  });
  const label = (row: MoneyRow) => (row.state === "hold" ? "on hold while a return request is decided" : row.state === "waiting" ? (row.waitingForRider ? "MsgMart pays after the rider hands in the cash" : "MsgMart will send it") : row.state === "sent" ? "MsgMart sent it" : "received");
  return (
    <Card title="My money" description="MsgMart pays you for every delivered order. You do not deal with riders.">
      <div className="space-y-3">
        {!shop?.payoutAccount && (
          <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100">
            Set up your payout account or your shop cannot take orders. {onSetup && <button type="button" className="font-semibold underline" onClick={onSetup}>Set it up</button>}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className="rounded-xl bg-amber-500/15 p-2"><p className="text-shade-300">To receive from MsgMart</p><p className="text-base font-bold text-amber-200">PKR {(data.toReceive + data.sent).toLocaleString()}</p></div>
          <div className="rounded-xl bg-emerald-500/15 p-2"><p className="text-shade-300">Received</p><p className="text-base font-bold text-emerald-200">PKR {data.received.toLocaleString()}</p></div>
          <div className="rounded-xl bg-rose-500/15 p-2"><p className="text-shade-300">Payable to MsgMart</p><p className="text-base font-bold text-rose-200">PKR {data.owesMsgmart.toLocaleString()}</p></div>
        </div>
        {transfers.map((transfer) => (
          <div key={transfer.reference} className="space-y-1 rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 text-xs text-sky-100">
            <p>MsgMart sent PKR {transfer.amount.toLocaleString()} for {transfer.orders} order{transfer.orders === 1 ? "" : "s"} · transaction id {transfer.reference.toUpperCase()}</p>
            {transfer.receiptOrder > 0 && <button type="button" className="font-semibold underline" onClick={() => void moneyReceiptUrl(transfer.receiptOrder).then((url) => window.open(url, "_blank"), () => undefined)}>View MsgMart&apos;s receipt</button>}
            <Button type="button" disabled={busy} onClick={() => confirmAll(transfer.reference)} className="h-8 rounded-full px-3 text-xs">Confirm received</Button>
          </div>
        ))}
        {data.onHold > 0 && <p className="text-xs text-shade-400">PKR {data.onHold.toLocaleString()} is on hold while a return request is decided.</p>}
        <Message error={error} />
        {data.rows.length > 0 && (
          <details className="rounded-xl border border-shade-800 p-2 text-xs" open={data.sent > 0}>
            <summary className="cursor-pointer text-shade-200">Order by order</summary>
            <ul className="mt-2 space-y-1.5">
              {data.rows.map((row) => (
                <li key={row.orderId} className="rounded-lg border border-shade-800 p-2">
                  <p className="text-white">Order #{row.orderId} · PKR {row.amount.toLocaleString()} <span className="text-shade-400">· {label(row)}</span></p>
                  {row.reference && <p className="text-[11px] text-shade-400">Transaction id: {row.reference.toUpperCase()}</p>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Card>
  );
}

/** Draws the printable poster: the shop's name, its QR code and how to use it. */
async function drawPoster(shop: Shop, link: string) {
  const QRCode = await import("qrcode");
  const qr = new Image();
  qr.src = await QRCode.toDataURL(link, { margin: 1, width: 640, errorCorrectionLevel: "M" });
  await qr.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const draw = canvas.getContext("2d")!;
  const sky = draw.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#7c4dff");
  sky.addColorStop(1, "#4a2bb8");
  draw.fillStyle = sky;
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.textAlign = "center";
  draw.fillStyle = "#ffffff";
  draw.font = "120px system-ui, sans-serif";
  draw.fillText(shop.emoji || "🏪", 540, 190);
  draw.font = "bold 72px system-ui, sans-serif";
  draw.fillText(shop.name.slice(0, 26), 540, 300);
  draw.font = "40px system-ui, sans-serif";
  draw.fillText("Ab WhatsApp ki tarah chat karein aur order karein", 540, 370);
  draw.fillStyle = "#ffffff";
  draw.beginPath();
  draw.roundRect(190, 430, 700, 700, 48);
  draw.fill();
  draw.drawImage(qr, 220, 460, 640, 640);
  draw.fillStyle = "#ffffff";
  draw.font = "bold 56px system-ui, sans-serif";
  draw.fillText("Scan karein, order karein", 540, 1220);
  draw.font = "36px system-ui, sans-serif";
  draw.fillText("MsgMart · Chat it. Find it. Get it.", 540, 1290);
  draw.font = "28px system-ui, sans-serif";
  draw.fillStyle = "rgba(255,255,255,0.75)";
  draw.fillText(link.replace(/^https?:\/\//, ""), 540, 1360);
  return canvas.toDataURL("image/png");
}

export function ShareShop({ shop }: { shop: Shop }) {
  const link = shopLink(shop);
  const [poster, setPoster] = useState("");
  const [note, setNote] = useState("");
  const message = `${shop.emoji} ${shop.name} ab MsgMart par hai. Chat karein, products dekhein aur order karein: ${link}`;

  useEffect(() => {
    let stale = false;
    drawPoster(shop, link).then((url) => !stale && setPoster(url), () => undefined);
    return () => {
      stale = true;
    };
  }, [shop, link]);

  /** Saves the poster: straight into the phone's Gallery in the app, a download on a computer. */
  async function savePoster() {
    const name = `${shop.name.replace(/[^A-Za-z0-9]+/g, "-")}-msgmart-poster.png`;
    if (hasAppTools()) {
      try {
        await AppTools.savePicture({ data: base64Of(poster), name });
        setNote("Poster saved in your Gallery (Pictures/MsgMart).");
      } catch (problem) {
        // Older phones cannot save silently: the share sheet lets them save it instead.
        if ((problem as { code?: string }).code === "unsupported") await sharePoster(false);
        else setNote((problem as Error).message);
      }
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = poster;
    anchor.download = name;
    anchor.click();
  }

  /** The poster picture itself, with the shop link as its caption, sent to WhatsApp (or any app from the share sheet). */
  async function sharePoster(whatsapp: boolean) {
    const name = `${shop.name.replace(/[^A-Za-z0-9]+/g, "-")}-msgmart-poster.png`;
    try {
      if (hasAppTools()) {
        await AppTools.shareImage({ data: base64Of(poster), name, text: message, app: whatsapp ? "whatsapp" : undefined });
        return;
      }
      const file = new File([await (await fetch(poster)).blob()], name, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: message });
      else window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
    } catch (problem) {
      if ((problem as Error).name !== "AbortError") setNote((problem as Error).message || "The poster could not be shared.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Link copied.");
    } catch {
      setNote("The link could not be copied. Press and hold it to copy.");
    }
  }

  return (
    <Card icon={QrCode} title="Your shop link and QR poster" description="Send the link on WhatsApp or print the poster for your counter. Scanning it opens your shop's page on the web, with its products and a button to chat and order in MsgMart.">
      <div className="space-y-3">
        <p className="select-all break-all rounded-2xl bg-shade-950/60 px-3 py-2 text-sm text-brand-200">{link}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void copy()} className="h-9 rounded-full text-xs"><Copy className="size-4" /> Copy link</Button>
          <button type="button" disabled={!poster} onClick={() => void sharePoster(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"><Share2 className="size-4" /> Send on WhatsApp</button>
          {poster && (
            <button type="button" onClick={() => void savePoster()} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-600 px-4 text-xs font-medium text-white hover:bg-brand-500"><Download className="size-4" /> Download poster</button>
          )}
        </div>
        {note && <p className="text-xs text-emerald-300">{note}</p>}
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- a picture drawn on this phone, not a file to optimise
          <img src={poster} alt={`QR poster for ${shop.name}`} className="mx-auto w-full max-w-xs rounded-2xl" />
        ) : (
          <Loader2 className="mx-auto size-6 animate-spin text-shade-400" />
        )}
        {isNativeApp() && <p className="text-[11px] text-shade-500">Download saves the poster in your Gallery. Send on WhatsApp shares the poster picture with your shop link.</p>}
      </div>
    </Card>
  );
}
