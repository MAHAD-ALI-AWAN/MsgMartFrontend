import {
  AI_CATALOG,
  CATEGORY_KEYWORDS,
  CATEGORY_LABEL,
  CURRENCY,
  findCatalogItem,
  type CatalogItem,
  type Category,
} from "@/data/catalog";
import type { AiContext, AiEffect, AiReply, Lang } from "@/data/ai-types";
import type {
  ChatMessageItem,
  ChatOrder,
  ChatPriceFilters,
  ChatProductCard,
  ChatSellerListing,
  ChatVersusRow,
  PriceAlert,
} from "@/data/chats";
import { detectLang, normalizeText, tr } from "@/data/lang";
import { getProductDetail } from "@/data/product-details";
import { currentStepIndex, TRACK_STEPS } from "@/lib/order-tracking";
import {
  analyzeListings,
  applyFilters,
  totalCost,
} from "@/lib/price-compare";
import { nowTime } from "@/lib/time";
import { getHistory, getListings, type MarketListings } from "@/server/market";

const DEFAULT_QUICK_REPLIES = [
  "Compare prices for Pulse ANC Pro",
  "Running shoes under 8k",
  "Phones under 30k",
];

const COMPARE_RE =
  /\b(compare|comparison|price|prices|cost|rate|kitne|kitna|kitni|qeemat|lowest|highest|cheapest|cheaper|cheap|sasta|sasti|sabse sasta|sab se sasta|best price|market|sellers|stores|kahan|kahaan|check)\b/;
const BUDGET_RE =
  /\b(under|below|within|budget|max|upto|up to|less than|tak|se kam)\b/;
const GREETING_RE = /\b(hi|hello|hey|salam|assalam|aoa|salaam)\b/;
const SELECT_RE =
  /\b(select|lock|choose|pick|go with|buy|le lo|lena|khareed|khareedna)\b/;
const THANKS_RE = /\b(thanks|thank you|shukria|thx)\b/;
const HELP_RE = /\b(help|what can you do|madad|kya kar sakte)\b/;
const CHECKOUT_RE =
  /\b(checkout|check out|place (an? )?order|confirm order|buy now|order (kar|karo|karna|dena|do))\b/;
const ORDERS_RE = /\b(orders?|track|tracking|parcel|shipment|delivered)\b/;
const WISHLIST_RE =
  /\b(wishlist|wish list|favou?rites?|saved items|save|pasand)\b/;
const REMOVE_RE = /\b(remove|delete|hata|hatao|nikal|nikalo|cancel)\b/;
const ALERT_RE = /\b(alerts?|notify|notification|remind|inform)\b/;
const HISTORY_RE =
  /\b(history|trend|graph|chart|price drop|pichle|pehle|purani|last (30|month)|30 days)\b/;
const VERSUS_RE = /\b(vs|versus|compare with|compare to|muqabla)\b/;

const VERIFIED_RE = /\b(verified|trusted|genuine|authentic)\b/;
const FREE_DELIVERY_RE =
  /\b(free delivery|free shipping|delivery free|muft delivery)\b/;
const FAST_RE = /\b(fast|quick|express|jaldi|tez|urgent)\b/;

function formatPrice(value: number): string {
  return `${CURRENCY} ${value.toLocaleString("en-US")}`;
}

function detectCategory(text: string): Category | null {
  let best: Category | null = null;
  let bestScore = 0;
  for (const category of Object.keys(CATEGORY_KEYWORDS) as Category[]) {
    const score = CATEGORY_KEYWORDS[category].filter((k) =>
      text.includes(k)
    ).length;
    if (score > bestScore) {
      best = category;
      bestScore = score;
    }
  }
  return best;
}

function parseAmount(text: string): number | null {
  const matches = text.matchAll(
    /(\d[\d,]*(?:\.\d+)?)\s*(k|hazar|hazaar|thousand)?/gi
  );
  for (const match of matches) {
    const base = Number(match[1].replace(/,/g, ""));
    if (Number.isNaN(base)) continue;
    const value = match[2] ? base * 1000 : base;
    if (value >= 500) return Math.round(value);
  }
  return null;
}

/** Catalog items mentioned in the text, in order of appearance. */
function findNamedItems(text: string): CatalogItem[] {
  return AI_CATALOG.map((item) => ({
    item,
    index: text.search(
      new RegExp(`\\b${item.name.split(" ")[0].toLowerCase()}\\b`)
    ),
  }))
    .filter((entry) => entry.index >= 0)
    .sort((a, b) => a.index - b.index)
    .map((entry) => entry.item);
}

