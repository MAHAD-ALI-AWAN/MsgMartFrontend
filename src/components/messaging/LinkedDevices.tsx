"use client";

// Settings › Linked devices. A new device shows a QR code here; a linked one scans it.
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Laptop, LockKeyhole, Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inviteLoginToken, linkCode, newInvite, type LinkedDevice } from "@/hooks/use-secure-chat";
import { apiClient } from "@/lib/api";
import { getAccessToken } from "@/lib/session";
import { cn } from "@/lib/utils";
import { useMessaging } from "./MessagingProvider";
import { QrScanner } from "./QrScanner";

const dialogClass = "max-w-sm border-shade-800 bg-shade-950 text-shade-100";
/** A linked device's one-time code is good for this long. */
const INVITE_MS = 2 * 60 * 1000;
const INVITE_CHECK_MS = 2000;

type Way = "show" | "scan";

function WaySwitch({ way, onChange }: { way: Way; onChange: (way: Way) => void }) {
  return (
    <div role="tablist" className="mx-auto grid w-full max-w-72 grid-cols-2 rounded-full bg-shade-900 p-1 text-sm">
      {(["show", "scan"] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={way === id}
          onClick={() => onChange(id)}
          className={cn("rounded-full py-1.5", way === id ? "bg-brand-600 text-white" : "text-shade-400 hover:text-shade-200")}
        >
          {id === "show" ? "Show code" : "Scan code"}
        </button>
      ))}
    </div>
  );
}

function QrImage({ text, label, size = 264 }: { text: string; label: string; size?: number }) {
  const [image, setImage] = useState({ text: "", url: "" });

  useEffect(() => {
    if (!text) return;
    let active = true;
    void import("qrcode")
      .then((QRCode) => QRCode.toDataURL(text, { margin: 1, width: size, errorCorrectionLevel: "M" }))
      .then((url) => active && setImage({ text, url }));
    return () => {
      active = false;
    };
  }, [text, size]);

  return (
    <div className="mx-auto flex items-center justify-center rounded-2xl bg-white p-2" style={{ width: size + 16, height: size + 16 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image.text === text && image.url ? <img src={image.url} alt={label} className="size-full" data-testid="link-qr" /> : <span className="text-xs text-shade-500">Making code...</span>}
    </div>
  );
}

function DeviceIcon({ label }: { label: string }) {
  const Icon = /Android|iPhone/.test(label) ? Smartphone : /Mac|Windows|Linux/.test(label) ? Monitor : Laptop;
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-shade-800 text-shade-300">
      <Icon className="size-5" />
    </span>
  );
}

/** This device, waiting: shows its own code, or scans a linked device's one-time code. */
function ShowCode() {
  const { secure } = useMessaging();
  const [way, setWay] = useState<Way>("show");
  const [scanned, setScanned] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="space-y-5 px-5 py-6">
      <WaySwitch way={way} onChange={(next) => { setWay(next); setError(""); }} />
      {way === "show" ? (
        <>
          <QrImage text={secure.qr} label="Code to link this device" />
          <ol className="list-decimal space-y-2 pl-5 text-sm text-shade-300">
            <li>Open MsgMart on the device you already use</li>
            <li>
              Go to <span className="font-medium text-white">Settings › Linked devices › Link a device</span>
            </li>
            <li>
              Choose <span className="font-medium text-white">Scan code</span> and point it at this code
            </li>
          </ol>
          <p className="text-center text-xs text-shade-500">
            Can&apos;t scan? Check the code there is <span className="font-mono text-shade-300" data-testid="link-code">{secure.code}</span>
          </p>
        </>
      ) : scanned ? (
        <div className="space-y-2 py-6 text-center">
          <CheckCircle2 className="mx-auto size-12 text-brand-400" />
          <p className="text-sm text-white">Code scanned</p>
          <p className="text-xs text-shade-400">Keep the code open on your other device for a moment. This device links by itself.</p>
        </div>
      ) : (
        <>
          <p className="text-center text-xs text-shade-400">
            On the device you already use, open <span className="text-shade-200">Settings › Linked devices › Link a device</span> and choose <span className="text-shade-200">Show code</span>. Then scan it here.
          </p>
          <QrScanner
            onResult={async (text) => {
              setError("");
              try {
                await secure.answerInvite(text);
                setScanned(true);
              } catch (problem) {
                setError(problem instanceof Error ? problem.message : "The code could not be used.");
              }
            }}
          />
          {error && <p className="text-center text-xs text-rose-300" role="alert">{error}</p>}
        </>
      )}
      <div className="border-t border-shade-800 pt-4">
        <p className="text-xs text-shade-500">Don&apos;t have your other device any more? Use only this one; the others are logged out.</p>
        <Button type="button" size="sm" variant="ghost" onClick={() => {
          if (!window.confirm("Use only this device? All your other devices will be logged out.")) return;
          setError("");
          secure.useOnlyThis().catch((problem: Error) => setError(problem.message));
        }} className="mt-2 px-0 text-brand-300 hover:bg-transparent">
          Use only this device
        </Button>
      </div>
    </div>
  );
}

