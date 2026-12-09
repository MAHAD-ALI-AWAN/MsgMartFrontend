"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  MessageSquare,
  Phone,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { LOGIN_DUMMY_DATA, requestLoginOtp } from "@/data/login";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const [countryCode, setCountryCode] = useState<string>(
    LOGIN_DUMMY_DATA.defaultCountryCode
  );
  const [phone, setPhone] = useState<string>(LOGIN_DUMMY_DATA.demoPhone);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isError, setIsError] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const selectedCountry =
    LOGIN_DUMMY_DATA.countries.find((c) => c.code === countryCode) ??
    LOGIN_DUMMY_DATA.countries[0];

  const formattedFullPhone = `${selectedCountry.dialCode} ${phone.trim()}`;

  async function handleSendCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 7) {
      setIsError(true);
      setStatusMessage("Please enter a valid mobile number.");
      return;
    }

    setIsSubmitting(true);
    setIsError(false);
    const result = await requestLoginOtp(formattedFullPhone);
    setIsSubmitting(false);

    if (!result.sent) {
      setIsError(true);
      setStatusMessage(result.message);
      return;
    }

    router.push(
      `/verify-otp?phone=${encodeURIComponent(formattedFullPhone)}${
        result.developmentOtp ? `&otp=${result.developmentOtp}` : ""
      }`
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-shade-100 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        {/* Top Brand Header */}
        <div className="flex flex-col items-center space-y-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-500/30 bg-brand-500/15 text-brand-400 shadow-lg">
            <MessageSquare className="h-6 w-6" />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Sign in to MsgMart
            </h1>
            <Badge
              variant="outline"
              className="border-shade-800 bg-shade-900 text-[11px] font-medium text-shade-400"
            >
              Phone Auth
            </Badge>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-shade-400 sm:text-sm">
            Enter your phone number just like on WhatsApp or Telegram to jump
            straight into your chat deals.
          </p>
        </div>

        {/* Phone Card */}
        <Card className="border-shade-800 bg-shade-900/60 shadow-2xl">
          <CardHeader className="space-y-1 border-b border-shade-800/80 pb-4">
            <CardTitle className="text-base font-semibold text-white">
              Your phone number
            </CardTitle>
            <CardDescription className="text-xs text-shade-400">
              Select your country code and enter your mobile number.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleSendCode} className="space-y-4">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="h-10 rounded-lg border border-shade-800 bg-shade-950 px-2.5 text-sm text-white focus:border-brand-500/60 focus:outline-none"
                >
                  {LOGIN_DUMMY_DATA.countries.map((country) => (
                    <option key={country.code} value={country.code}>
                      {country.flag} {country.dialCode}
                    </option>
                  ))}
                </select>

                <div className="relative flex-1">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade-500" />
                  <Input
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="300 1234567"
                    className="h-10 border-shade-800 bg-shade-950 pl-9 text-sm text-white placeholder:text-shade-500 focus-visible:border-brand-500/60 focus-visible:ring-0"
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
                <span>{isSubmitting ? "Sending code..." : "Next"}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
              <p className="text-center text-[11px] text-shade-500">
                By continuing you agree to the <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
              </p>
            </form>
          </CardContent>

          <CardFooter className="flex-col items-start gap-2.5 border-t border-shade-800/80 pt-4 text-xs text-shade-400">
            {LOGIN_DUMMY_DATA.securityNotes.map((note) => (
              <div key={note} className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-400" />
                <span>{note}</span>
              </div>
            ))}
          </CardFooter>
        </Card>

        <div className="flex items-center justify-center">
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "text-xs text-shade-400 hover:bg-shade-900 hover:text-white"
            )}
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}