function parseFilters(text: string): Partial<ChatPriceFilters> {
  const filters: Partial<ChatPriceFilters> = {};
  if (VERIFIED_RE.test(text)) filters.verifiedOnly = true;
  if (FREE_DELIVERY_RE.test(text)) filters.freeDelivery = true;
  if (FAST_RE.test(text)) filters.fastDelivery = true;
  return filters;
}

function describeFilters(
  lang: Lang,
  filters: Partial<ChatPriceFilters>
): string {
  const parts: string[] = [];
  if (filters.verifiedOnly) parts.push(tr(lang, "verified", "verified"));
  if (filters.freeDelivery) {
    parts.push(tr(lang, "free delivery", "free delivery"));
  }
  if (filters.fastDelivery) parts.push(tr(lang, "fast delivery", "fast delivery"));
  return parts.join(" + ");
}

function reply(
  lang: Lang,
  text: string,
  quickReplies: string[],
  extra: Partial<ChatMessageItem> = {},
  effects?: AiEffect[]
): AiReply {
  return {
    message: {
      id: `ai-rep-${Date.now()}`,
      sender: "other",
      text,
      timestamp: nowTime(),
      ...extra,
    },
    quickReplies,
    effects,
    lang,
  };
}

function describeCaveat(lang: Lang, listing: ChatSellerListing): string {
  const reasons: string[] = [];
  if (listing.rating < 4.2) {
    reasons.push(
      tr(lang, `is rated only ${listing.rating}★`, `ki rating sirf ${listing.rating}★ hai`)
    );
  }
  if (!listing.verified) {
    reasons.push(tr(lang, "is not a verified seller", "verified seller nahi hai"));
  }
  if (listing.deliveryDays >= 5) {
    reasons.push(
      tr(
        lang,
        `takes ${listing.deliveryDays} days to deliver`,
        `delivery mein ${listing.deliveryDays} din lagte hain`
      )
    );
  }
  if (reasons.length < 2) return reasons.join("");
  const and = tr(lang, "and", "aur");
  return `${reasons.slice(0, -1).join(", ")} ${and} ${reasons[reasons.length - 1]}`;
}

function toProductCard(
  item: CatalogItem,
  lowest: ChatSellerListing
): ChatProductCard {
  return {
    id: `${item.id}-${Date.now()}`,
    productId: item.id,
    category: item.category,
    name: item.name,
    seller: lowest.seller,
    price: totalCost(lowest),
    originalPrice: item.originalPrice,
    currency: CURRENCY,
    stockLabel: item.stockLabel,
    specSummary: item.specSummary,
  };
}

function roundTo100(value: number): number {
  return Math.round(value / 100) * 100;
}

function cheaperQuery(item: CatalogItem, lowestTotal: number): string {
  return `${CATEGORY_LABEL[item.category].en} under ${roundTo100(lowestTotal * 0.9)}`;
}

function relatedItem(item: CatalogItem): CatalogItem | undefined {
  return AI_CATALOG.find(
    (other) => other.category === item.category && other.id !== item.id
  );
}

// ---------------------------------------------------------------- compare

