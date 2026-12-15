"use client";

// The seller's open/closed switch with opening hours, and the shop's own link with a QR poster to print or send.
import { useEffect, useState } from "react";
import { Clock, Copy, Download, Loader2, QrCode, Share2 } from "lucide-react";
import { Card } from "@/components/PageShell";
import { Message, small } from "@/components/seller/ui";
import { Button } from "@/components/ui/button";
import { isNativeApp } from "@/lib/native-push";
import { sellerApi, type Shop } from "@/lib/seller";
import { opensText, type ShopHours } from "@/lib/store";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Whether the shop takes orders now, as the server worked it out from the switch and the hours. */
export interface OpenState {
  open: boolean;
  opensAt: string | null;
  hours: ShopHours | null;
}

/** The address a shop's link and QR poster open: a page that opens the shop's chat in the app. */
export const shopLink = (shopId: number) => `${API_URL.replace(/\/+$/, "")}/s/${shopId}`;

export function OpenSwitch() {
  const [state, setState] = useState<OpenState | null>(null);
  const [hours, setHours] = useState<ShopHours>({ open: "09:00", close: "21:00", closedDays: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    sellerApi<{ state: OpenState | null }>("shop").then(
      ({ state: now }) => {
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

  if (!state) return error ? <Message error={error} /> : null;
  const toggleDay = (day: number) => setHours((old) => ({ ...old, closedDays: old.closedDays.includes(day) ? old.closedDays.filter((item) => item !== day) : [...old.closedDays, day].sort() }));
  return (
    <Card icon={Clock} title={state.open ? "Your shop is open" : "Your shop is closed"} description={state.open ? "Buyers can order now." : `${opensText(state.opensAt)}. Buyers can still order; you get the order and no rider is sent until you open.`}>
      <div className="space-y-3">
        <Button type="button" disabled={busy} onClick={() => void call("open", { open: !state.open }, "PUT", state.open ? "Closed until your next opening." : "Open now.")} className={cn("h-11 w-full rounded-full text-white", state.open ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-600 hover:bg-emerald-500")}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {state.open ? "Close shop for now" : "Open shop now"}
        </Button>
        <fieldset className="space-y-2 rounded-2xl border border-shade-800 p-3">
          <legend className="px-1 text-xs text-shade-400">Opening hours (Pakistan time)</legend>
          <div className="flex items-center gap-2 text-xs text-shade-300">
            <label className="flex items-center gap-1">Opens<input type="time" className={small} value={hours.open} onChange={(event) => setHours({ ...hours, open: event.target.value })} /></label>
            <label className="flex items-center gap-1">Closes<input type="time" className={small} value={hours.close} onChange={(event) => setHours({ ...hours, close: event.target.value })} /></label>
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
        <Message error={error} />
        {saved && <p className="text-sm text-emerald-300">{saved}</p>}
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
  const link = shopLink(shop.id);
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

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Link copied.");
    } catch {
      setNote("The link could not be copied. Press and hold it to copy.");
    }
  }

  return (
    <Card icon={QrCode} title="Your shop link and QR poster" description="Send the link on WhatsApp or print the poster for your counter. Scanning it opens your shop's chat in MsgMart.">
      <div className="space-y-3">
        <p className="select-all break-all rounded-2xl bg-shade-950/60 px-3 py-2 text-sm text-brand-200">{link}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void copy()} className="h-9 rounded-full text-xs"><Copy className="size-4" /> Copy link</Button>
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-medium text-white hover:bg-emerald-500"><Share2 className="size-4" /> Send on WhatsApp</a>
          {poster && (
            <a href={poster} download={`${shop.name.replace(/[^A-Za-z0-9]+/g, "-")}-msgmart-poster.png`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-600 px-4 text-xs font-medium text-white hover:bg-brand-500"><Download className="size-4" /> Download poster</a>
          )}
        </div>
        {note && <p className="text-xs text-emerald-300">{note}</p>}
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- a picture drawn on this phone, not a file to optimise
          <img src={poster} alt={`QR poster for ${shop.name}`} className="mx-auto w-full max-w-xs rounded-2xl" />
        ) : (
          <Loader2 className="mx-auto size-6 animate-spin text-shade-400" />
        )}
        {isNativeApp() && <p className="text-[11px] text-shade-500">In the app, if Download does nothing, take a screenshot of the poster, or open MsgMart on a computer to download and print it.</p>}
      </div>
    </Card>
  );
}