/** A linked device's one-time code; links whichever waiting device scans it. */
function ShowInvite({ onLinked }: { onLinked: (device: LinkedDevice) => void }) {
  const { secure, refreshDevices } = useMessaging();
  const [invite, setInvite] = useState(newInvite);
  const [left, setLeft] = useState(INVITE_MS / 1000);
  const [error, setError] = useState("");
  const latest = useRef({ secure, onLinked, refreshDevices });
  useEffect(() => {
    latest.current = { secure, onLinked, refreshDevices };
  });

  // The server holds a token made from this code, so a new device can sign in by scanning it.
  useEffect(() => {
    void inviteLoginToken(invite)
      .then((token) => apiClient.post("/auth/link-invite", { token }, getAccessToken()))
      .catch((problem: Error) => setError(problem.message));
  }, [invite]);

  useEffect(() => {
    const started = Date.now();
    let busy = false;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.round((INVITE_MS - (Date.now() - started)) / 1000));
      setLeft(remaining);
      // A used-up code is replaced, so an old photo of it is worthless.
      if (remaining === 0) return setInvite(newInvite());
      if (busy) return;
      busy = true;
      latest.current.secure
        .approveByInvite(invite)
        .then(async (device) => {
          if (!device) return;
          await latest.current.refreshDevices();
          latest.current.onLinked(device);
        })
        .catch((problem: Error) => setError(problem.message))
        .finally(() => {
          busy = false;
        });
    }, INVITE_CHECK_MS);
    return () => clearInterval(timer);
  }, [invite]);

  return (
    <div className="space-y-3">
      <QrImage text={invite} label="One-time code for a new device" size={232} />
      <p className="text-center text-xs text-shade-400">
        On the new device, open MsgMart and tap <span className="text-shade-200">Scan QR to sign in</span> on the login screen, then point it here.
      </p>
      <p className="text-center text-[11px] text-shade-500" role="timer">
        New code in {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </p>
      {error && <p className="text-center text-xs text-rose-300" role="alert">{error}</p>}
    </div>
  );
}

