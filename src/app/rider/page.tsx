"use client";
/* eslint-disable @next/next/no-img-element -- pictures taken a moment ago, held in memory */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bike, CheckCircle2, Clock, FileText, IdCard, Loader2, ScanFace, Truck, XCircle } from "lucide-react";
import { Card, PageShell } from "@/components/PageShell";
import { Deliveries } from "@/components/rider/Deliveries";
import { Earnings } from "@/components/rider/Earnings";
import { Inbox } from "@/components/rider/Inbox";
import { PayoutDetails } from "@/components/rider/PayoutDetails";
import { LiveCapture } from "@/components/rider/LiveCapture";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCountry } from "@/lib/country";
import { riderApi, type PhotoKind, type RiderState } from "@/lib/rider";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const field = "h-11 border-shade-700 bg-shade-950/60 text-sm text-white placeholder:text-shade-500";

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-shade-300">{text}</span>
      {children}
    </label>
  );
}

const EMPTY = { fullName: "", idNumber: "", birthDate: "", city: "", address: "", emergencyContact: "", vehicleType: "", vehicleNumber: "", licenseNumber: "", licenseExpiry: "", registrationOwner: "", chassisNumber: "" };

export default function RiderPage() {
  const session = useSession();
  const country = useCountry();
  const [state, setState] = useState<RiderState | null>(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [capturing, setCapturing] = useState<PhotoKind | null>(null);
  const [previews, setPreviews] = useState<Partial<Record<PhotoKind, string>>>({});
  const [sending, setSending] = useState<PhotoKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const next = await riderApi<RiderState>("me");
      setState(next);
      setLoadError("");
      const old = next.application;
      setForm((prev) => (old ? { ...prev, fullName: old.fullName, idNumber: old.idNumber, birthDate: old.birthDate, city: old.city, address: old.address, emergencyContact: old.emergencyContact, vehicleType: old.vehicleType, vehicleNumber: old.vehicleNumber, licenseNumber: old.licenseNumber, licenseExpiry: old.licenseExpiry ?? "", registrationOwner: old.registrationOwner ?? "", chassisNumber: old.chassisNumber ?? "" } : { ...prev, vehicleType: prev.vehicleType || next.rule.vehicleTypes[0] || "" }));
      if (old) setExtra(old.extra);
    } catch (problem) {
      setLoadError(problem instanceof Error ? problem.message : "Could not load.");
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (session?.accessToken) void load();
  }, [session?.accessToken, country.code, load]);

  const rule = state?.rule;
  const app = state?.application;
  const bicycle = form.vehicleType === "Bicycle";
  const set = (key: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const steps = useMemo(() => {
    if (!rule) return [];
    return [
      rule.requireIdPhoto && { kind: "id" as const, title: `${rule.idLabel}, front`, text: `Take a clear photo of the front of your ${rule.idLabel}.`, icon: IdCard, instruction: `Put your ${rule.idLabel} flat, fill the screen, no glare. All four corners and the numbers must be readable.` },
      rule.requireIdPhoto && { kind: "id-back" as const, title: `${rule.idLabel}, back`, text: `The back of your ${rule.idLabel}.`, icon: IdCard, instruction: `Turn the ${rule.idLabel} over, fill the screen, no glare.` },
      rule.requireFace && { kind: "face" as const, title: "Face scan 1: look straight", text: "A live scan of your face, in three steps. Photos from your gallery are not accepted. Take off glasses and any mask or cap.", icon: ScanFace, instruction: "Look straight at the camera and hold still." },
      rule.requireFace && { kind: "face-left" as const, title: "Face scan 2: turn left", text: "Turn your head to YOUR LEFT.", icon: ScanFace, instruction: "Slowly turn your head to YOUR LEFT, then hold still." },
      rule.requireFace && { kind: "face-right" as const, title: "Face scan 3: turn right", text: "Turn your head to YOUR RIGHT.", icon: ScanFace, instruction: "Slowly turn your head to YOUR RIGHT, then hold still." },
      ...(rule.requireLicense && !bicycle ? [
        { kind: "license" as const, title: "Driving licence", text: "The front of your driving licence. It must not be expired.", icon: IdCard, instruction: "Put your licence flat, fill the screen, no glare. The number and expiry date must be readable." },
        { kind: "vehicle" as const, title: "Your vehicle", text: "A photo of the vehicle you will ride, with the number plate readable.", icon: Truck, instruction: "Stand a few steps back so the whole vehicle and its number plate are in the picture." },
        { kind: "registration" as const, title: "Vehicle registration", text: "The registration book or smart card of the vehicle.", icon: FileText, instruction: "Put the registration flat, fill the screen. The owner name, number and chassis number must be readable." },
      ] : []),
    ].filter(Boolean) as Array<{ kind: PhotoKind; title: string; text: string; icon: React.ComponentType<{ className?: string }>; instruction: string }>;
  }, [rule, bicycle]);

  async function sendPhoto(kind: PhotoKind, image: string) {
    setCapturing(null);
    setSending(kind);
    setError("");
    try {
      await riderApi("photo", { kind, image });
      setPreviews((prev) => ({ ...prev, [kind]: image }));
      setState((prev) => prev && { ...prev, photos: { ...prev.photos, [kind]: true } });
      // The face scan runs on by itself: straight, then left, then right.
      const next = kind === "face" ? "face-left" : kind === "face-left" ? "face-right" : null;
      if (next && scanning) setCapturing(next);
      else setScanning(false);
    } catch (problem) {
      setScanning(false);
      setError(problem instanceof Error ? problem.message : "The photo could not be sent.");
    } finally {
      setSending(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const next = await riderApi<RiderState>("apply", { ...form, extra, faceChallenge: "turn-both", country: country.code }, "PUT");
      setState(next);
      window.scrollTo({ top: 0 });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The request could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  if (!session?.accessToken) {
    return (
      <PageShell title="Become a rider" icon={Bike}>
        <Card><p className="text-sm text-shade-300">Sign in to MsgMart first, then come back here.</p></Card>
      </PageShell>
    );
  }

  // The rider request and its approval are filed under the phone number, so the number comes first.
  if (session.phoneSet === false && !app) {
    return (
      <PageShell title="Become a rider" icon={Bike}>
        <Card icon={IdCard} title="Add your phone number first" description="MsgMart needs your phone number to keep your rider request and to reach you about deliveries.">
          <Link href="/chats?tab=settings" className="flex h-11 items-center justify-center rounded-full bg-brand-600 text-sm font-medium text-white hover:bg-brand-500">Go to Settings and add it</Link>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell title="Become a rider" subtitle="Deliver orders and earn" icon={Bike}>
      {!state && !loadError && <p className="flex justify-center py-10 text-shade-400"><Loader2 className="size-5 animate-spin" /></p>}
      {loadError && <Card><p role="alert" className="text-sm text-rose-300">{loadError}</p><Button onClick={() => void load()} className="mt-3 rounded-full">Try again</Button></Card>}

      {rule && !rule.enabled && <Card><p className="text-sm text-shade-300">MsgMart is not taking riders in {country.name} yet. Check again later.</p></Card>}

      {rule?.enabled && app?.status === "approved" && <Inbox />}

      {rule?.enabled && app?.status === "approved" && (
        <Card tone="plain" icon={CheckCircle2} title="You are a MsgMart rider" description={`Approved${app.decidedAt ? ` on ${new Date(app.decidedAt).toLocaleDateString()}` : ""}.`}>
          <p className="text-sm text-shade-300">{app.fullName} · {app.vehicleType}{app.vehicleNumber ? ` ${app.vehicleNumber}` : ""} · {app.city}</p>
          <p className="mt-2 text-xs text-shade-500">To change your details, write to MsgMart support.</p>
        </Card>
      )}

      {rule?.enabled && app?.status === "approved" && <Deliveries />}
      {rule?.enabled && app?.status === "approved" && <Earnings />}
      {rule?.enabled && (app?.status === "approved" || app?.status === "pending") && <PayoutDetails />}

      {rule?.enabled && app?.status === "pending" && (
        <Card icon={Clock} title="Your request is being checked" description="The MsgMart team is reading your details and photos. You will get a notification when it is decided.">
          <p className="text-sm text-shade-300">{app.fullName} · {app.vehicleType} · {app.city}</p>
        </Card>
      )}

      {rule?.enabled && app?.status === "rejected" && (
        <Card tone="danger" icon={XCircle} title="Your request was not accepted" description={app.adminNote || "Fix the details and send it again."} />
      )}

      {rule?.enabled && state && app?.status !== "approved" && app?.status !== "pending" && (
        <form onSubmit={submit} className="space-y-5">
          <Card title="Your details" description={`You must be at least ${rule.minAge} years old.`}>
            <div className="space-y-3">
              <Label text="Full name (as on your ID)"><Input value={form.fullName} onChange={set("fullName")} maxLength={80} required className={field} /></Label>
              <Label text={`${rule.idLabel} number`}><Input value={form.idNumber} onChange={set("idNumber")} maxLength={30} required placeholder={rule.idExample} inputMode="text" className={field} /></Label>
              <Label text="Date of birth"><Input type="date" value={form.birthDate} onChange={set("birthDate")} required className={field} /></Label>
              <Label text="City"><Input value={form.city} onChange={set("city")} maxLength={60} required className={field} /></Label>
              <Label text="Home address"><Input value={form.address} onChange={set("address")} maxLength={200} required className={field} /></Label>
              <Label text="Phone of a family member (emergency)"><Input value={form.emergencyContact} onChange={set("emergencyContact")} maxLength={32} inputMode="tel" className={field} /></Label>
              {rule.extraFields.map((label) => (
                <Label key={label} text={label}><Input value={extra[label] ?? ""} onChange={(event) => setExtra((prev) => ({ ...prev, [label]: event.target.value }))} maxLength={120} required className={field} /></Label>
              ))}
            </div>
          </Card>

          <Card title="Your vehicle">
            <div className="space-y-3">
              <Label text="Vehicle">
                <select value={form.vehicleType} onChange={set("vehicleType")} required className={cn(field, "w-full rounded-md border px-3")}>
                  {rule.vehicleTypes.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </Label>
              {!bicycle && <Label text="Vehicle number"><Input value={form.vehicleNumber} onChange={set("vehicleNumber")} maxLength={30} required className={field} /></Label>}
              {!bicycle && rule.requireLicense && <Label text="Driving licence number"><Input value={form.licenseNumber} onChange={set("licenseNumber")} maxLength={40} required className={field} /></Label>}
              {!bicycle && rule.requireLicense && <Label text="Licence expiry date"><Input type="date" value={form.licenseExpiry} onChange={set("licenseExpiry")} required className={field} /></Label>}
              {!bicycle && rule.requireLicense && <Label text="Owner name on the vehicle registration"><Input value={form.registrationOwner} onChange={set("registrationOwner")} maxLength={80} required className={field} /></Label>}
              {!bicycle && rule.requireLicense && <Label text="Chassis number (on the registration)"><Input value={form.chassisNumber} onChange={set("chassisNumber")} maxLength={40} required className={field} /></Label>}
            </div>
          </Card>

          {steps.length > 0 && (
            <Card title="Check that it is you" description="Only the MsgMart team sees these pictures. They are used to check your identity and nothing else.">
              <div className="space-y-3">
                {steps.map(({ kind, title, text, icon: Icon }) => {
                  const done = state.photos[kind];
                  return (
                    <div key={kind} className="flex items-center gap-3 rounded-2xl border border-shade-800 bg-shade-950/50 p-3">
                      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", done ? "bg-emerald-500/15 text-emerald-300" : "bg-brand-500/15 text-brand-300")}><Icon className="size-5" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white">{title} {done && <span className="text-xs text-emerald-300">· done</span>}</p>
                        <p className="text-[11px] leading-snug text-shade-400">{text}</p>
                      </div>
                      {previews[kind] && <img src={previews[kind]} alt="" className="size-11 shrink-0 rounded-lg object-cover" />}
                      <Button type="button" variant="outline" disabled={sending !== null} onClick={() => { setError(""); setScanning(kind === "face"); setCapturing(kind); }} className="shrink-0 rounded-full border-shade-700 text-xs">
                        {sending === kind ? <Loader2 className="size-4 animate-spin" /> : done ? "Retake" : "Start"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <Button type="submit" disabled={busy} className="h-12 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500">
            {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />} {app?.status === "rejected" ? "Send again" : "Send my request"}
          </Button>
          <p className="px-1 text-center text-[11px] leading-snug text-shade-500">By sending, you agree that MsgMart keeps your ID number, photos and details to check you, and deletes them when you delete your account. See the Privacy Policy.</p>
        </form>
      )}

      {capturing && <LiveCapture mode={capturing} instruction={steps.find((step) => step.kind === capturing)?.instruction ?? ""} onDone={(image) => void sendPhoto(capturing, image)} onClose={() => { setCapturing(null); setScanning(false); }} />}
    </PageShell>
  );
}
