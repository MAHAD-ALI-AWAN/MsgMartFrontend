import {
  Footprints,
  Headphones,
  Keyboard,
  Laptop,
  Package,
  Smartphone,
  Watch,
  type LucideIcon,
} from "lucide-react";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  headphones: Headphones,
  shoes: Footprints,
  desk: Keyboard,
  phone: Smartphone,
  watch: Watch,
  laptop: Laptop,
};

export function getCategoryIcon(category?: string): LucideIcon {
  return (category && CATEGORY_ICONS[category]) || Package;
}
