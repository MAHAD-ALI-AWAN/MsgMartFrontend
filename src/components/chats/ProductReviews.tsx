import { BadgeCheck, Star, ThumbsUp } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatCount, type ProductDetail } from "@/data/product-details";
import { cn } from "@/lib/utils";

export function Stars({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const filled = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            "size-3.5",
            n <= filled ? "fill-amber-400 text-amber-400" : "text-shade-700",
            className
          )}
        />
      ))}
    </span>
  );
}

export function ProductReviews({ detail }: { detail: ProductDetail }) {
  return (
    <div className="space-y-4">
      <Card className="gap-0 border border-shade-800 bg-shade-900/70 py-0 text-shade-100 ring-0">
        <CardContent className="flex items-center gap-4 px-4 py-4">
          <div className="shrink-0 text-center">
            <p className="text-4xl leading-none font-bold text-white tabular-nums">
              {detail.rating.toFixed(1)}
            </p>
            <div className="mt-2 flex justify-center">
              <Stars value={detail.rating} />
            </div>
            <p className="mt-1.5 text-[11px] text-shade-400">
              {formatCount(detail.reviewCount)} reviews
            </p>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            {detail.distribution.map((share, i) => (
              <div key={i} className="flex items-center gap-2 text-[11px]">
                <span className="w-3 text-right text-shade-400 tabular-nums">
                  {5 - i}
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-shade-800">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{ width: `${share}%` }}
                  />
                </div>
                <span className="w-8 text-shade-500 tabular-nums">{share}%</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-0">
        {detail.reviews.map((review, index) => (
          <div key={review.id}>
            {index > 0 && <Separator className="my-4 bg-shade-800" />}
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <Avatar className="size-8">
                  <AvatarFallback className="bg-shade-800 text-[11px] font-semibold text-shade-200">
                    {review.author
                      .split(" ")
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">
                    {review.author}
                    <span className="font-normal text-shade-500">
                      {" "}
                      · {review.city}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-shade-500">
                    <Stars value={review.rating} className="size-3" />
                    <span>{review.date}</span>
                  </div>
                </div>
                {review.verified && (
                  <Badge
                    variant="outline"
                    className="h-5 shrink-0 gap-1 border-brand-500/30 px-1.5 text-[10px] text-brand-300"
                  >
                    <BadgeCheck className="size-3" />
                    Verified
                  </Badge>
                )}
              </div>
              <p className="text-sm font-semibold text-white">{review.title}</p>
              <p className="text-sm leading-relaxed text-shade-300">
                {review.body}
              </p>
              <p className="flex items-center gap-1.5 text-[11px] text-shade-500">
                <ThumbsUp className="size-3" />
                {review.helpful} found this helpful
              </p>
            </div>
          </div>
        ))}
      </div>

      <p className="text-center text-[11px] text-shade-500">
        Showing {detail.reviews.length} of {detail.reviewCount.toLocaleString()}{" "}
        reviews
      </p>
    </div>
  );
}
