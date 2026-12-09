// Small pieces every product view shares.
import { Heart, Star } from "lucide-react";
import type { StoreProduct } from "@/lib/store";
import { cn } from "@/lib/utils";

const DRAWN: Record<string, "phone" | "laptop" | "watch" | "tv"> = { "📱": "phone", "💻": "laptop", "⌚": "watch", "📺": "tv" };

/** A simple picture of a device, with its own wallpaper and body colour. */
function Device({ kind, id, hue }: { kind: "phone" | "laptop" | "watch" | "tv"; id: number; hue: number }) {
  const screen = `screen-${kind}-${id}`;
  const body = ["#1f2333", "#d8dbe6", "#3a3f55", "#c9b08a"][id % 4];
  const wallpaper = (
    <linearGradient id={screen} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor={`hsl(${(hue + 180) % 360} 90% 70%)`} />
      <stop offset="0.55" stopColor={`hsl(${(hue + 240) % 360} 75% 45%)`} />
      <stop offset="1" stopColor="#0b0f1f" />
    </linearGradient>
  );
  const fill = `url(#${screen})`;
  return (
    <svg viewBox="0 0 100 100" className="h-[82%] w-auto">
      <defs>{wallpaper}</defs>
      {kind === "phone" && (
        <>
          <rect x="27" y="4" width="46" height="92" rx="9" fill={body} />
          <rect x="30" y="7" width="40" height="86" rx="7" fill={fill} />
          <rect x="43" y="10" width="14" height="4" rx="2" fill="#000" />
          <path d="M30 70 Q50 52 70 62 L70 40 Q50 58 30 48 Z" fill="#fff" opacity="0.12" />
        </>
      )}
      {kind === "laptop" && (
        <>
          <rect x="13" y="18" width="74" height="52" rx="5" fill={body} />
          <rect x="17" y="22" width="66" height="44" rx="2" fill={fill} />
          <path d="M17 55 Q45 34 83 46 L83 32 Q52 52 17 42 Z" fill="#fff" opacity="0.12" />
          <path d="M4 72 H96 L91 80 H9 Z" fill={body} />
          <rect x="40" y="72" width="20" height="2.5" rx="1.25" fill="#000" opacity="0.3" />
        </>
      )}
      {kind === "watch" && (
        <>
          <rect x="36" y="2" width="28" height="96" rx="9" fill={`hsl(${hue} 35% ${id % 2 ? 22 : 38}%)`} />
          <rect x="24" y="24" width="52" height="52" rx={id % 3 === 0 ? 26 : 15} fill={body} />
          <rect x="29" y="29" width="42" height="42" rx={id % 3 === 0 ? 21 : 11} fill={fill} />
          <path d="M50 50 V37 M50 50 L60 56" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
          <rect x="76" y="43" width="4" height="14" rx="2" fill={body} />
        </>
      )}
      {kind === "tv" && (
        <>
          <rect x="4" y="18" width="92" height="56" rx="4" fill="#10131f" />
          <rect x="7" y="21" width="86" height="50" rx="2" fill={fill} />
          <path d="M7 62 L34 40 L52 56 L66 46 L93 66 V71 H7 Z" fill="#0b0f1f" opacity="0.55" />
          <path d="M34 74 L28 84 M66 74 L72 84" stroke={body} strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

/** The uploaded photo, or without one a symbol on a colour of its own, signed with the brand. */
export function ProductArt({ product, className }: { product: Pick<StoreProduct, "id" | "emoji" | "brand" | "categoryId" | "image">; className?: string }) {
  // Neighbours on a shelf often share a symbol, so each gets another hue and light.
  const hue = (product.id * 47) % 360;
  if (product.image) {
    return (
      <span aria-hidden className={cn("relative flex overflow-hidden bg-white", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- served by the API, not this app */}
        <img src={`${API_URL}/store/images/${product.image}`} alt="" loading="lazy" className="size-full object-contain" />
      </span>
    );
  }
  return (
    <span aria-hidden className={cn("relative flex items-center justify-center overflow-hidden", className)} style={{ background: `radial-gradient(circle at ${20 + (product.id % 4) * 20}% 15%, hsl(${hue} 70% 55% / 0.55), hsl(${(hue + 40) % 360} 55% 22% / 0.65) 55%, var(--color-shade-950))` }}>
      <span className="absolute -right-1 -bottom-2 text-3xl font-black tracking-tighter whitespace-nowrap text-white/[0.07] uppercase">{product.brand}</span>
      <span className="absolute bottom-[14%] h-2 w-1/3 rounded-[50%] bg-black/40 blur-md" />
      <span className="relative flex h-full items-center justify-center drop-shadow-[0_8px_12px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:scale-110">
        {DRAWN[product.emoji] ? <Device kind={DRAWN[product.emoji]} id={product.id} hue={hue} /> : product.emoji}
      </span>
    </span>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} className={cn("size-3.5", star <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-shade-600", className)} />
      ))}
    </span>
  );
}

export function SaveButton({ saved, name, onToggle, className }: { saved: boolean; name: string; onToggle: () => void; className?: string }) {
  return (
    <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`} onClick={onToggle} className={cn("flex size-8 items-center justify-center rounded-full bg-shade-950/70 backdrop-blur hover:bg-shade-950", className)}>
      <Heart className={cn("size-4", saved ? "fill-rose-500 text-rose-500" : "text-shade-200")} />
    </button>
  );
}