async function compareReply(
  lang: Lang,
  item: CatalogItem,
  filters: Partial<ChatPriceFilters>
): Promise<AiReply> {
  const market = await getListings(item);
  const { listings } = market;
  const { lowest, highest, spread } = analyzeListings(listings);

  const lines = [
    tr(
      lang,
      `I checked ${listings.length} sellers for ${item.name}. Prices run from ${formatPrice(totalCost(lowest))} to ${formatPrice(totalCost(highest))}, delivery included.`,
      `Maine ${item.name} ke liye ${listings.length} sellers check kiye. Prices ${formatPrice(totalCost(lowest))} se ${formatPrice(totalCost(highest))} tak hain, delivery shamil.`
    ),
    tr(
      lang,
      `Lowest: ${lowest.seller} at ${formatPrice(totalCost(lowest))}. Highest: ${highest.seller} at ${formatPrice(totalCost(highest))}, so buying from the cheapest saves ${formatPrice(spread)}.`,
      `Sabse sasta: ${lowest.seller}, ${formatPrice(totalCost(lowest))} mein. Sabse mehnga: ${highest.seller}, ${formatPrice(totalCost(highest))}. Sasta wala lene se ${formatPrice(spread)} bachte hain.`
    ),
  ];
  const caveat = describeCaveat(lang, lowest);
  if (caveat) {
    lines.push(
      tr(lang, `Note: ${lowest.seller} ${caveat}.`, `Note: ${lowest.seller} ${caveat}.`)
    );
  }

  if (Object.keys(filters).length > 0) {
    const label = describeFilters(lang, filters);
    const filtered = applyFilters(listings, filters);
    if (filtered.length > 0) {
      const best = analyzeListings(filtered).lowest;
      lines.push(
        tr(
          lang,
          `With ${label}: lowest is ${best.seller} at ${formatPrice(totalCost(best))}.`,
          `${label} ke saath: sabse sasta ${best.seller} hai, ${formatPrice(totalCost(best))} mein.`
        )
      );
    } else {
      lines.push(
        tr(
          lang,
          `No seller matches ${label}, so I'm showing all of them.`,
          `Koi seller ${label} par poora nahi utarta, isliye sab dikha raha hoon.`
        )
      );
    }
  }

  const related = relatedItem(item);
  return reply(
    lang,
    lines.join("\n"),
    [
      `${item.name} price history`,
      ...(related ? [`${item.name} vs ${related.name}`] : []),
      cheaperQuery(item, totalCost(lowest)),
    ].slice(0, 3),
    {
      comparison: {
        productId: item.id,
        productName: item.name,
        currency: CURRENCY,
        listings,
        source: market.source,
        filters: Object.keys(filters).length > 0 ? filters : undefined,
      },
    }
  );
}

function findListingByName(
  listings: ChatSellerListing[],
  text: string
): ChatSellerListing | undefined {
  return (
    listings.find((l) => text.includes(l.seller.toLowerCase())) ??
    listings.find((l) => text.includes(l.seller.split(" ")[0].toLowerCase()))
  );
}

function selectReply(
  lang: Lang,
  item: CatalogItem,
  market: MarketListings,
  listing: ChatSellerListing
): AiReply {
  const lowest = analyzeListings(market.listings).lowest;
  const total = totalCost(listing);
  const extra = total - totalCost(lowest);

  const lines = [
    tr(
      lang,
      `Locked: ${item.name} from ${listing.seller} at ${formatPrice(total)}, delivery included.`,
      `Lock ho gaya: ${item.name}, ${listing.seller} se ${formatPrice(total)} mein, delivery shamil.`
    ),
  ];
  if (extra > 0) {
    lines.push(
      tr(
        lang,
        `That is ${formatPrice(extra)} more than the lowest (${lowest.seller}, ${formatPrice(totalCost(lowest))}), but it's your call.`,
        `Ye sabse sasta (${lowest.seller}, ${formatPrice(totalCost(lowest))}) se ${formatPrice(extra)} zyada hai, lekin faisla aap ka hai.`
      )
    );
    const caveat = describeCaveat(lang, listing);
    if (caveat) lines.push(`Note: ${listing.seller} ${caveat}.`);
  } else {
    lines.push(
      tr(lang, "That's the lowest price I found.", "Ye sabse kam price hai jo mujhe mili.")
    );
  }
  lines.push(
    tr(
      lang,
      "Tap Proceed to checkout to place the order.",
      "Order karne ke liye Proceed to checkout dabayein."
    )
  );

  return reply(
    lang,
    lines.join("\n"),
    [
      "Checkout",
      `Compare prices for ${item.name}`,
      cheaperQuery(item, totalCost(lowest)),
    ],
    {
      selection: {
        productId: item.id,
        productName: item.name,
        currency: CURRENCY,
        listing,
        lowestTotal: totalCost(lowest),
      },
    }
  );
}

// ----------------------------------------------------------------- search

