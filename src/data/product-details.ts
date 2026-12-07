export interface ProductSpecGroup {
  title: string;
  rows: [label: string, value: string][];
}

export interface ProductReview {
  id: string;
  author: string;
  city: string;
  rating: number;
  title: string;
  body: string;
  date: string;
  verified: boolean;
  helpful: number;
}

export interface ProductDetail {
  id: string;
  category: string;
  rating: number;
  reviewCount: number;
  description: string;
  highlights: string[];
  specs: ProductSpecGroup[];
  inBox: string[];
  colors: string[];
  warranty: string;
  delivery: string;
  returns: string;
  /** Labels shown under the gallery slides. */
  gallery: string[];
  /**
   * Optional real photos, one per gallery slide. When omitted the gallery
   * shows illustrated placeholders, so add URLs here once you have photos.
   */
  imageUrls?: string[];
  /** Share of reviews per star, index 0 = 5 stars … index 4 = 1 star (percent). */
  distribution: number[];
  reviews: ProductReview[];
}

type BaseDetail = Omit<
  ProductDetail,
  "gallery" | "distribution" | "reviews" | "delivery" | "returns"
>;

const GALLERY_LABELS = ["Front view", "Side view", "Close-up", "In the box"];

interface ReviewSeed {
  rating: number;
  title: string;
  body: string;
}

const REVIEW_POOLS: Record<string, ReviewSeed[]> = {
  headphones: [
    { rating: 5, title: "Noise cancelling is unreal", body: "Wore these on my daily commute and the traffic noise basically disappears. Comfortable for hours." },
    { rating: 5, title: "Battery lasts forever", body: "Charged once on Sunday and still going on Thursday. Sound is balanced with punchy bass." },
    { rating: 4, title: "Great value, minor nitpick", body: "Sound and build are great for the price. Touch controls take a day to get used to." },
    { rating: 4, title: "Solid daily driver", body: "Pairs instantly and call quality is clear. The case could be a bit slimmer." },
  ],
  shoes: [
    { rating: 5, title: "Light and bouncy", body: "Used them for 5K runs all week. The cushioning is great and they feel almost weightless." },
    { rating: 5, title: "True to size", body: "Ordered my usual size and it fit perfectly. Good grip even on wet roads." },
    { rating: 4, title: "Comfy from day one", body: "No break-in needed. The upper runs a little warm in summer but is breathable enough." },
    { rating: 4, title: "Good for the price", body: "Looks premium and the sole feels durable. Laces could be better quality." },
  ],
  desk: [
    { rating: 5, title: "Typing feels great", body: "Quiet, responsive, and switching between my laptop and tablet works flawlessly." },
    { rating: 4, title: "Clean setup", body: "Looks sleek on my desk and the battery lasts weeks. I wish it was slightly bigger." },
    { rating: 5, title: "Perfect for work from home", body: "Switched from an old wired set and haven't looked back. No lag at all." },
    { rating: 4, title: "Solid build", body: "Feels sturdy and well made. The software is basic but gets the job done." },
  ],
  phone: [
    { rating: 5, title: "Smooth and fast", body: "Apps open instantly and the display is bright even outdoors. Battery easily lasts a full day." },
    { rating: 4, title: "Camera is impressive", body: "Daylight shots look sharp. Low-light is decent but not flagship level." },
    { rating: 5, title: "Great upgrade", body: "Moved from a 3-year-old phone and the difference is huge. Fast charging is a lifesaver." },
    { rating: 4, title: "Good value", body: "Everything I need at this price. A basic case comes in the box." },
  ],
  watch: [
    { rating: 5, title: "Battery is superb", body: "About two weeks per charge and tracking is accurate. The strap is comfortable even while sleeping." },
    { rating: 4, title: "Bright display", body: "Notifications are easy to read in sunlight. The companion app could be smoother." },
    { rating: 5, title: "Great for workouts", body: "Heart rate and GPS matched my chest strap closely. Water resistance is as claimed." },
    { rating: 4, title: "Stylish and useful", body: "Looks far more expensive than it is. Setup took two minutes." },
  ],
  laptop: [
    { rating: 5, title: "Fast and light", body: "Boots in seconds and is easy to carry all day. Battery gets through a full work day." },
    { rating: 4, title: "Great display", body: "The screen is sharp and bright. Speakers are average but fine for calls." },
    { rating: 5, title: "Perfect for study", body: "Handles dozens of tabs without slowing down. The keyboard feels nice to type on." },
    { rating: 4, title: "Solid build", body: "Metal feel with no flex. The fan gets audible under heavy load." },
  ],
};

