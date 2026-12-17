import { Mail } from "lucide-react";
import { SUPPORT } from "@/components/legal/LegalPage";
import { Card, PageShell } from "@/components/PageShell";
import { PaymentHelp } from "@/components/help/PaymentHelp";

export const metadata = { title: "Help & Support · MsgMart" };

export default function Help() {
  return (
    <PageShell title="Help & Support" subtitle="We are here to help">
      <Card icon={Mail} title="Email us" description="Tell us what happened. For an order, include the order number and your phone number.">
        <a href={`mailto:${SUPPORT}?subject=MsgMart%20help`} className="flex h-11 items-center justify-center rounded-full bg-brand-600 text-sm font-medium text-white hover:bg-brand-500">
          {SUPPORT}
        </a>
      </Card>
      <PaymentHelp />
      <Card title="A problem with an order?" description="Within 7 days of delivery, open the order in the shop's chat and tap “Report a problem”. Record a video while you open the parcel: it is needed for the report." />
      <p className="text-center text-xs text-shade-400">
        <a href="/privacy" className="text-brand-300 underline">Privacy Policy</a> · <a href="/terms" className="text-brand-300 underline">Terms</a>
      </p>
    </PageShell>
  );
}