async function searchReply(
  lang: Lang,
  category: Category,
  budget: number | null
): Promise<AiReply> {
  const label = CATEGORY_LABEL[category][lang];
  const items = AI_CATALOG.filter((i) => i.category === category);
  const markets = await Promise.all(items.map((item) => getListings(item)));
  const priced = items
    .map((item, i) => ({
      item,
      lowestListing: analyzeListings(markets[i].listings).lowest,
    }))
    .map((p) => ({ ...p, lowest: totalCost(p.lowestListing) }))
    .sort((a, b) => a.lowest - b.lowest);
  const within = budget ? priced.filter((p) => p.lowest <= budget) : priced;
  const shown = (within.length > 0 ? within : priced).slice(0, 3);
  const top = shown[0];

  let text: string;
  if (budget && within.length > 0) {
    text = tr(
      lang,
      `Found ${within.length} ${label} under ${formatPrice(budget)}. Showing the cheapest first, each at the lowest price I found across sellers.`,
      `${formatPrice(budget)} ke andar ${within.length} ${label} mile. Sasta pehle, har ek sab sellers mein se sabse kam price par.`
    );
  } else if (budget) {
    text = tr(
      lang,
      `Nothing in ${label} fits under ${formatPrice(budget)}. The cheapest I found is ${top.item.name} at ${formatPrice(top.lowest)}.`,
      `${formatPrice(budget)} ke andar ${label} nahi mile. Sabse sasta ${top.item.name} hai, ${formatPrice(top.lowest)} mein.`
    );
  } else {
    text = tr(
      lang,
      `Here are ${label} from lowest to highest price, each at the lowest price I found across sellers.`,
      `Ye rahe ${label}, sasta se mehnga, har ek sab sellers mein se sabse kam price par.`
    );
  }

  return reply(
    lang,
    text,
    [
      ...shown.slice(0, 2).map((p) => `Compare prices for ${p.item.name}`),
      cheaperQuery(top.item, top.lowest),
    ],
    { products: shown.map((p) => toProductCard(p.item, p.lowestListing)) }
  );
}

// ---------------------------------------------------------------- history

async function historyReply(lang: Lang, item: CatalogItem): Promise<AiReply> {
  const [{ points, source }, market] = await Promise.all([
    getHistory(item),
    getListings(item),
  ]);
  const prices = points.map((p) => p.price);
  const current = totalCost(analyzeListings(market.listings).lowest);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const avg = Math.round(prices.reduce((s, p) => s + p, 0) / prices.length);

  let verdict: string;
  if (current <= min * 1.01) {
    verdict = tr(
      lang,
      "That is at (or within 1% of) its 30-day low, so it's a good time to buy.",
      "Ye 30 din ke sabse kam price ke qareeb hai, kharidne ka acha waqt hai."
    );
  } else if (current >= max * 0.99) {
    verdict = tr(
      lang,
      "That is near its 30-day high. You may want to wait or set a price alert.",
      "Ye 30 din ke sabse zyada price ke qareeb hai. Intezar karein ya price alert lagayein."
    );
  } else {
    const pct = Math.round(((current - min) / min) * 100);
    verdict = tr(
      lang,
      `That is ${pct}% above its 30-day low.`,
      `Ye 30 din ke sabse kam price se ${pct}% zyada hai.`
    );
  }

  const text = [
    tr(
      lang,
      `${item.name}, lowest delivered price over the last 30 days: low ${formatPrice(min)}, high ${formatPrice(max)}, average ${formatPrice(avg)}. Today: ${formatPrice(current)}.`,
      `${item.name}, pichle 30 din ka sabse kam delivered price: kam ${formatPrice(min)}, zyada ${formatPrice(max)}, average ${formatPrice(avg)}. Aaj: ${formatPrice(current)}.`
    ),
    verdict,
  ].join("\n");

  const target = roundTo100(Math.min(current, min) * 0.95);
  return reply(
    lang,
    text,
    [
      `Alert me when ${item.name} drops below ${target}`,
      `Compare prices for ${item.name}`,
      `Add ${item.name} to wishlist`,
    ],
    {
      history: {
        productId: item.id,
        productName: item.name,
        currency: CURRENCY,
        points,
        source,
      },
    }
  );
}

// ----------------------------------------------------------------- versus

function pickBetter(
  a: number,
  b: number,
  higherIsBetter: boolean
): "a" | "b" | undefined {
  if (a === b) return undefined;
  return (a > b) === higherIsBetter ? "a" : "b";
}

