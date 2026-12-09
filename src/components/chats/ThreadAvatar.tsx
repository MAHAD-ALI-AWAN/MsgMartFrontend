import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface ThreadAvatarProps {
  initials: string;
  /** Profile photo, when they have one. */
  image?: string;
  isAi?: boolean;
  online?: boolean;
  className?: string;
  badgeRing?: string;
}

export function ThreadAvatar({
  initials,
  image,
  isAi,
  online,
  className,
  badgeRing = "ring-shade-950",
}: ThreadAvatarProps) {
  return (
    <Avatar className={className}>
      {image && <AvatarImage src={image} alt="" />}
      <AvatarFallback
        className={cn(
          "text-xs font-semibold",
          isAi
            ? "border border-brand-500/40 bg-brand-500/15 text-brand-300"
            : "border border-shade-700/80 bg-shade-800 text-white"
        )}
      >
        {initials}
      </AvatarFallback>
      {online && <AvatarBadge className={cn("bg-brand-400", badgeRing)} />}
    </Avatar>
  );
}
