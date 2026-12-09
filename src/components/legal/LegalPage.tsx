import Link from "next/link";

/** A plain page for the policies Google Play asks every app to publish. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-8 text-sm leading-relaxed text-shade-200">
      <Link href="/" className="text-xs text-brand-300 underline">← MsgMart</Link>
      <h1 className="mt-3 text-2xl font-bold text-white">{title}</h1>
      <p className="text-xs text-shade-500">Last updated: {updated}</p>
      <div className="mt-5 space-y-5 [&_h2]:mb-1 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">{children}</div>
    </main>
  );
}

/** Where people reach MsgMart; set NEXT_PUBLIC_SUPPORT_EMAIL for the live app. */
export const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "";
export const contactLine = SUPPORT ? SUPPORT : "the support contact shown on MsgMart's Google Play page";