async function versusReply(
  lang: Lang,
  a: CatalogItem,
  b: CatalogItem
): Promise<AiReply> {
  const [marketA, marketB] = await Promise.all([getListings(a), getListings(b)]);
  const lowA = analyzeListings(marketA.listings).lowest;
  const lowB = analyzeListings(marketB.listings).lowest;
  const detailA = getProductDetail(a.id);
  const detailB = getProductDetail(b.id);
  const ratingA = detailA?.rating ?? 0;
  const ratingB = detailB?.rating ?? 0;
  const reviewsA = detailA?.reviewCount ?? 0;
  const reviewsB = detailB?.reviewCount ?? 0;

  const rows: ChatVersusRow[] = [
    {
      label: "Lowest price",
      a: formatPrice(totalCost(lowA)),
      b: formatPrice(totalCost(lowB)),
      better: pickBetter(totalCost(lowA), totalCost(lowB), false),
    },
    { label: "Seller", a: lowA.seller, b: lowB.seller },
    {
      label: "Rating",
      a: `${ratingA}★`,
      b: `${ratingB}★`,
      better: pickBetter(ratingA, ratingB, true),
    },
    {
      label: "Reviews",
      a: reviewsA.toLocaleString("en-US"),
      b: reviewsB.toLocaleString("en-US"),
    },
    { label: "Warranty", a: detailA?.warranty ?? "—", b: detailB?.warranty ?? "—" },
  ];

  const specsA = new Map(detailA?.specs.flatMap((g) => g.rows) ?? []);
  const specsB = new Map(detailB?.specs.flatMap((g) => g.rows) ?? []);
  const labels = [...new Set([...specsA.keys(), ...specsB.keys()])];
  const shared = labels.filter((l) => specsA.has(l) && specsB.has(l));
  const others = labels.filter((l) => !shared.includes(l));
  for (const label of [...shared, ...others].slice(0, 7)) {
    rows.push({
      label,
      a: specsA.get(label) ?? "—",
      b: specsB.get(label) ?? "—",
    });
  }

  const totalA = totalCost(lowA);
  const totalB = totalCost(lowB);
  const lines = [
    tr(
      lang,
      `${a.name} vs ${b.name}, using each one's lowest delivered price.`,
      `${a.name} vs ${b.name}, har ek ki sabse kam delivered price ke sath.`
    ),
  ];
  if (totalA !== totalB) {
    const [cheap, dear] = totalA < totalB ? [a, b] : [b, a];
    lines.push(
      tr(
        lang,
        `${cheap.name} is cheaper by ${formatPrice(Math.abs(totalA - totalB))} (vs ${dear.name}).`,
        `${cheap.name} ${formatPrice(Math.abs(totalA - totalB))} sasta hai (${dear.name} ke muqable).`
      )
    );
  }
  if (ratingA !== ratingB) {
    const better = ratingA > ratingB ? a : b;
    lines.push(
      tr(
        lang,
        `${better.name} has the higher rating.`,
        `${better.name} ki rating zyada hai.`
      )
    );
  }
  if (a.category !== b.category) {
    lines.push(
      tr(
        lang,
        "These are different kinds of products, so only price and rating are directly comparable.",
        "Ye alag qism ki products hain, is liye sirf price aur rating ka seedha muqabla ho sakta hai."
      )
    );
  }

  return reply(
    lang,
    lines.join("\n"),
    [`Compare prices for ${a.name}`, `Compare prices for ${b.name}`, `Add ${a.name} to wishlist`],
    {
      versus: {
        currency: CURRENCY,
        a: {
          productId: a.id,
          name: a.name,
          category: a.category,
          price: totalA,
          seller: lowA.seller,
          rating: ratingA,
          reviewCount: reviewsA,
        },
        b: {
          productId: b.id,
          name: b.name,
          category: b.category,
          price: totalB,
          seller: lowB.seller,
          rating: ratingB,
          reviewCount: reviewsB,
        },
        rows,
      },
    }
  );
}

// --------------------------------------------------------------- wishlist

async function wishlistListReply(
  lang: Lang,
  ctx: AiContext
): Promise<AiReply> {
  const items = ctx.wishlist
    .map((id) => findCatalogItem(id))
    .filter((i): i is CatalogItem => Boolean(i));
  if (items.length === 0) {
    return reply(
      lang,
      tr(
        lang,
        "Your wishlist is empty. Tap the heart on any product, or say \"add AeroBass to wishlist\".",
        "Aap ki wishlist khali hai. Kisi product par heart dabayein ya \"add AeroBass to wishlist\" likhein."
      ),
      DEFAULT_QUICK_REPLIES
    );
  }
  const markets = await Promise.all(items.map((item) => getListings(item)));
  const cards = items.map((item, i) =>
    toProductCard(item, analyzeListings(markets[i].listings).lowest)
  );
  return reply(
    lang,
    tr(
      lang,
      `You have ${items.length} saved ${items.length === 1 ? "product" : "products"}, with today's lowest prices:`,
      `Aap ki wishlist mein ${items.length} products hain, aaj ki sabse kam price ke sath:`
    ),
    [
      `Compare prices for ${items[0].name}`,
      ...(items.length > 1 ? [`${items[0].name} vs ${items[1].name}`] : []),
    ],
    { products: cards }
  );
}

