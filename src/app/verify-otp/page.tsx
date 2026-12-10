"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  MessageSquare,
  ShieldCheck,
  ArrowRight,
  RotateCcw,
  ArrowLeft,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LOGIN_DUMMY_DATA,
  requestLoginOtp,
  verifyLoginOtp,
} from "@/data/login";
import { cn } from "@/lib/utils";
import { saveSession } from "@/lib/session";

function VerifyOtpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const displayPhone = searchParams.get("phone")?.trim() ?? "";
  const developmentOtp = searchParams.get("otp")?.trim();

  const [otp, setOtp] = useState<string>(
    developmentOtp ?? ""
  );
  const [countdown, setCountdown] = useState<number>(
    LOGIN_DUMMY_DATA.resendSeconds
  );
  const [statusMessage, setStatusMessage] = useState<string>(
    developmentOtp
      ? `Development OTP: ${developmentOtp}`
      : `Enter the 6-digit code sent to ${displayPhone}.`
  );
  const [isError, setIsError] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  // Opened without a number: there is nothing to verify.
  useEffect(() => {
    if (!displayPhone) router.replace("/login");
  }, [displayPhone, router]);

  async function handleResendCode() {
    if (countdown > 0 || isSubmitting) return;
    setIsSubmitting(true);
    setIsError(false);
    const res = await requestLoginOtp(displayPhone);
    setIsSubmitting(false);
    setIsError(!res.sent);
    setStatusMessage(res.developmentOtp ? `Development OTP: ${res.developmentOtp}` : res.message);
    if (!res.sent) return;
    if (res.developmentOtp) setOtp(res.developmentOtp);
    setCountdown(LOGIN_DUMMY_DATA.resendSeconds);
  }

  async function handleVerifyCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (otp.length !== LOGIN_DUMMY_DATA.otpLength) {
      setIsError(true);
      setStatusMessage(`Enter the ${LOGIN_DUMMY_DATA.otpLength}-digit code.`);
      return;
    }
    setIsSubmitting(true);
    const res = await verifyLoginOtp(displayPhone, otp);
    setIsSubmitting(false);

    if (!res.verified) {
      setIsError(true);
      setStatusMessage(res.message);
      return;
    }

    setIsError(false);
    setStatusMessage(res.message);
    saveSession(res.user?.phone ?? displayPhone, res.accessToken, res.user?.id);
    window.setTimeout(() => {
      router.push("/chats");
    }, 500);
  }

  if (!displayPhone) return null;

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-shade-100 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-500/30 bg-brand-500/15 text-brand-400 shadow-lg">
            <MessageSquare className="h-6 w-6" />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Verify your number
            </h1>
            <Badge
              variant="outline"
              className="border-shade-800 bg-shade-900 text-[11px] font-medium text-shade-400"
            >
              OTP
            </Badge>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-shade-400 sm:text-sm">
            We sent a {LOGIN_DUMMY_DATA.otpLength}-digit verification code to{" "}
            <span className="font-medium text-shade-200">{displayPhone}</span>.
          </p>
        </div>

        <Card className="border-shade-800 bg-shade-900/60 shadow-2xl">
          <CardHeader className="space-y-1 border-b border-shade-800/80 pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-white">
                Verification code
              </CardTitle>
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-400 hover:text-brand-300"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Change number</span>
              </Link>
            </div>
            <CardDescription className="text-xs text-shade-400">
              Enter the code to access your active threads and orders.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-shade-400">
                    {LOGIN_DUMMY_DATA.otpLength}-Digit OTP
                  </span>
                </div>

                <div className="relative">
                  <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade-500" />
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={LOGIN_DUMMY_DATA.otpLength}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="Enter 6-digit code"
                    className="h-11 border-shade-800 bg-shade-950 pl-9 font-mono text-base tracking-[0.35em] text-white placeholder:tracking-normal placeholder:text-shade-500 focus-visible:border-brand-500/60 focus-visible:ring-0"
                  />
                </div>
              </div>

              {statusMessage && (
                <p
                  className={cn(
                    "text-xs",
                    isError ? "text-rose-400" : "text-brand-400"
                  )}
                >
                  {statusMessage}
                </p>
              )}

              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-10 w-full gap-1.5 rounded-xl bg-brand-500 text-sm font-medium text-shade-950 hover:bg-brand-400"
              >
                <span>
                  {isSubmitting ? "Verifying..." : "Verify & Continue"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>

              <div className="flex items-center justify-between pt-1 text-xs text-shade-400">
                <span>Didn&apos;t receive a code?</span>
                <button
                  type="button"
                  disabled={countdown > 0 || isSubmitting}
                  onClick={handleResendCode}
                  className={cn(
                    "inline-flex items-center gap-1 font-medium transition-colors",
                    countdown > 0
                      ? "cursor-not-allowed text-shade-500"
                      : "text-brand-400 hover:text-brand-300"
                  )}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {countdown > 0 ? `Resend in ${countdown}s` : "Resend code"}
                  </span>
                </button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="flex items-center justify-center">
          <Link
            href="/login"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "text-xs text-shade-400 hover:bg-shade-900 hover:text-white"
            )}
          >
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center text-xs text-shade-400">
          Loading verification...
        </div>
      }
    >
      <VerifyOtpContent />
    </Suspense>
  );
}