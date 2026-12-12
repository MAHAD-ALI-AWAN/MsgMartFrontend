"use client";

// Shared by the shopping helper pages.
import { getCountry } from "@/lib/country";
import Link from "next/link";
import { EmptyState } from "@/components/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { useIsClient } from "@/lib/local-store";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export const field = "h-11 w-full rounded-2xl border border-shade-700 bg-shade-950/60 px-3 text-sm text-white placeholder:text-shade-500";
export const primary = "h-11 w-full rounded-full bg-brand-600 text-white hover:bg-brand-500";
export const money = (value: number) => `${getCountry().currency} ${value.toLocaleString("en-US")}`;
export const digits = (value: string) => value.replace(/\D/g, "").slice(0, 8);

/** The AI needs an account; everything else on a page does not. */
export function SignInGate({ icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  const isClient = useIsClient();
  const signedIn = Boolean(useSession()?.accessToken);
  if (!isClient || signedIn) return children;
  return (
    <EmptyState icon={icon} title={title} text="This uses your MsgMart account.">
      <Link href="/login" className={cn(buttonVariants(), "mt-5 rounded-full bg-brand-600 px-5 text-white hover:bg-brand-500")}>Sign in</Link>
    </EmptyState>
  );
}