function wishlistChangeReply(
  lang: Lang,
  item: CatalogItem,
  remove: boolean
): AiReply {
  return reply(
    lang,
    remove
      ? tr(lang, `Removed ${item.name} from your wishlist.`, `${item.name} wishlist se hata diya.`)
      : tr(lang, `Saved ${item.name} to your wishlist.`, `${item.name} wishlist mein save kar diya.`),
    ["My wishlist", `Compare prices for ${item.name}`],
    {},
    [
      remove
        ? { type: "wishlist-remove", productId: item.id }
        : { type: "wishlist-add", productId: item.id },
    ]
  );
}

// ----------------------------------------------------------------- alerts

async function alertSetReply(
  lang: Lang,
  item: CatalogItem,
  target: number | null
): Promise<AiReply> {
  const market = await getListings(item);
  const current = totalCost(analyzeListings(market.listings).lowest);

  if (target === null) {
    const suggestion = roundTo100(current * 0.95);
    return reply(
      lang,
      tr(
        lang,
        `At what price should I alert you for ${item.name}? It's ${formatPrice(current)} right now.`,
        `${item.name} ke liye kis price par alert chahiye? Abhi ${formatPrice(current)} hai.`
      ),
      [
        `Alert me when ${item.name} drops below ${suggestion}`,
        `Alert me when ${item.name} drops below ${roundTo100(current * 0.9)}`,
      ]
    );
  }

  if (target >= current) {
    return reply(
      lang,
      tr(
        lang,
        `${item.name} is already ${formatPrice(current)}, which is at or below your ${formatPrice(target)} target, so no alert is needed. You can lock a seller now.`,
        `${item.name} pehle se ${formatPrice(current)} hai, jo aap ke ${formatPrice(target)} target se kam ya barabar hai, is liye alert ki zaroorat nahi. Aap abhi seller lock kar sakte hain.`
      ),
      [`Compare prices for ${item.name}`]
    );
  }

  const alert: PriceAlert = {
    id: `alert-${item.id}-${Date.now()}`,
    productId: item.id,
    productName: item.name,
    currency: CURRENCY,
    targetPrice: target,
    createdAt: new Date().toISOString(),
  };
  const demoNote =
    market.source === "demo"
      ? tr(
          lang,
          " Note: prices here are demo data and don't move, so alerts only trigger once a live price feed is connected.",
          " Note: yahan prices demo data hain jo badalti nahi, is liye alert tab chalta hai jab live price feed connect ho."
        )
      : "";
  return reply(
    lang,
    tr(
      lang,
      `Alert set: I'll tell you when ${item.name} (delivered) falls to ${formatPrice(target)} or lower. It's ${formatPrice(current)} now.${demoNote}`,
      `Alert lag gaya: jab ${item.name} (delivery shamil) ${formatPrice(target)} ya us se kam ho jaye ga to bata dunga. Abhi ${formatPrice(current)} hai.${demoNote}`
    ),
    ["My alerts", `${item.name} price history`],
    {},
    [{ type: "alert-add", alert }]
  );
}

function alertListReply(lang: Lang, ctx: AiContext): AiReply {
  if (ctx.alerts.length === 0) {
    return reply(
      lang,
      tr(
        lang,
        "You have no price alerts. Say \"alert me when AeroBass drops below 7000\" to add one.",
        "Aap ka koi price alert nahi hai. \"alert me when AeroBass drops below 7000\" likh kar lagayein."
      ),
      DEFAULT_QUICK_REPLIES
    );
  }
  const lines = ctx.alerts.map(
    (a) => `- ${a.productName}: ${formatPrice(a.targetPrice)} ${tr(lang, "or lower", "ya kam")}`
  );
  return reply(
    lang,
    `${tr(lang, "Your price alerts:", "Aap ke price alerts:")}\n${lines.join("\n")}`,
    ["Remove my alerts"]
  );
}

