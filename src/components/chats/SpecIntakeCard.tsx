"use client";

import { getCountry } from "@/lib/country";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatSpecCategory, ChatSpecForm } from "@/data/chats";
import { useChatActions } from "./ChatActionsContext";

type Tone = "performance" | "camera" | "battery" | "balanced";

type PhoneFormState = {
  budget: string;
  ramStorage: string;
  cameraPriority: Tone;
  batteryPreference: string;
  bluetoothRequired: boolean;
  require5g: boolean;
  ptaApproved: boolean;
  brandPreference: string;
};

const PHONE_RAM_OPTIONS = [
  "6GB / 128GB",
  "8GB / 128GB",
  "8GB / 256GB",
  "12GB / 256GB",
  "16GB / 512GB",
];

const DEFAULT_PHONE_FORM: PhoneFormState = {
  budget: "",
  ramStorage: "8GB / 256GB",
  cameraPriority: "balanced",
  batteryPreference: "All-day battery (5000mAh+)",
  bluetoothRequired: true,
  require5g: true,
  ptaApproved: true,
  brandPreference: "",
};

interface SpecField {
  key: string;
  label: string;
  placeholder: string;
  optional?: boolean;
}

const BRAND_FIELD: SpecField = { key: "brand", label: "Preferred Brand", placeholder: "Any brand", optional: true };

/** Questions for every category except phone, which has its own inputs. */
const CATEGORY_FIELDS: Record<Exclude<ChatSpecCategory, "phone">, SpecField[]> = {
  laptop: [
    { key: "ramStorage", label: "RAM / SSD", placeholder: "16GB / 512GB" },
    { key: "processor", label: "Processor", placeholder: "i5, Ryzen 7..." },
    BRAND_FIELD,
  ],
  audio: [
    { key: "type", label: "Type", placeholder: "Earbuds, headphones, neckband" },
    { key: "features", label: "Must-have features", placeholder: "ANC, good mic, battery" },
    BRAND_FIELD,
  ],
  tv: [
    { key: "size", label: "Screen size", placeholder: "43 inch, 55 inch" },
    { key: "resolution", label: "Resolution / features", placeholder: "4K, Android TV" },
    BRAND_FIELD,
  ],
  fridge: [
    { key: "capacity", label: "Capacity", placeholder: "300 liters" },
    { key: "type", label: "Type", placeholder: "Double door, inverter" },
    BRAND_FIELD,
  ],
  ac: [
    { key: "capacity", label: "Tonnage", placeholder: "1 ton, 1.5 ton" },
    { key: "type", label: "Type", placeholder: "Inverter, heat and cool" },
    BRAND_FIELD,
  ],
  "washing-machine": [
    { key: "capacity", label: "Capacity", placeholder: "8 kg" },
    { key: "type", label: "Type", placeholder: "Top load, automatic" },
    BRAND_FIELD,
  ],
  shoes: [
    { key: "size", label: "Size", placeholder: "42" },
    { key: "type", label: "For / type", placeholder: "Men running, women casual" },
    BRAND_FIELD,
  ],
  clothing: [
    { key: "size", label: "Size", placeholder: "Medium, large" },
    { key: "type", label: "For / fabric / colour", placeholder: "Men, cotton, black" },
    BRAND_FIELD,
  ],
  watch: [
    { key: "type", label: "Type", placeholder: "Smart, analog" },
    { key: "features", label: "Must-have features", placeholder: "Calling, waterproof" },
    BRAND_FIELD,
  ],
  appliance: [
    { key: "type", label: "Product", placeholder: "Microwave, geyser..." },
    { key: "features", label: "Size / features", placeholder: "30 liters, inverter" },
    BRAND_FIELD,
  ],
  generic: [
    { key: "specs", label: "Specifications", placeholder: "Size, capacity, colour, type..." },
    BRAND_FIELD,
  ],
};

function cardTitle(form: ChatSpecForm): string {
  if (form.title?.trim()) return form.title;
  if (form.category === "phone") return "Phone Preferences";
  return "Shopping Preferences";
}

function formatCategory(category: ChatSpecCategory): string {
  if (category === "washing-machine") return "washing machine";
  return category;
}

