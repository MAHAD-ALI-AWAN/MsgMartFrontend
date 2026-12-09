"use client";

import { useState } from "react";
import {
  Banknote,
  BadgeCheck,
  CalendarClock,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
  Star,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type {
  CheckoutForm,
  CheckoutTarget,
  PlaceOrderResult,
} from "@/hooks/use-chats";
import { useNow } from "@/hooks/use-now";
import { totalCost } from "@/lib/price-compare";
import { cn } from "@/lib/utils";
import { PAYMENT_LABEL } from "./OrderCard";

const DAY_MS = 86_400_000;

const PAYMENT_OPTIONS = Object.keys(PAYMENT_LABEL) as CheckoutForm["payment"][];

const PAYMENT_META: Record<
  CheckoutForm["payment"],
  { icon: LucideIcon; hint: string }
> = {
  cod: { icon: Banknote, hint: "Pay in cash when the parcel arrives" },
  jazzcash: { icon: Smartphone, hint: "Pay from your JazzCash wallet" },
  easypaisa: { icon: Smartphone, hint: "Pay from your Easypaisa wallet" },
  card: { icon: CreditCard, hint: "Debit or credit card" },
};

interface CheckoutDialogProps {
  target: CheckoutTarget | null;
  defaultPhone?: string;
  onClose: () => void;
  onSubmit: (form: CheckoutForm) => Promise<PlaceOrderResult>;
}

export function CheckoutDialog({
  target,
  defaultPhone,
  onClose,
  onSubmit,
}: CheckoutDialogProps) {
  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[94dvh] w-full max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden border border-shade-800 bg-shade-950 p-0 text-shade-100 ring-0 sm:max-w-4xl">
        {target && (
          <CheckoutBody
            target={target}
            defaultPhone={defaultPhone}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Section({
  step,
  title,
  children,
}: {
  step: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-shade-800 bg-shade-900/50 p-4">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-6 items-center justify-center rounded-full bg-brand-500/15 text-xs font-semibold text-brand-400 ring-1 ring-brand-500/30">
          {step}
        </span>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function SummaryRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-shade-400">{label}</span>
      <span
        className={cn(
          "tabular-nums",
          accent ? "text-brand-400" : "text-shade-200"
        )}
      >
        {value}
      </span>
    </div>
  );
}

function CheckoutBody({
  target,
  defaultPhone,
  onSubmit,
}: {
  target: CheckoutTarget;
  defaultPhone?: string;
  onSubmit: (form: CheckoutForm) => Promise<PlaceOrderResult>;
}) {
  const { selection } = target;
  const { listing, currency } = selection;
  const total = totalCost(listing);
  const aboveLowest = total - selection.lowestTotal;
  const now = useNow();

  const [form, setForm] = useState<CheckoutForm>({
    name: "",
    phone: defaultPhone ?? "",
    address: "",
    city: "",
    payment: "cod",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const arrival =
    now === 0
      ? null
      : new Date(now + listing.deliveryDays * DAY_MS).toLocaleDateString(
          "en-US",
          { weekday: "short", month: "short", day: "numeric" }
        );

  function update<K extends keyof CheckoutForm>(key: K, value: CheckoutForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    setFieldErrors({});
    const result = await onSubmit(form);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      setFieldErrors(result.fields ?? {});
    }
  }

  const inputClass =
    "h-10 border-shade-800 bg-shade-950 text-sm text-white placeholder:text-shade-600 focus-visible:border-brand-500/60 focus-visible:ring-0";

  function field(
    key: "name" | "phone" | "address" | "city",
    label: string,
    placeholder: string,
    extra: Partial<React.ComponentProps<typeof Input>> = {},
    className?: string
  ) {
    const id = `checkout-${key}`;
    return (
      <div className={cn("space-y-1.5", className)}>
        <label htmlFor={id} className="text-xs font-medium text-shade-300">
          {label}
        </label>
        <Input
          id={id}
          value={form[key]}
          onChange={(e) => update(key, e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(fieldErrors[key])}
          className={cn(
            inputClass,
            fieldErrors[key] && "border-rose-500/60"
          )}
          {...extra}
        />
        {fieldErrors[key] && (
          <p className="text-[11px] text-rose-400">{fieldErrors[key]}</p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-shade-800 px-5 py-4 pr-14">
        <div className="flex size-9 items-center justify-center rounded-xl border border-brand-500/30 bg-brand-500/15 text-brand-400">
          <Lock className="size-4" />
        </div>
        <div className="min-w-0">
          <DialogTitle className="text-base font-semibold text-white">
            Secure checkout
          </DialogTitle>
          <DialogDescription className="text-xs text-shade-400">
            Confirm your details to order from {listing.seller}.
          </DialogDescription>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[1fr_21rem] md:overflow-hidden thin-scrollbar">
        <div className="space-y-4 p-5 md:overflow-y-auto thin-scrollbar">
          <Section step={1} title="Contact">
            <div className="grid gap-3 sm:grid-cols-2">
              {field("name", "Full name", "e.g. Ali Khan", {
                autoComplete: "name",
                maxLength: 60,
              })}
              {field("phone", "Mobile number", "0300 1234567", {
                autoComplete: "tel",
                inputMode: "tel",
                maxLength: 20,
              })}
            </div>
          </Section>

          <Section step={2} title="Delivery address">
            <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
              {field("address", "Street address", "House, street, area", {
                autoComplete: "street-address",
                maxLength: 200,
              })}
              {field("city", "City", "e.g. Islamabad", {
                autoComplete: "address-level2",
                maxLength: 60,
              })}
            </div>
          </Section>

          <Section step={3} title="Payment method">
            <div
              role="radiogroup"
              aria-label="Payment method"
              className="grid gap-2 sm:grid-cols-2"
            >
              {PAYMENT_OPTIONS.map((method) => {
                const { icon: Icon, hint } = PAYMENT_META[method];
                const selected = form.payment === method;
                return (
                  <button
                    key={method}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => update("payment", method)}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                      selected
                        ? "border-brand-500/60 bg-brand-500/10"
                        : "border-shade-800 bg-shade-950 hover:bg-shade-900"
                    )}
                  >
                    <Icon
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        selected ? "text-brand-400" : "text-shade-500"
                      )}
                    />
                    <span className="min-w-0">
                      <span
                        className={cn(
                          "block text-sm font-medium",
                          selected ? "text-brand-200" : "text-shade-200"
                        )}
                      >
                        {PAYMENT_LABEL[method]}
                      </span>
                      <span className="block text-[11px] text-shade-500">
                        {hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {fieldErrors.payment && (
              <p className="mt-2 text-[11px] text-rose-400">
                {fieldErrors.payment}
              </p>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-shade-500">
              <ShieldCheck className="size-3.5 shrink-0" />
              Demo checkout: no real payment is taken and no card details are
              collected.
            </p>
          </Section>
        </div>

        <aside className="space-y-4 border-t border-shade-800 bg-shade-900/40 p-5 md:overflow-y-auto md:border-t-0 md:border-l thin-scrollbar">
          <h3 className="text-sm font-semibold text-white">Order summary</h3>

          <div className="space-y-2 rounded-xl border border-shade-800 bg-shade-950 p-3">
            <p className="text-sm font-medium leading-snug text-white">
              {selection.productName}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-shade-400">
              <span className="inline-flex items-center gap-1 text-shade-200">
                {listing.verified && (
                  <BadgeCheck className="size-3.5 text-brand-400" />
                )}
                {listing.seller}
              </span>
              <span className="inline-flex items-center gap-0.5">
                <Star className="size-3 fill-amber-400 text-amber-400" />
                {listing.rating.toFixed(1)}
                <span className="text-shade-500">
                  ({listing.reviews.toLocaleString()})
                </span>
              </span>
            </div>
            <p className="text-[11px] text-shade-500">
              Warranty: {listing.warranty}
            </p>
          </div>

          <div className="space-y-2">
            <SummaryRow
              label="Item price"
              value={`${currency} ${listing.price.toLocaleString()}`}
            />
            <SummaryRow
              label="Delivery"
              value={
                listing.deliveryFee === 0
                  ? "Free"
                  : `${currency} ${listing.deliveryFee.toLocaleString()}`
              }
              accent={listing.deliveryFee === 0}
            />
            <div className="flex items-center justify-between border-t border-shade-800 pt-3">
              <span className="text-sm font-medium text-white">Total</span>
              <span className="text-lg font-bold text-white tabular-nums">
                {currency} {total.toLocaleString()}
              </span>
            </div>
            <p
              className={cn(
                "text-[11px]",
                aboveLowest <= 0 ? "text-brand-400" : "text-shade-500"
              )}
            >
              {aboveLowest <= 0
                ? "Lowest total among all sellers we found."
                : `${currency} ${aboveLowest.toLocaleString()} above the lowest total (you picked this seller).`}
            </p>
          </div>

          <ul className="space-y-1.5 text-xs text-shade-400">
            <li className="flex items-center gap-2">
              <Truck className="size-3.5 shrink-0 text-shade-500" />
              Delivery in {listing.deliveryDays}{" "}
              {listing.deliveryDays === 1 ? "day" : "days"}
            </li>
            {arrival && (
              <li className="flex items-center gap-2">
                <CalendarClock className="size-3.5 shrink-0 text-shade-500" />
                Estimated arrival: {arrival}
              </li>
            )}
          </ul>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="h-11 w-full bg-brand-500 text-sm font-semibold text-shade-950 hover:bg-brand-400"
          >
            {submitting
              ? "Placing order..."
              : `Place order · ${currency} ${total.toLocaleString()}`}
          </Button>
        </aside>
      </div>
    </form>
  );
}
