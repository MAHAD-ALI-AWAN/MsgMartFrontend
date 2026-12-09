"use client";

// Settings › Theme: each choice shows a small chat in its own colours.
import { Check } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { useMessaging } from "./MessagingProvider";
import { THEMES } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function ThemePicker() {
  const current = useTheme();
  const { chooseTheme } = useMessaging();

  return (
    <div className="p-4">
      <p className="mb-4 text-xs text-shade-400">Pick the colours for MsgMart. It changes straight away and follows your account.</p>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3">
        {THEMES.map((theme) => {
          const [, , , , light, , , , , dim, page] = theme.shade;
          const chosen = current === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={chosen}
              onClick={() => chooseTheme(theme.id)}
              className={cn(
                "overflow-hidden rounded-2xl border-2 text-left transition",
                chosen ? "border-brand-400 shadow-lg shadow-brand-500/20" : "border-shade-800 hover:border-shade-600"
              )}
            >
              {/* A tiny chat in this theme's colours. */}
              <span className="block space-y-1.5 p-3" style={{ backgroundColor: page, backgroundImage: `radial-gradient(circle at 0 0, ${theme.brand[5]}33, transparent 70%)` }}>
                <span className="block h-3 w-3/5 rounded-full" style={{ backgroundColor: dim }} />
                <span className="ml-auto block h-3 w-1/2 rounded-full" style={{ backgroundColor: theme.brand[6] }} />
                <span className="block h-3 w-2/5 rounded-full" style={{ backgroundColor: dim }} />
                <span className="flex items-center gap-1 pt-1">
                  {[theme.brand[3], theme.brand[5], theme.brand[7]].map((color) => (
                    <span key={color} className="size-3 rounded-full" style={{ backgroundColor: color }} />
                  ))}
                  <span className="ml-auto h-1.5 w-8 rounded-full" style={{ backgroundColor: light, opacity: 0.4 }} />
                </span>
              </span>
              <span className="flex items-center justify-between bg-shade-900 px-3 py-2 text-sm text-white">
                {theme.name}
                {chosen && (
                  <span className="flex size-5 items-center justify-center rounded-full bg-brand-500 text-white">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