function Scan({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { secure, refreshDevices } = useMessaging();
  const [error, setError] = useState("");
  const [linked, setLinked] = useState<LinkedDevice | null>(null);
  const [way, setWay] = useState<Way>("show");

  const close = () => {
    setError("");
    setLinked(null);
    setWay("show");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="text-base text-white">{linked ? "Device linked" : "Link a device"}</DialogTitle>
          <DialogDescription className="text-xs text-shade-400">
            {linked
              ? "It now gets your new messages."
              : way === "show"
                ? "Let the new device scan this code."
                : "On the new device, sign in with your number. Then point this camera at the code it shows."}
          </DialogDescription>
        </DialogHeader>
        {linked ? (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto size-14 text-brand-400" />
            <p className="text-sm text-white">{linked.label || "Device"}</p>
            <Button type="button" onClick={close} className="w-full bg-brand-600 text-white hover:bg-brand-500">
              Done
            </Button>
          </div>
        ) : (
          open && (
            <>
              <WaySwitch way={way} onChange={(next) => { setWay(next); setError(""); }} />
              {way === "show" ? (
                <ShowInvite onLinked={setLinked} />
              ) : (
              <QrScanner
                onResult={async (text) => {
                  setError("");
                  try {
                    setLinked(await secure.approveScanned(text));
                    await refreshDevices();
                  } catch (problem) {
                    setError(problem instanceof Error ? problem.message : "The device could not be linked.");
                  }
                }}
              />
              )}
              {error && <p className="text-center text-xs text-rose-300" role="alert">{error}</p>}
            </>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}

/** One of my devices; tapping it offers to log it out, or to link it by its code. */
function DeviceDialog({ device, onClose }: { device: LinkedDevice | null; onClose: () => void }) {
  const { secure, refreshDevices } = useMessaging();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!device) return;
    void linkCode(device.deviceKeys.keys?.[`curve25519:${device.deviceId}`] ?? "").then(setCode);
  }, [device]);

  const run = (task: () => Promise<unknown>) => {
    setError("");
    task()
      .then(refreshDevices)
      .then(onClose)
      .catch((problem: Error) => setError(problem.message));
  };

  return (
    <Dialog open={Boolean(device)} onOpenChange={(next) => !next && onClose()}>
      {device && (
        <DialogContent className={dialogClass}>
          <DialogHeader>
            <DialogTitle className="text-base text-white">{device.label || "Device"}</DialogTitle>
            <DialogDescription className="text-xs text-shade-400">
              {device.approved ? "Linked to your account." : `Waiting to be linked. Link it only if it shows the code ${code}.`}
            </DialogDescription>
          </DialogHeader>
          {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
          <div className="flex flex-col gap-2">
            {!device.approved && (
              <Button type="button" onClick={() => run(() => secure.approveDevice(device))} className="bg-brand-600 text-white hover:bg-brand-500">
                Link with code {code}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => run(() => secure.removeDevice(device.deviceId))} className="border-rose-500/40 bg-shade-900 text-rose-300">
              Log out
            </Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function LinkedDevices() {
  const { devices, refreshDevices, secure } = useMessaging();
  const [scanning, setScanning] = useState(false);
  const [chosen, setChosen] = useState<LinkedDevice | null>(null);
  const current = secure.deviceId();
  const ready = secure.status === "ready";

  useEffect(() => {
    if (ready) void refreshDevices().catch(() => undefined);
    // Asked once when opened; the list also refreshes by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (secure.status === "pending") return <ShowCode />;
  if (secure.status === "removed") {
    return (
      <div className="space-y-3 px-5 py-8 text-center">
        <p className="text-sm text-shade-300">This device was logged out of your account.</p>
        <Button type="button" onClick={secure.relink} className="bg-brand-600 text-white hover:bg-brand-500">
          Link it again
        </Button>
      </div>
    );
  }
  if (!ready) {
    const note = {
      "signed-out": "Sign in to link devices.",
      starting: "Setting up secure messaging...",
      "other-tab": "MsgMart is open in another tab.",
      error: "Secure messaging could not start. Reload to try again.",
    }[secure.status as "signed-out" | "starting" | "other-tab" | "error"];
    return <p className="px-4 py-8 text-center text-xs text-shade-500" role="status">{note}</p>;
  }

  const others = devices.filter((device) => device.deviceId !== current);

  return (
    <>
      <div className="flex flex-col items-center gap-3 border-b border-shade-800 px-5 py-7 text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-brand-500/10 text-brand-400">
          <Laptop className="size-10" />
        </span>
        <p className="text-sm text-shade-300">Use MsgMart on other devices: another browser, a laptop or a second phone.</p>
        <Button type="button" onClick={() => setScanning(true)} className="w-full max-w-60 rounded-full bg-brand-600 text-white hover:bg-brand-500">
          Link a device
        </Button>
      </div>

      <div className="px-4 pt-4 pb-1 text-xs font-medium text-shade-500">Device status</div>
      {others.length === 0 && <p className="px-4 pb-3 text-xs text-shade-500">No other devices yet.</p>}
      {others.map((device) => (
        <button key={device.deviceId} type="button" onClick={() => setChosen(device)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-shade-900">
          <DeviceIcon label={device.label} />
          <span className="min-w-0">
            <span className="block truncate text-sm text-white">{device.label || "Device"}</span>
            <span className={device.approved ? "block text-xs text-shade-500" : "block text-xs text-amber-300"}>
              {device.approved ? "Linked" : "Waiting · scan its code to link"}
            </span>
          </span>
        </button>
      ))}
      <p className="flex items-start gap-2 px-4 py-4 text-[11px] text-shade-500">
        <LockKeyhole className="mt-0.5 size-3 shrink-0" />
        Your personal messages are end-to-end encrypted on all your devices. A new device gets messages from when it is linked; use Chat backup to bring older ones.
      </p>

      <Scan open={scanning} onClose={() => setScanning(false)} />
      <DeviceDialog device={chosen} onClose={() => setChosen(null)} />
    </>
  );
}