function alertRemoveReply(
  lang: Lang,
  ctx: AiContext,
  item: CatalogItem | undefined
): AiReply {
  const matching = ctx.alerts.filter((a) => !item || a.productId === item.id);
  if (matching.length === 0) {
    return reply(
      lang,
      tr(lang, "There is no matching price alert.", "Aisa koi price alert nahi hai."),
      ["My alerts"]
    );
  }
  return reply(
    lang,
    tr(
      lang,
      `Removed ${matching.length} price ${matching.length === 1 ? "alert" : "alerts"}.`,
      `${matching.length} price alert hata diye.`
    ),
    DEFAULT_QUICK_REPLIES,
    {},
    matching.map((a) => ({ type: "alert-remove", alertId: a.id }))
  );
}

// ----------------------------------------------------------------- orders

function ordersReply(lang: Lang, ctx: AiContext): AiReply {
  if (ctx.orders.length === 0) {
    return reply(
      lang,
      tr(
        lang,
        "You have no orders yet. Lock a seller on any product, then tap Proceed to checkout.",
        "Aap ka abhi koi order nahi hai. Kisi product par seller lock karein, phir Proceed to checkout dabayein."
      ),
      DEFAULT_QUICK_REPLIES
    );
  }
  const orders = [...ctx.orders].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const latest = orders[0];
  const step = TRACK_STEPS[currentStepIndex(latest, Date.now())];
  return reply(
    lang,
    tr(
      lang,
      `You have ${orders.length} ${orders.length === 1 ? "order" : "orders"}. Latest: ${latest.productName} from ${latest.seller}, status: ${step.label}. All orders are on the Orders page.`,
      `Aap ke ${orders.length} order hain. Latest: ${latest.productName}, ${latest.seller} se, status: ${step.label}. Saare orders Orders page par hain.`
    ),
    ["Compare prices for Pulse ANC Pro", "My wishlist"],
    { order: latest }
  );
}

// ------------------------------------------------------------- misc replies

export function orderPlacedReply(lang: Lang, order: ChatOrder): AiReply {
  return reply(
    lang,
    tr(
      lang,
      `Order ${order.id} placed: ${order.productName} from ${order.seller}, total ${formatPrice(order.total)}. Expected delivery in about ${order.deliveryDays} ${order.deliveryDays === 1 ? "day" : "days"}. Demo checkout: no real payment was taken.`,
      `Order ${order.id} ho gaya: ${order.productName}, ${order.seller} se, total ${formatPrice(order.total)}. Delivery takreeban ${order.deliveryDays} din mein. Demo checkout: koi real payment nahi li gayi.`
    ),
    ["My orders", "My wishlist", ...DEFAULT_QUICK_REPLIES.slice(1, 2)],
    { order }
  );
}

function askWhichProductReply(lang: Lang, what: string): AiReply {
  return reply(
    lang,
    tr(
      lang,
      `Which product do you mean${what ? ` for ${what}` : ""}? Pick one below, or name a product.`,
      `Kaunsa product${what ? ` (${what})` : ""}? Neeche se chunein ya product ka naam likhein.`
    ),
    [
      "Compare prices for Pulse ANC Pro",
      "Compare prices for Strider Mesh Runner",
      "Compare prices for FitPulse Band 3",
    ]
  );
}

function helpReply(lang: Lang): AiReply {
  return reply(
    lang,
    tr(
      lang,
      "I find prices across sellers, lowest to highest. I can also: show 30-day price history, compare two products (\"A vs B\"), filter by verified / free delivery / fast, keep a wishlist, set price alerts, and help you check out and track orders. Roman Urdu works too.",
      "Main sellers ke prices sasta se mehnga dhoondta hoon. Ye bhi kar sakta hoon: 30 din ki price history, do products ka muqabla (\"A vs B\"), verified / free delivery / fast filters, wishlist, price alerts, checkout aur order tracking. Roman Urdu mein bhi likh sakte hain."
    ),
    DEFAULT_QUICK_REPLIES
  );
}

// ------------------------------------------------------------------- main

