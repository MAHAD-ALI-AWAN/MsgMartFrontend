import Link from "next/link";
import { Bell, Bookmark, Clapperboard, Calculator, ClipboardCheck, Gift, Radio, Wallet, ReceiptText, ShieldAlert, Tag, Store, Bike } from "lucide-react";
import { useCountry } from "@/lib/country";
import { Panel } from "./Panel";

const GROUPS = [
  {
    title: "Before you buy",
    tools: [
      { href: "/reels", label: "Reels", about: "Watch and share short videos", icon: Clapperboard },
      { href: "/live", label: "Live", about: "Watch and sell live", icon: Radio },
      { href: "/shield", local: true, label: "Scam Shield", about: "Check an ad for scam signs", icon: ShieldAlert },
      { href: "/used", local: true, label: "Used item check", about: "PTA, checklist, fair price", icon: ClipboardCheck },
      { href: "/gift", local: true, label: "Gift finder", about: "Ideas within your budget", icon: Gift },
    ],
  },
  {
    title: "Money",
    tools: [
      { href: "/installments", local: true, label: "Installments", about: "Monthly cost and bank rates", icon: Calculator },
      { href: "/goals", label: "Savings goals", about: "Save up for something", icon: Wallet },
      { href: "/alerts", label: "Price alerts", about: "Know when a price falls", icon: Bell },
    ],
  },
  {
    title: "Your things",
    tools: [
      { href: "/sell", local: true, label: "Sell my item", about: "Photo to ready ad", icon: Tag },
      { href: "/seller", label: "My shop", about: "Run your own store", icon: Store },
      { href: "/rider", label: "Become a rider", about: "Deliver orders and earn", icon: Bike },
      { href: "/warranty", label: "Warranty locker", about: "Receipts and end dates", icon: ReceiptText },
      { href: "/saved", label: "Saved products", about: "Kept for later", icon: Bookmark },
    ],
  },
];

export function ToolsPanel() {
  // Price search, scam checks and bank rates look at Pakistani shops and pages: shown only where the country has them.
  const { marketTools } = useCountry();
  return (
    <Panel title="Tools">
      {GROUPS.map((group) => ({ ...group, tools: group.tools.filter((tool) => marketTools || !("local" in tool)) })).filter((group) => group.tools.length).map((group) => (
        <section key={group.title} className="px-3 pt-4 last:pb-4">
          <h3 className="mb-2 px-1 text-[11px] font-semibold tracking-wide text-shade-500 uppercase">{group.title}</h3>
          <div className="grid grid-cols-2 gap-2">
            {group.tools.map(({ href, label, about, icon: Icon }) => (
              <Link key={href} href={href} className="rounded-2xl border border-shade-800 bg-shade-900/70 p-3 transition hover:border-brand-500/50 hover:bg-shade-900">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
                  <Icon className="size-5" />
                </span>
                <span className="mt-2 block text-sm font-medium text-white">{label}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-shade-400">{about}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </Panel>
  );
}