const AUTHORS: [string, string][] = [
  ["Ali R.", "Lahore"],
  ["Sana K.", "Karachi"],
  ["Usman T.", "Islamabad"],
  ["Hira M.", "Faisalabad"],
  ["Bilal A.", "Rawalpindi"],
  ["Zainab F.", "Multan"],
  ["Hassan Q.", "Peshawar"],
  ["Mehwish N.", "Sialkot"],
];

const REVIEW_DATES = ["2 days ago", "1 week ago", "3 weeks ago", "1 month ago"];

const BASE_DETAILS: BaseDetail[] = [
  {
    id: "pulse-anc",
    category: "headphones",
    rating: 4.7,
    reviewCount: 1286,
    description:
      "Over-ear wireless headphones with hybrid active noise cancelling, 40-hour battery life and a lightweight foldable design. Tuned for clear vocals and deep bass, they are built for long commutes and focused work.",
    highlights: ["Hybrid ANC with transparency mode", "Up to 40 hours of playback", "Fast charge: 10 min = 5 hours", "Multipoint: connect 2 devices"],
    specs: [
      { title: "Audio", rows: [["Driver", "40mm dynamic"], ["Frequency response", "20Hz – 20kHz"], ["Codecs", "SBC, AAC"]] },
      { title: "Noise control", rows: [["ANC type", "Hybrid, up to 35dB"], ["Modes", "ANC / Transparency / Off"], ["Microphones", "6 (call noise reduction)"]] },
      { title: "Battery & connectivity", rows: [["Battery life", "40h (30h with ANC)"], ["Charging", "USB-C fast charge"], ["Bluetooth", "5.3, 10m range"], ["Weight", "255g, foldable"]] },
    ],
    inBox: ["Headphones", "USB-C charging cable", "3.5mm audio cable", "Carry case", "Warranty card"],
    colors: ["Midnight Black", "Silver"],
    warranty: "12 months",
  },
  {
    id: "aerobass",
    category: "headphones",
    rating: 4.5,
    reviewCount: 742,
    description:
      "Studio-style over-ear headphones with big bass, a foldable frame and low-latency mode for gaming and video. Soft memory-foam cushions keep them comfortable through long sessions.",
    highlights: ["Powerful bass-forward tuning", "35 hours of battery", "Low-latency gaming mode", "Foldable, travel-friendly"],
    specs: [
      { title: "Audio", rows: [["Driver", "50mm dynamic"], ["Frequency response", "20Hz – 20kHz"], ["Codecs", "SBC, AAC"]] },
      { title: "Battery & connectivity", rows: [["Battery life", "35 hours"], ["Charging", "USB-C, 2h full charge"], ["Bluetooth", "5.2, 10m range"], ["Latency", "As low as 60ms"]] },
      { title: "Design", rows: [["Weight", "280g"], ["Ear cushions", "Memory foam"], ["Fold", "Swivel + fold flat"]] },
    ],
    inBox: ["Headphones", "USB-C charging cable", "3.5mm audio cable", "Pouch"],
    colors: ["Graphite", "Navy"],
    warranty: "12 months",
  },
  {
    id: "budslite",
    category: "headphones",
    rating: 4.3,
    reviewCount: 1904,
    description:
      "Compact true wireless earbuds with touch controls, IPX4 sweat resistance and 24 hours of total playback with the charging case. Light enough to forget you are wearing them.",
    highlights: ["24h total with charging case", "IPX4 sweat and splash resistant", "Touch controls and voice assistant", "Pocket-size case"],
    specs: [
      { title: "Audio", rows: [["Driver", "10mm dynamic"], ["Codecs", "SBC, AAC"], ["Microphones", "4 (2 per bud)"]] },
      { title: "Battery & connectivity", rows: [["Earbud battery", "6 hours"], ["With case", "24 hours"], ["Charging", "USB-C"], ["Bluetooth", "5.3"]] },
      { title: "Design", rows: [["Water resistance", "IPX4"], ["Weight", "4g per bud"], ["Controls", "Touch"]] },
    ],
    inBox: ["Earbuds", "Charging case", "USB-C cable", "3 sizes of ear tips"],
    colors: ["White", "Black"],
    warranty: "6 months",
  },
  {
    id: "strider",
    category: "shoes",
    rating: 4.6,
    reviewCount: 968,
    description:
      "Everyday running shoes with a breathable knit upper, responsive foam midsole and grippy outsole. Lightweight at 245g, they suit daily runs, gym sessions and long walks.",
    highlights: ["Breathable engineered knit upper", "Only 245g per shoe", "Responsive cushioning for daily runs", "Grippy rubber outsole"],
    specs: [
      { title: "Construction", rows: [["Upper", "Engineered knit mesh"], ["Midsole", "Responsive EVA foam"], ["Outsole", "Rubber, multi-surface grip"]] },
      { title: "Fit", rows: [["Weight", "245g (UK 8)"], ["Drop", "8mm"], ["Fit", "True to size"], ["Use", "Road, treadmill, gym"]] },
      { title: "Sizes", rows: [["Available", "UK 6 – 12"], ["Closure", "Lace-up"]] },
    ],
    inBox: ["Pair of shoes", "Spare laces", "Care card"],
    colors: ["Black / Lime", "Grey / Blue"],
    warranty: "6 months (manufacturing defects)",
  },
  {
    id: "cloudflex",
    category: "shoes",
    rating: 4.5,
    reviewCount: 611,
    description:
      "Road running shoes with high-rebound foam and a wide, stable platform. A cushioned, smooth ride that feels great on longer distances.",
    highlights: ["High-rebound foam midsole", "Stable wide platform", "Durable grip outsole", "Padded collar and tongue"],
    specs: [
      { title: "Construction", rows: [["Upper", "Breathable mesh"], ["Midsole", "High-rebound foam"], ["Outsole", "Carbon rubber"]] },
      { title: "Fit", rows: [["Weight", "270g (UK 8)"], ["Drop", "10mm"], ["Use", "Road running, long distance"]] },
      { title: "Sizes", rows: [["Available", "UK 6 – 12"], ["Closure", "Lace-up"]] },
    ],
    inBox: ["Pair of shoes", "Care card"],
    colors: ["White / Orange", "Black"],
    warranty: "6 months (manufacturing defects)",
  },
  {
    id: "trailgrip",
    category: "shoes",
    rating: 4.4,
    reviewCount: 287,
    description:
      "Waterproof hiking shoes with ankle support and an aggressive lugged sole for rough trails, rain and mud.",
    highlights: ["Waterproof membrane", "Aggressive lugged sole", "Supportive ankle collar", "Protective toe cap"],
    specs: [
      { title: "Construction", rows: [["Upper", "Synthetic leather + mesh"], ["Lining", "Waterproof membrane"], ["Outsole", "Lugged rubber"]] },
      { title: "Fit", rows: [["Weight", "430g (UK 8)"], ["Use", "Trail, hiking, rain"], ["Fit", "Roomy, half size up if between sizes"]] },
      { title: "Sizes", rows: [["Available", "UK 7 – 12"], ["Closure", "Lace-up with speed hooks"]] },
    ],
    inBox: ["Pair of shoes", "Spare laces", "Care card"],
    colors: ["Olive", "Charcoal"],
    warranty: "6 months (manufacturing defects)",
  },
  {
    id: "smartdesk",
    category: "desk",
    rating: 4.5,
    reviewCount: 534,
    description:
      "A quiet wireless keyboard and mouse combo that connects through Bluetooth or a USB receiver. Slim, comfortable and built for all-day office use.",
    highlights: ["Quiet low-profile keys", "Bluetooth + 2.4GHz dual mode", "Precision 1600 DPI mouse", "Months of battery life"],
    specs: [
      { title: "Keyboard", rows: [["Layout", "Full size with numpad"], ["Key type", "Low-profile scissor"], ["Battery", "Up to 12 months"]] },
      { title: "Mouse", rows: [["Sensor", "Optical, up to 1600 DPI"], ["Buttons", "3 + scroll wheel"], ["Battery", "Up to 18 months"]] },
      { title: "Connectivity", rows: [["Modes", "Bluetooth 5.0 / 2.4GHz receiver"], ["Range", "10m"], ["Compatibility", "Windows, macOS, Android"]] },
    ],
    inBox: ["Keyboard", "Mouse", "USB receiver", "AAA batteries", "Quick guide"],
    colors: ["Graphite", "White"],
    warranty: "12 months",
  },
  {
    id: "mechk84",
    category: "desk",
    rating: 4.7,
    reviewCount: 423,
    description:
      "A compact 84-key mechanical keyboard with hot-swappable switches, per-key RGB lighting and a sturdy aluminium frame.",
    highlights: ["Hot-swappable switches", "Per-key RGB lighting", "Compact 84-key layout", "Detachable USB-C cable"],
    specs: [
      { title: "Switches & keys", rows: [["Switch", "Hot-swap, linear red"], ["Keycaps", "Double-shot PBT"], ["Layout", "84 keys (75%)"]] },
      { title: "Lighting & software", rows: [["Lighting", "Per-key RGB"], ["Macros", "Supported via software"], ["Polling rate", "1000Hz"]] },
      { title: "Build", rows: [["Frame", "Aluminium top plate"], ["Cable", "Detachable USB-C"], ["Weight", "850g"]] },
    ],
    inBox: ["Keyboard", "USB-C cable", "Switch puller", "Spare switches"],
    colors: ["Black", "Grey"],
    warranty: "12 months",
  },
  {
    id: "spark5g",
    category: "phone",
    rating: 4.4,
    reviewCount: 1522,
    description:
      "A 5G smartphone built for everyday use with a smooth 90Hz display, a big 5000mAh battery and 128GB of storage.",
    highlights: ["5G connectivity", "90Hz smooth display", "5000mAh all-day battery", "128GB storage, microSD slot"],
    specs: [
      { title: "Display & performance", rows: [["Display", "6.6\" IPS LCD, 90Hz"], ["Chipset", "Octa-core 5G"], ["Memory", "6GB RAM / 128GB"]] },
      { title: "Camera", rows: [["Rear", "50MP main + 2MP depth"], ["Front", "8MP"], ["Video", "1080p @ 30fps"]] },
      { title: "Battery & other", rows: [["Battery", "5000mAh"], ["Charging", "18W wired"], ["SIM", "Dual nano-SIM"], ["Software", "Android"]] },
    ],
    inBox: ["Phone", "18W charger", "USB-C cable", "Clear case", "SIM tool"],
    colors: ["Ocean Blue", "Graphite"],
    warranty: "12 months (brand warranty)",
  },
  {
    id: "novax5",
    category: "phone",
    rating: 4.6,
    reviewCount: 389,
    description:
      "An upper mid-range smartphone with a vivid AMOLED display, a 50MP camera and fast charging. Fast, sharp and built to last.",
    highlights: ["AMOLED 120Hz display", "50MP main camera with OIS", "67W fast charging", "256GB storage"],
    specs: [
      { title: "Display & performance", rows: [["Display", "6.7\" AMOLED, 120Hz"], ["Chipset", "Octa-core flagship-class"], ["Memory", "8GB RAM / 256GB"]] },
      { title: "Camera", rows: [["Rear", "50MP OIS + 8MP ultrawide"], ["Front", "16MP"], ["Video", "4K @ 30fps"]] },
      { title: "Battery & other", rows: [["Battery", "4800mAh"], ["Charging", "67W wired"], ["SIM", "Dual nano-SIM, 5G"], ["Build", "Glass back, aluminium frame"]] },
    ],
    inBox: ["Phone", "67W charger", "USB-C cable", "Case", "Screen protector applied"],
    colors: ["Midnight", "Pearl White"],
    warranty: "12 months (brand warranty)",
  },
  {
    id: "fitpulse",
    category: "watch",
    rating: 4.4,
    reviewCount: 2150,
    description:
      "A slim fitness band with 24/7 heart rate, SpO2 and sleep tracking, plus 14 days of battery life and 5ATM water resistance.",
    highlights: ["14-day battery life", "Heart rate, SpO2 and sleep tracking", "5ATM water resistant", "100+ workout modes"],
    specs: [
      { title: "Display", rows: [["Screen", "1.47\" AMOLED"], ["Brightness", "Up to 500 nits"], ["Always-on", "Supported"]] },
      { title: "Health & fitness", rows: [["Sensors", "Heart rate, SpO2, accelerometer"], ["Sports modes", "100+"], ["Sleep tracking", "Stages + score"]] },
      { title: "Battery & other", rows: [["Battery", "Up to 14 days"], ["Water resistance", "5ATM"], ["Compatibility", "Android & iOS"], ["Weight", "24g"]] },
    ],
    inBox: ["Band with strap", "Magnetic charger", "Quick guide"],
    colors: ["Black", "Blue", "Pink"],
    warranty: "12 months",
  },
  {
    id: "orbit",
    category: "watch",
    rating: 4.5,
    reviewCount: 476,
    description:
      "A smartwatch with a bright AMOLED screen, built-in GPS and Bluetooth calling. Track workouts, take calls from your wrist and stay on top of notifications.",
    highlights: ["Built-in GPS", "Bluetooth calls from the wrist", "1.43\" AMOLED always-on", "7-day battery"],
    specs: [
      { title: "Display", rows: [["Screen", "1.43\" AMOLED"], ["Resolution", "466 x 466"], ["Glass", "Sapphire-coated"]] },
      { title: "Features", rows: [["GPS", "Built-in multi-band"], ["Calls", "Bluetooth calling"], ["Health", "HR, SpO2, ECG, sleep"]] },
      { title: "Battery & other", rows: [["Battery", "Up to 7 days"], ["Water resistance", "5ATM + IP68"], ["Compatibility", "Android & iOS"], ["Case", "46mm stainless steel"]] },
    ],
    inBox: ["Smartwatch", "Silicone strap", "Magnetic charger", "Quick guide"],
    colors: ["Silver", "Black"],
    warranty: "12 months",
  },
  {
    id: "slimbook",
    category: "laptop",
    rating: 4.7,
    reviewCount: 212,
    description:
      "A thin and light 14-inch Core i5 laptop with 16GB RAM and a fast 512GB SSD. A sharp display and all-day battery make it ideal for work and study.",
    highlights: ["Core i5 with 16GB RAM", "512GB NVMe SSD", "14\" Full HD anti-glare display", "Just 1.3kg, up to 10h battery"],
    specs: [
      { title: "Performance", rows: [["Processor", "Intel Core i5 (12th gen)"], ["Memory", "16GB DDR4"], ["Storage", "512GB NVMe SSD"]] },
      { title: "Display & audio", rows: [["Display", "14\" FHD IPS, anti-glare"], ["Brightness", "300 nits"], ["Webcam", "720p with privacy shutter"]] },
      { title: "Ports & battery", rows: [["Ports", "2x USB-C, 1x USB-A, HDMI, 3.5mm"], ["Wireless", "Wi-Fi 6, Bluetooth 5.2"], ["Battery", "Up to 10 hours"], ["Weight", "1.3kg"]] },
    ],
    inBox: ["Laptop", "65W USB-C charger", "Quick start guide", "Warranty card"],
    colors: ["Space Grey"],
    warranty: "12 months (brand warranty)",
  },
];

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function buildDistribution(rating: number): number[] {
  const t = Math.min(1, Math.max(0, (rating - 3) / 2));
  const weights = [
    35 + 47 * t,
    38 - 24 * t,
    15 - 10 * t,
    7 - 5 * t,
    5 - 4 * t,
  ];
  const total = weights.reduce((sum, w) => sum + w, 0);
  const shares = weights.map((w) => Math.round((w / total) * 100));
  shares[0] += 100 - shares.reduce((sum, s) => sum + s, 0);
  return shares;
}

