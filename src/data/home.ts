import {
  MessageSquare,
  PackageCheck,
  SlidersHorizontal,
  Search,
  Handshake,
  CreditCard,
  Truck,
  Headphones,
  Footprints,
  Keyboard,
  Watch,
  type LucideIcon,
} from "lucide-react";

export interface PreviewProduct {
  id: string;
  name: string;
  seller: string;
  price: string;
  badge: string;
  stock: string;
}

export interface PreviewScenario {
  id: string;
  threadTitle: string;
  statusLabel: string;
  buyerMessage: string;
  products: PreviewProduct[];
  offerText: string;
  offerActionLabel: string;
  offerHref: string;
}

export interface CorePillar {
  title: string;
  description: string;
  icon: LucideIcon;
}

export interface WorkflowStep {
  step: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export interface CategoryDeal {
  id: string;
  name: string;
  tagline: string;
  avgSavings: string;
  activeThreads: number;
  icon: LucideIcon;
}

export interface RoleHighlight {
  role: "For Buyers" | "For Sellers";
  title: string;
  points: string[];
  ctaLabel: string;
  ctaHref: string;
}

export interface HomePageData {
  quickPrompts: string[];
  scenarios: PreviewScenario[];
  pillars: CorePillar[];
  workflowSteps: WorkflowStep[];
  categories: CategoryDeal[];
  roleHighlights: RoleHighlight[];
}

export const HOME_DUMMY_DATA: HomePageData = {
  quickPrompts: [
    "Wireless headphones under 10k",
    "Any discount on 2 units?",
    "Track my active order",
  ],
  scenarios: [
    {
      id: "headphones",
      threadTitle: "DealThread #104",
      statusLabel: "Live Offer Active",
      buyerMessage:
        "Looking for wireless ANC headphones under PKR 9,000. Can we compare two options?",
      products: [
        {
          id: "p1",
          name: "Pulse ANC Pro Wireless",
          seller: "TechBazaar Official",
          price: "PKR 8,900",
          badge: "Negotiable",
          stock: "In Stock",
        },
        {
          id: "p2",
          name: "AeroBass Studio Over-Ear",
          seller: "SoundHub Store",
          price: "PKR 7,400",
          badge: "Fast Dispatch",
          stock: "6 Left",
        },
      ],
      offerText:
        "Seller offer: PKR 8,200 + free shipping if confirmed in chat.",
      offerActionLabel: "Accept",
      offerHref: "/cart",
    },
    {
      id: "shoes",
      threadTitle: "DealThread #109",
      statusLabel: "Bundle Ready",
      buyerMessage:
        "Need lightweight running shoes under 8k—any deal if I pick 2 pairs?",
      products: [
        {
          id: "s1",
          name: "Strider Mesh Runner v2",
          seller: "StridePoint",
          price: "PKR 6,800",
          badge: "2-Pair Deal",
          stock: "In Stock",
        },
        {
          id: "s2",
          name: "CloudFlex Road Pro",
          seller: "ActiveGear Hub",
          price: "PKR 7,600",
          badge: "Same-Day",
          stock: "4 Left",
        },
      ],
      offerText: "Bundle offer: 2 pairs for PKR 12,400 (save PKR 1,200).",
      offerActionLabel: "Lock Deal",
      offerHref: "/cart",
    },
    {
      id: "order",
      threadTitle: "OrderThread #882",
      statusLabel: "In Transit",
      buyerMessage: "Where is my order #882 and when will the rider reach?",
      products: [
        {
          id: "o1",
          name: "Mechanical Keycaps Set",
          seller: "DeskCraft Lab",
          price: "PKR 4,500",
          badge: "Dispatched",
          stock: "Rider Assigned",
        },
        {
          id: "o2",
          name: "Estimated Arrival",
          seller: "Express Courier",
          price: "Today, 7:30 PM",
          badge: "Live PIN Ready",
          stock: "On Schedule",
        },
      ],
      offerText:
        "Package scanned at hub. Confirm receipt in thread once delivered.",
      offerActionLabel: "Track",
      offerHref: "/orders",
    },
  ],
  pillars: [
    {
      title: "Chat-First Discovery",
      description:
        "Describe what you want naturally and get structured product cards right inside the conversation.",
      icon: MessageSquare,
    },
    {
      title: "Compare & Bargain",
      description:
        "Compare items side-by-side, send custom price/bundle offers, and lock deals in real time.",
      icon: SlidersHorizontal,
    },
    {
      title: "In-Thread Orders",
      description:
        "Checkout, track dispatch status, confirm delivery, and leave reviews without losing context.",
      icon: PackageCheck,
    },
  ],
  workflowSteps: [
    {
      step: "01",
      title: "Ask & Compare",
      description:
        "Share your budget, specs, or bundle need in chat and compare matching items side-by-side.",
      icon: Search,
    },
    {
      step: "02",
      title: "Send Custom Offer",
      description:
        "Bargain directly in the thread—ask for combo discounts, free shipping, or custom quantities.",
      icon: Handshake,
    },
    {
      step: "03",
      title: "One-Tap Checkout",
      description:
        "Move agreed items straight to cart/billing with clean payment confirmation and retry safety.",
      icon: CreditCard,
    },
    {
      step: "04",
      title: "Track & Review",
      description:
        "Follow order dispatch, confirm delivery receipt, and leave feedback inside the same flow.",
      icon: Truck,
    },
  ],
  categories: [
    {
      id: "audio",
      name: "Wireless Audio",
      tagline: "ANC earbuds, studio headphones & speakers",
      avgSavings: "Up to 14% off",
      activeThreads: 48,
      icon: Headphones,
    },
    {
      id: "footwear",
      name: "Running & Streetwear",
      tagline: "Daily runners, multi-pair bundles & drops",
      avgSavings: "Bundle deals",
      activeThreads: 34,
      icon: Footprints,
    },
    {
      id: "desk",
      name: "Desk & Keyboards",
      tagline: "Keycaps, switches, lamps & setup gear",
      avgSavings: "Up to 18% off",
      activeThreads: 29,
      icon: Keyboard,
    },
    {
      id: "wearables",
      name: "Smart Wearables",
      tagline: "Fitness bands, straps & everyday watches",
      avgSavings: "Fast dispatch",
      activeThreads: 21,
      icon: Watch,
    },
  ],
  roleHighlights: [
    {
      role: "For Buyers",
      title: "Shop faster without jumping across 10 tabs",
      points: [
        "Compare specs, stock, and price before adding to cart",
        "Negotiate custom offers instead of waiting for flash sales",
        "Keep order tracking, delivery status, and reviews organized",
      ],
      ctaLabel: "Start Shopping in Chat",
      ctaHref: "/chats",
    },
    {
      role: "For Sellers",
      title: "Close deals where questions actually happen",
      points: [
        "Reply with instant product cards and bundle counter-offers",
        "Clear high-intent buyer questions and turn chats into orders",
        "Manage dispatch updates and post-delivery feedback smoothly",
      ],
      ctaLabel: "Explore Catalog Flow",
      ctaHref: "/shop",
    },
  ],
};

// Baad mein yahan apni real backend API call laga lena (e.g. fetch('/api/home'))
export async function getHomeData(): Promise<HomePageData> {
  return HOME_DUMMY_DATA;
}