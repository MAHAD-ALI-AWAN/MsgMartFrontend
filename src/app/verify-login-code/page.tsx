"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { MessageSquare, ShieldCheck, ArrowRight, ArrowLeft } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { verifyLoginCode } from "@/data/login";
import { cn } from "@/lib/utils";
import { saveSession } from "@/lib/session";

const CODE_LENGTH = 6;

function VerifyLoginCodeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const username = searchParams.get("username")?.trim() ?? "";
  const developmentCode = searchParams.get("code")?.trim();
  const sentMessage = searchParams.get("sent")?.trim();
  const replaceOther = searchParams.get("replace") === "1";

  const [code, setCode] = useState<string>(developmentCode ?? "");
  const [statusMessage, setStatusMessage] = useState<string>(
    developmentCode ? `Development code: ${developmentCode}` : sentMessage || "Enter the code sent to your email.",
  );
  const [isError, setIsError] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!username) router.replace("/login");
  }, [username, router]);

  async function handleVerifyCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.length !== CODE_LENGTH) {
      setIsError(true);
      setStatusMessage(`Enter the ${CODE_LENGTH}-digit code.`);
      return;
    }
    setIsSubmitting(true);
    const res = await verifyLoginCode(username, code, replaceOther);
    setIsSubmitting(false);

    if (!res.verified || !res.user) {
      setIsError(true);
      setStatusMessage(res.message);
      return;
    }

    setIsError(false);
    setStatusMessage(res.message);
    saveSession({
      phone: res.user.phone,
      accessToken: res.accessToken ?? "",
      userId: res.user.id,
      username: res.user.username,
      email: res.user.email,
      phoneSet: res.user.phoneSet,
    });
    window.setTimeout(() => router.replace("/chats"), 400);
  }

  if (!username) return null;

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-shade-100 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-500/30 bg-brand-500/15 text-brand-400 shadow-lg">
            <MessageSquare className="h-6 w-6" />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-white">Check your email</h1>
            <Badge variant="outline" className="border-shade-800 bg-shade-900 text-[11px] font-medium text-shade-400">
              Email code
            </Badge>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-shade-400 sm:text-sm">
            We emailed a {CODE_LENGTH}-digit code to confirm it&apos;s you, @{username}.
          </p>
        </div>

        <Card className="border-shade-800 bg-shade-900/60 shadow-2xl">
          <CardHeader className="space-y-1 border-b border-shade-800/80 pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-white">Verification code</CardTitle>
              <Link href="/login" className="inline-flex items-center gap-1 text-xs font-medium text-brand-400 hover:text-brand-300">
                <ArrowLeft className="h-3 w-3" />
                <span>Back</span>
              </Link>
            </div>
            <CardDescription className="text-xs text-shade-400">Enter the code to sign in.</CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="relative">
                <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade-500" />
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={CODE_LENGTH}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 6-digit code"
                  className="h-11 border-shade-800 bg-shade-950 pl-9 font-mono text-base tracking-[0.35em] text-white placeholder:tracking-normal placeholder:text-shade-500 focus-visible:border-brand-500/60 focus-visible:ring-0"
                />
              </div>

              {statusMessage && (
                <p className={cn("text-xs", isError ? "text-rose-400" : "text-brand-400")}>{statusMessage}</p>
              )}

              <Button type="submit" disabled={isSubmitting} className="h-10 w-full gap-1.5 rounded-xl bg-brand-500 text-sm font-medium text-shade-950 hover:bg-brand-400">
                <span>{isSubmitting ? "Verifying..." : "Verify & Continue"}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="flex items-center justify-center">
          <Link href="/login" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-xs text-shade-400 hover:bg-shade-900 hover:text-white")}>
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyLoginCodePage() {
  return (
    <Suspense fallback={<div className="flex flex-1 items-center justify-center text-xs text-shade-400">Loading...</div>}>
      <VerifyLoginCodeContent />
    </Suspense>
  );
}