function buildReviews(base: BaseDetail): ProductReview[] {
  const pool = REVIEW_POOLS[base.category] ?? REVIEW_POOLS.headphones;
  const seed = hashString(base.id);
  return [0, 1, 2].map((i) => {
    const review = pool[(seed + i) % pool.length];
    const [author, city] = AUTHORS[(seed + i * 3) % AUTHORS.length];
    return {
      id: `${base.id}-r${i}`,
      author,
      city,
      rating: review.rating,
      title: review.title,
      body: review.body,
      date: REVIEW_DATES[(seed + i) % REVIEW_DATES.length],
      verified: true,
      helpful: 8 + ((seed >> (i + 2)) % 57),
    };
  });
}

const PRODUCT_DETAILS: Record<string, ProductDetail> = Object.fromEntries(
  BASE_DETAILS.map((base) => [
    base.id,
    {
      ...base,
      delivery: "Free delivery in 2–4 days",
      returns: "7-day easy return",
      gallery: GALLERY_LABELS,
      distribution: buildDistribution(base.rating),
      reviews: buildReviews(base),
    } satisfies ProductDetail,
  ])
);

export function getProductDetail(productId?: string): ProductDetail | undefined {
  return productId ? PRODUCT_DETAILS[productId] : undefined;
}

export function formatCount(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);
}
