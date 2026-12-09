import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** The frame of a page outside the chats: a back button, a title, and the content. */
export function PageShell({ title, subtitle, icon: Icon, actions, width = "max-w-2xl", children }: {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Buttons on the right of the header. */
  actions?: React.ReactNode;
  width?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col text-shade-100">
      <header className="sticky top-0 z-30 border-b border-shade-800/70 bg-shade-950/75 backdrop-blur-xl">
        <div className={cn("mx-auto flex h-16 w-full items-center gap-3 px-3 sm:px-6", width)}>
          <Link
            href="/chats"
            aria-label="Back to chats"
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-shade-300 hover:bg-shade-800 hover:text-white"
          >
            <ArrowLeft className="size-5" />
          </Link>
          {Icon && (
            <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300 sm:flex">
              <Icon className="size-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold text-white">{title}</h1>
            {subtitle && <p className="truncate text-xs text-shade-400">{subtitle}</p>}
          </div>
          {actions}
        </div>
      </header>
      <main className={cn("mx-auto w-full flex-1 space-y-5 px-4 py-6 sm:px-6", width)}>{children}</main>
    </div>
  );
}

/** A rounded panel used to group things on these pages. */
export function Card({ title, description, icon: Icon, tone = "plain", children, className }: {
  title?: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "plain" | "danger";
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-3xl border bg-shade-900/70 p-5 shadow-sm", tone === "danger" ? "border-rose-500/25" : "border-shade-800", className)}>
      {(title || Icon) && (
        <div className="mb-4 flex items-start gap-3">
          {Icon && (
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-2xl", tone === "danger" ? "bg-rose-500/10 text-rose-300" : "bg-brand-500/15 text-brand-300")}>
              <Icon className="size-5" />
            </span>
          )}
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-white">{title}</h2>}
            {description && <p className="mt-0.5 text-xs leading-relaxed text-shade-400">{description}</p>}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}

/** Shown when a list is empty: an icon, a line, and what to do. */
export function EmptyState({ icon: Icon, title, text, children }: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-shade-700/70 bg-shade-900/30 px-6 py-14 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-brand-500/25 to-brand-500/5 text-brand-300 ring-1 ring-brand-500/20">
        <Icon className="size-7" />
      </span>
      <p className="mt-4 text-base font-medium text-white">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-shade-400">{text}</p>
      {children}
    </div>
  );
}