/** Generate the AI price finder's reply to a free-text message. */
export async function generateAiReply(
  userText: string,
  ctx: AiContext
): Promise<AiReply> {
  const lang = detectLang(userText);
  const lower = normalizeText(userText);
  const active = findCatalogItem(ctx.productId);
  const named = findNamedItems(lower);
  const target = named[0] ?? active;
  const category = detectCategory(lower);
  const amount = parseAmount(lower);
  const filters = parseFilters(lower);

  if (CHECKOUT_RE.test(lower)) {
    if (ctx.hasOpenSelection) {
      return reply(
        lang,
        tr(
          lang,
          "Opening checkout for your locked seller.",
          "Aap ke lock kiye hue seller ka checkout khol raha hoon."
        ),
        ["My orders"],
        {},
        [{ type: "open-checkout" }]
      );
    }
    return reply(
      lang,
      tr(
        lang,
        "Lock a seller first: compare a product, then tap Select on the seller you want.",
        "Pehle seller lock karein: product compare karein, phir pasand ke seller par Select dabayein."
      ),
      DEFAULT_QUICK_REPLIES
    );
  }

  if (SELECT_RE.test(lower) && target) {
    const market = await getListings(target);
    const byName = findListingByName(market.listings, lower);
    const wantsCheapest = /\b(cheapest|lowest|sasta|sabse sasta)\b/.test(lower);
    const listing = byName ?? (wantsCheapest ? analyzeListings(market.listings).lowest : undefined);
    if (listing) return selectReply(lang, target, market, listing);
  }

  if (ORDERS_RE.test(lower) && !SELECT_RE.test(lower)) {
    return ordersReply(lang, ctx);
  }

  if (WISHLIST_RE.test(lower)) {
    const remove = REMOVE_RE.test(lower);
    const wantsList = /\b(my|meri|mera|show|dikhao|list|view)\b/.test(lower);
    const wantsChange = remove || /\b(add|save|rakh|daal|dalo|lagao)\b/.test(lower);
    const subject = named[0] ?? (wantsChange ? active : undefined);
    if (subject && !wantsList) {
      return wishlistChangeReply(lang, subject, remove);
    }
    return wishlistListReply(lang, ctx);
  }

  if (ALERT_RE.test(lower)) {
    if (REMOVE_RE.test(lower)) return alertRemoveReply(lang, ctx, named[0]);
    if (!target) {
      return /\b(my|meri|mere|list|show|dikhao)\b/.test(lower)
        ? alertListReply(lang, ctx)
        : askWhichProductReply(lang, tr(lang, "the alert", "alert"));
    }
    return alertSetReply(lang, target, amount);
  }

  if (HISTORY_RE.test(lower)) {
    return target
      ? historyReply(lang, target)
      : askWhichProductReply(lang, tr(lang, "price history", "price history"));
  }

  if (named.length >= 2) return versusReply(lang, named[0], named[1]);
  if (named.length === 1 && active && active.id !== named[0].id && VERSUS_RE.test(lower)) {
    return versusReply(lang, active, named[0]);
  }

  if (named.length > 0) return compareReply(lang, named[0], filters);

  if (category) {
    const isBudget = Boolean(amount) && BUDGET_RE.test(lower);
    return searchReply(lang, category, isBudget ? amount : null);
  }

  if (COMPARE_RE.test(lower) || Object.keys(filters).length > 0) {
    return active
      ? compareReply(lang, active, filters)
      : askWhichProductReply(lang, "");
  }

  if (THANKS_RE.test(lower)) {
    return reply(
      lang,
      tr(lang, "Anytime! Ask me for another product whenever you like.", "Koi baat nahi! Jab chahein koi aur product poochein."),
      DEFAULT_QUICK_REPLIES
    );
  }

  if (HELP_RE.test(lower)) return helpReply(lang);

  if (GREETING_RE.test(lower)) {
    return reply(
      lang,
      tr(
        lang,
        "Hello! Tell me what you want to buy. I'll find prices across sellers and list them from lowest to highest.",
        "Assalam o Alaikum! Bataiye kya khareedna hai. Main sab sellers ke prices sasta se mehnga dhoondta hoon."
      ),
      DEFAULT_QUICK_REPLIES
    );
  }

  return reply(
    lang,
    tr(
      lang,
      "Tell me which product you're after (headphones, shoes, phone, watch, laptop) and optionally a budget. I'll find prices across sellers and list them from lowest to highest.",
      "Bataiye kaunsa product chahiye (headphones, shoes, phone, watch, laptop) aur chahein to budget bhi. Main sellers ke prices sasta se mehnga dhoondta hoon."
    ),
    DEFAULT_QUICK_REPLIES
  );
}