interface SpecIntakeCardProps {
  form: ChatSpecForm;
}

export function SpecIntakeCard({ form }: SpecIntakeCardProps) {
  const { submitSpecForm } = useChatActions();
  const [submitted, setSubmitted] = useState(false);
  const [phone, setPhone] = useState<PhoneFormState>(DEFAULT_PHONE_FORM);

  const [specs, setSpecs] = useState<Record<string, string>>({});

  const title = useMemo(() => cardTitle(form), [form]);
  const fields = form.category === "phone" ? [] : CATEGORY_FIELDS[form.category];

  const canSubmit =
    phone.budget.trim().length > 0 &&
    fields.every((field) => field.optional || specs[field.key]?.trim());

  function submitPhone() {
    if (!canSubmit || submitted) return;

    const budgetNum = Number(phone.budget.replace(/[^\d]/g, ""));
    const budgetLabel = Number.isFinite(budgetNum) && budgetNum > 0
      ? `${getCountry().currency} ${budgetNum.toLocaleString("en-US")}`
      : phone.budget.trim();

    const preferences = {
      budgetPkr: budgetNum > 0 ? budgetNum : phone.budget.trim(),
      ramStorage: phone.ramStorage,
      cameraPriority: phone.cameraPriority,
      batteryPreference: phone.batteryPreference,
      bluetoothRequired: phone.bluetoothRequired,
      require5g: phone.require5g,
      ptaApproved: phone.ptaApproved,
      brandPreference: phone.brandPreference.trim() || undefined,
    };

    const prompt = [
      `Find me the best phone options with budget ${budgetLabel}.`,
      `RAM/Storage: ${phone.ramStorage}.`,
      `Camera priority: ${phone.cameraPriority}.`,
      `Battery preference: ${phone.batteryPreference}.`,
      `Connectivity requirements: Bluetooth ${phone.bluetoothRequired ? "required" : "optional"}, 5G ${phone.require5g ? "required" : "optional"}, PTA ${phone.ptaApproved ? "approved required" : "optional"}.`,
      phone.brandPreference.trim() ? `Preferred brand: ${phone.brandPreference.trim()}.` : "",
      "Please return top options with specs and trusted store links.",
    ]
      .filter(Boolean)
      .join(" ");

    submitSpecForm({ category: "phone", prompt, preferences });
    setSubmitted(true);
  }

  function submitGeneric() {
    if (!canSubmit || submitted) return;
    const details = fields
      .filter((field) => specs[field.key]?.trim())
      .map((field) => `${field.label}: ${specs[field.key].trim()}.`);
    const prompt = [
      `Find me the best ${formatCategory(form.category)} options under ${getCountry().currency} ${phone.budget.trim()}.`,
      form.query ? `Request: ${form.query}.` : "",
      ...details,
    ]
      .filter(Boolean)
      .join(" ");
    submitSpecForm({
      category: form.category,
      prompt,
      preferences: { budget: phone.budget, ...specs },
    });
    setSubmitted(true);
  }

  const onSubmit = form.category === "phone" ? submitPhone : submitGeneric;

  return (
    <div className="w-full max-w-md rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-500/10 via-shade-900 to-shade-950 p-3.5 shadow-lg shadow-brand-900/20">
      <div className="mb-3">
        <p className="text-sm font-semibold text-brand-200">{title}</p>
        <p className="mt-0.5 text-xs text-shade-400">
          {form.helperText ?? "Fill this tiny form and I will search with your exact requirements."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-medium tracking-wide text-shade-400 uppercase">
            Budget ({getCountry().currency})
          </label>
          <Input
            value={phone.budget}
            onChange={(e) => setPhone((prev) => ({ ...prev, budget: e.target.value }))}
            placeholder="e.g. 60000"
            className="border-shade-700 bg-shade-900/80"
            disabled={submitted}
          />
        </div>

        {form.category === "phone" && (
          <>
            <div>
              <label className="mb-1 block text-[11px] font-medium tracking-wide text-shade-400 uppercase">
                RAM / Storage
              </label>
              <select
                value={phone.ramStorage}
                onChange={(e) => setPhone((prev) => ({ ...prev, ramStorage: e.target.value }))}
                className="h-9 w-full rounded-md border border-shade-700 bg-shade-900/80 px-2.5 text-sm text-shade-100 outline-none focus:border-brand-500"
                disabled={submitted}
              >
                {PHONE_RAM_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium tracking-wide text-shade-400 uppercase">
                Camera Priority
              </label>
              <select
                value={phone.cameraPriority}
                onChange={(e) =>
                  setPhone((prev) => ({ ...prev, cameraPriority: e.target.value as Tone }))
                }
                className="h-9 w-full rounded-md border border-shade-700 bg-shade-900/80 px-2.5 text-sm text-shade-100 outline-none focus:border-brand-500"
                disabled={submitted}
              >
                <option value="camera">Camera</option>
                <option value="battery">Battery</option>
                <option value="performance">Performance</option>
                <option value="balanced">Balanced</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium tracking-wide text-shade-400 uppercase">
                Battery Preference
              </label>
              <Input
                value={phone.batteryPreference}
                onChange={(e) =>
                  setPhone((prev) => ({ ...prev, batteryPreference: e.target.value }))
                }
                placeholder="e.g. 5000mAh+ and fast charging"
                className="border-shade-700 bg-shade-900/80"
                disabled={submitted}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium tracking-wide text-shade-400 uppercase">
                Preferred Brand (Optional)
              </label>
              <Input
                value={phone.brandPreference}
                onChange={(e) =>
                  setPhone((prev) => ({ ...prev, brandPreference: e.target.value }))
                }
                placeholder="Samsung, Xiaomi, Infinix..."
                className="border-shade-700 bg-shade-900/80"
                disabled={submitted}
              />
            </div>
          </>
        )}

        {fields.map((field) => (
          <div key={field.key} className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-medium tracking-wide text-shade-400 uppercase">
              {field.label}
              {field.optional ? " (Optional)" : ""}
            </label>
            <Input
              value={specs[field.key] ?? ""}
              onChange={(e) => setSpecs((prev) => ({ ...prev, [field.key]: e.target.value }))}
              placeholder={field.placeholder}
              maxLength={80}
              className="border-shade-700 bg-shade-900/80"
              disabled={submitted}
            />
          </div>
        ))}
      </div>

      {form.category === "phone" && (
      <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        <label className="flex items-center gap-2 rounded-md border border-shade-700 bg-shade-900/70 px-2 py-1.5 text-xs text-shade-200">
          <input
            type="checkbox"
            checked={phone.bluetoothRequired}
            onChange={(e) =>
              setPhone((prev) => ({ ...prev, bluetoothRequired: e.target.checked }))
            }
            disabled={submitted}
          />
          Bluetooth
        </label>
        <label className="flex items-center gap-2 rounded-md border border-shade-700 bg-shade-900/70 px-2 py-1.5 text-xs text-shade-200">
          <input
            type="checkbox"
            checked={phone.require5g}
            onChange={(e) => setPhone((prev) => ({ ...prev, require5g: e.target.checked }))}
            disabled={submitted}
          />
          5G
        </label>
        <label className="flex items-center gap-2 rounded-md border border-shade-700 bg-shade-900/70 px-2 py-1.5 text-xs text-shade-200">
          <input
            type="checkbox"
            checked={phone.ptaApproved}
            onChange={(e) =>
              setPhone((prev) => ({ ...prev, ptaApproved: e.target.checked }))
            }
            disabled={submitted}
          />
          PTA Approved
        </label>
      </div>
      )}

      <div className="mt-3 flex items-center justify-between">
        <p className="text-[11px] text-shade-500">
          {submitted ? "Submitted. Searching with your preferences..." : "Takes less than 10 seconds."}
        </p>
        <Button
          type="button"
          size="sm"
          disabled={!canSubmit || submitted}
          onClick={onSubmit}
          className="bg-brand-600 text-white hover:bg-brand-500"
        >
          {submitted ? "Submitted" : form.submitLabel ?? "Find Matches"}
        </Button>
      </div>
    </div>
  );
}
