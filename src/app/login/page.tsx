"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MessageSquare, User, Lock, ArrowRight, Mail, Sparkles, Eye, EyeOff, ScanLine } from "lucide-react";
import { QrScanner } from "@/components/messaging/QrScanner";
import { inviteLoginToken, isInviteQr, SCANNED_INVITE_KEY } from "@/hooks/use-secure-chat";
import { apiClient } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { writeStored } from "@/lib/local-store";
import { LINK_KEY, saveSession } from "@/lib/session";
import { isValidUsername, usernameLogin, usernameSignup, USERNAME_HINT } from "@/data/login";
import { cn } from "@/lib/utils";

const SECURITY_NOTES = [
  "One username and password for your account",
  "A code is emailed each time you sign in, for safety",
];

function goToCode(router: ReturnType<typeof useRouter>, username: string, sent: { message: string; developmentCode?: string }, replace = false) {
  const params = new URLSearchParams({ username, sent: sent.message });
  if (replace) params.set("replace", "1");
  if (sent.developmentCode) params.set("code", sent.developmentCode);
  router.push(`/verify-login-code?${params.toString()}`);
}

/** Shown when the username does not exist, offering to create the account on the spot. */
function CreateAccountModal({
  username,
  password,
  onClose,
}: {
  username: string;
  password: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError("");
    const result = await usernameSignup(username, password, email.trim());
    setBusy(false);
    if (!result.sent) {
      setError(result.message);
      return;
    }
    // A brand-new account has no other device to link to.
    writeStored(LINK_KEY, false);
    goToCode(router, username, result);
  }

  return (
    <div role="dialog" aria-label="Create account" className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4" onClick={onClose}>
      <form onSubmit={create} onClick={(event) => event.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-2xl border border-shade-700 bg-shade-900 p-5 text-sm text-shade-100">
        <div className="flex items-center gap-2 text-white">
          <Sparkles className="size-4 text-brand-400" />
          <p className="font-semibold">No account called @{username}</p>
        </div>
        <p className="text-xs text-shade-400">Create it with this username and password? We just need your email, to send sign-in codes to.</p>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade-500" />
          <Input
            type="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-10 border-shade-800 bg-shade-950 pl-9 text-sm text-white placeholder:text-shade-500 focus-visible:border-brand-500/60 focus-visible:ring-0"
          />
        </div>
        {error && <p className="text-xs text-rose-400">{error}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-shade-700 px-3 py-2 text-xs font-medium text-shade-300 hover:bg-shade-800">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="flex-1 rounded-xl bg-brand-500 px-3 py-2 text-xs font-semibold text-shade-950 hover:bg-brand-400 disabled:opacity-60">
            {busy ? "Creating..." : "Create account"}
          </button>
        </div>
      </form>
    </div>
  );
}

/** Signs this device in by scanning the QR code another signed-in device shows (Settings › Linked devices). */
function ScanToSignIn({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function scanned(text: string) {
    if (!isInviteQr(text)) return setError("This is not a MsgMart sign-in code. On your other device open Settings › Linked devices › Link a device.");
    try {
      const result = await apiClient.post<{ accessToken: string; user: { id: number; username: string; email: string; phone: string; phoneSet: boolean } }>("/auth/link-login", { token: await inviteLoginToken(text) });
      // This device then waits for the one that showed the code to approve it, which it does by itself.
      sessionStorage.setItem(SCANNED_INVITE_KEY, text.trim());
      writeStored(LINK_KEY, true);
      saveSession({ phone: result.user.phone, accessToken: result.accessToken, userId: result.user.id, username: result.user.username, email: result.user.email, phoneSet: result.user.phoneSet });
      setDone(true);
      window.setTimeout(() => router.replace("/chats"), 400);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not sign in with this code.");
    }
  }

  return (
    <div role="dialog" aria-label="Scan to sign in" className="fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4" onClick={onClose}>
      <div onClick={(event) => event.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-2xl border border-shade-700 bg-shade-900 p-5 text-sm text-shade-100">
        <p className="font-semibold text-white">Scan QR to sign in</p>
        <p className="text-xs text-shade-400">On your other device open <span className="text-shade-200">Settings › Linked devices › Link a device</span> and point this camera at the code it shows.</p>
        {done ? (
          <p className="py-8 text-center text-brand-300">Signed in. Opening your chats…</p>
        ) : error ? (
          // One try per scan: the camera stays off until the person asks to scan again.
          <div className="space-y-3 py-4 text-center">
            <p role="alert" className="text-xs text-rose-300">{error}</p>
            <button type="button" onClick={() => setError("")} className="rounded-xl bg-brand-500 px-4 py-2 text-xs font-semibold text-shade-950 hover:bg-brand-400">Scan again</button>
          </div>
        ) : (
          <QrScanner onResult={scanned} />
        )}
        <button type="button" onClick={onClose} className="w-full rounded-xl border border-shade-700 px-3 py-2 text-xs font-medium text-shade-300 hover:bg-shade-800">Cancel</button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [offerCreate, setOfferCreate] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [scanning, setScanning] = useState(false);
  /** The account is signed in on another phone: offer to sign that one out. */
  const [elsewhere, setElsewhere] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement> | null, replaceOther = false) {
    e?.preventDefault();
    const name = username.trim();
    if (!isValidUsername(name)) {
      setIsError(true);
      setStatusMessage(`Enter a username (${USERNAME_HINT}).`);
      return;
    }
    if (password.length < 6) {
      setIsError(true);
      setStatusMessage("Your password should be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    setIsError(false);
    setStatusMessage("");
    setElsewhere(false);
    const outcome = await usernameLogin(name, password, replaceOther);
    setIsSubmitting(false);

    if (!outcome.ok) {
      if (outcome.noAccount) {
        setOfferCreate(true);
        return;
      }
      setIsError(true);
      setStatusMessage(outcome.message);
      setElsewhere(Boolean(outcome.elsewhere));
      return;
    }
    // A sign-in confirmed with its code is let straight in; only a scanned code waits for approval.
    writeStored(LINK_KEY, false);
    goToCode(router, name, outcome.result, replaceOther);
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-shade-100 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-500/30 bg-brand-500/15 text-brand-400 shadow-lg">
            <MessageSquare className="h-6 w-6" />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-white">Sign in to MsgMart</h1>
            <Badge variant="outline" className="border-shade-800 bg-shade-900 text-[11px] font-medium text-shade-400">
              Username
            </Badge>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-shade-400 sm:text-sm">
            Enter your username and password. No account yet? We&apos;ll offer to make one.
          </p>
        </div>

        <Card className="border-shade-800 bg-shade-900/60 shadow-2xl">
          <CardHeader className="space-y-1 border-b border-shade-800/80 pb-4">
            <CardTitle className="text-base font-semibold text-white">Username &amp; password</CardTitle>
            <CardDescription className="text-xs text-shade-400">A code will be emailed to confirm it&apos;s you.</CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade-500" />
                <Input
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username"
                  className="h-10 border-shade-800 bg-shade-950 pl-9 text-sm text-white placeholder:text-shade-500 focus-visible:border-brand-500/60 focus-visible:ring-0"
                />
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade-500" />
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                  className="h-10 border-shade-800 bg-shade-950 pl-9 pr-10 text-sm text-white placeholder:text-shade-500 focus-visible:border-brand-500/60 focus-visible:ring-0"
                />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-shade-400 hover:text-white">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {statusMessage && (
                <p className={cn("text-xs", isError ? "text-rose-400" : "text-brand-400")}>{statusMessage}</p>
              )}

              {elsewhere && (
                <Button type="button" disabled={isSubmitting} onClick={() => void handleSubmit(null, true)} className="h-10 w-full rounded-xl bg-rose-600 text-sm font-medium text-white hover:bg-rose-500">
                  Sign out the other phone and sign in here
                </Button>
              )}
              <Button type="submit" disabled={isSubmitting} className="h-10 w-full gap-1.5 rounded-xl bg-brand-500 text-sm font-medium text-shade-950 hover:bg-brand-400">
                <span>{isSubmitting ? "Checking..." : "Continue"}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button type="button" variant="outline" onClick={() => setScanning(true)} className="h-10 w-full gap-2 rounded-xl border-shade-700 bg-transparent text-sm text-shade-200 hover:bg-shade-800">
                <ScanLine className="h-4 w-4" /> Scan QR to sign in
              </Button>
              <p className="text-center text-[11px] text-shade-500">
                By continuing you agree to the <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
              </p>
            </form>
          </CardContent>

          <CardFooter className="flex-col items-start gap-2.5 border-t border-shade-800/80 pt-4 text-xs text-shade-400">
            {SECURITY_NOTES.map((note) => (
              <div key={note} className="flex items-center gap-2">
                <span className="text-brand-400">•</span>
                <span>{note}</span>
              </div>
            ))}
          </CardFooter>
        </Card>
      </div>

      {scanning && <ScanToSignIn onClose={() => setScanning(false)} />}

      {offerCreate && (
        <CreateAccountModal username={username.trim()} password={password} onClose={() => setOfferCreate(false)} />
      )}
    </div>
  );
}
