import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { ProductSpecGroup } from "@/data/product-details";

export function ProductSpecs({ groups }: { groups: ProductSpecGroup[] }) {
  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <Card
          key={group.title}
          className="gap-0 overflow-hidden border border-shade-800 bg-shade-900/70 py-0 text-shade-100 ring-0"
        >
          <p className="border-b border-shade-800 bg-shade-900 px-3.5 py-2 text-[11px] font-semibold tracking-wide text-brand-300 uppercase">
            {group.title}
          </p>
          {group.rows.map(([label, value], index) => (
            <div key={label}>
              {index > 0 && <Separator className="bg-shade-800/70" />}
              <div className="flex items-start justify-between gap-4 px-3.5 py-2.5 text-sm">
                <span className="shrink-0 text-shade-400">{label}</span>
                <span className="text-right font-medium text-shade-100">
                  {value}
                </span>
              </div>
            </div>
          ))}
        </Card>
      ))}
    </div>
  );
}
