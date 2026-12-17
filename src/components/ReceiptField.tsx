"use client";
/* eslint-disable @next/next/no-img-element -- a picture chosen a moment ago, held in memory */

// A proper button for adding a photo or screenshot, with a small preview once it is added.
import { ImagePlus } from "lucide-react";
import { toReceiptImage } from "@/lib/photo";

export function ReceiptField({ label, value, onChange, onError, required = true }: { label: string; value: string; onChange: (image: string) => void; onError?: (message: string) => void; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-shade-200">{label} {value ? <span className="text-emerald-300">· added</span> : required ? <span className="text-amber-300">· needed</span> : null}</p>
      <div className="flex items-center gap-3">
        {value && <img src={value} alt="" className="size-14 shrink-0 rounded-lg border border-shade-700 object-cover" />}
        <label className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-brand-500/60 bg-brand-500/15 text-sm font-medium text-brand-100 active:bg-brand-500/30">
          <ImagePlus className="size-4" />
          {value ? "Change photo" : "Add photo"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              toReceiptImage(file).then(onChange, (problem: Error) => { onChange(""); onError?.(problem.message); });
            }}
          />
        </label>
        {value && <button type="button" className="shrink-0 text-xs text-rose-300 underline" onClick={() => onChange("")}>Remove</button>}
      </div>
    </div>
  );
}
