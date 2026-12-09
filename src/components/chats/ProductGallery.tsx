"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TONES = [
  "from-brand-500/30 via-shade-900 to-shade-950",
  "from-sky-500/30 via-shade-900 to-shade-950",
  "from-violet-500/30 via-shade-900 to-shade-950",
  "from-amber-500/30 via-shade-900 to-shade-950",
];

interface ProductGalleryProps {
  name: string;
  labels: string[];
  imageUrls?: string[];
  Icon: LucideIcon;
}

export function ProductGallery({
  name,
  labels,
  imageUrls,
  Icon,
}: ProductGalleryProps) {
  const [index, setIndex] = useState(0);
  const total = labels.length;
  const go = (delta: number) => setIndex((i) => (i + delta + total) % total);
  const activeUrl = imageUrls?.[index];

  return (
    <div className="space-y-2.5">
      <div
        className={cn(
          "relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-gradient-to-br",
          TONES[index % TONES.length]
        )}
      >
        {activeUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeUrl}
            alt={`${name} - ${labels[index]}`}
            className="size-full object-cover"
          />
        ) : (
          <>
            <div className="absolute size-56 rounded-full bg-white/5 blur-3xl" />
            <Icon
              className="relative size-28 text-brand-300/80 drop-shadow-lg sm:size-32"
              strokeWidth={1.1}
            />
          </>
        )}

        <Badge className="absolute bottom-3 left-3 bg-black/50 text-[11px] font-medium text-shade-100 backdrop-blur">
          {labels[index]}
        </Badge>
        <Badge className="absolute right-3 bottom-3 bg-black/50 text-[11px] font-medium text-shade-100 backdrop-blur">
          {index + 1} / {total}
        </Badge>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Previous image"
          onClick={() => go(-1)}
          className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-black/40 text-white hover:bg-black/60"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Next image"
          onClick={() => go(1)}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-black/40 text-white hover:bg-black/60"
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="flex gap-2 px-4">
        {labels.map((label, i) => {
          const thumb = imageUrls?.[i];
          return (
            <button
              key={label}
              type="button"
              aria-label={`Show ${label}`}
              onClick={() => setIndex(i)}
              className={cn(
                "flex size-14 flex-1 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br ring-1 transition-all sm:flex-none sm:basis-16",
                TONES[i % TONES.length],
                i === index
                  ? "ring-2 ring-brand-400"
                  : "opacity-70 ring-shade-800 hover:opacity-100"
              )}
            >
              {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb} alt="" className="size-full object-cover" />
              ) : (
                <Icon className="size-6 text-brand-300/80" strokeWidth={1.4} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
