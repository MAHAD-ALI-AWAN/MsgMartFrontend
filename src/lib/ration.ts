// A shopping list said or typed in one go: "2 kilo cheeni, 10 kilo aata aur ek tel".
import type { StoreProduct } from "@/lib/store";

/** What people call it, and the words in the product's name. */
const PANTRY: Array<[string[], string]> = [
  [["cheeni", "chini", "sugar", "shakar", "چینی"], "Sugar"],
  [["aata", "atta", "ata", "flour", "آٹا", "اٹا"], "Atta"],
  [["chawal", "rice", "basmati", "چاول"], "Rice"],
  [["tel", "oil", "تیل", "آئل"], "Cooking Oil"],
  [["chai", "chaye", "patti", "pati", "tea", "چائے", "پتی"], "Tea"],
  [["namak", "salt", "نمک"], "Salt"],
  [["ghee", "گھی"], "Ghee"],
  [["doodh", "dudh", "milk", "دودھ"], "Milk"],
  [["masoor", "مسور"], "Masoor"],
  [["daal", "dal", "chana", "دال", "چنا"], "Daal Chana"],
  [["besan", "بیسن"], "Besan"],
  [["sabun", "soap", "صابن"], "Soap"],
  [["surf", "detergent", "سرف"], "Detergent"],
  [["khajoor", "dates", "کھجور"], "Dates"],
  [["shehad", "shahad", "honey", "شہد"], "Honey"],
  [["masala", "spices", "مصالحہ", "مسالہ"], "Masala"],
  [["mewa", "meva", "nuts", "میوہ"], "Dry Fruit"],
];

const NUMBERS: Record<string, number> = {
  ek: 1, aik: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5,
  chay: 6, chhe: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, dus: 10, ten: 10,
  aadha: 0.5, adha: 0.5, half: 0.5, derh: 1.5, dhai: 2.5, darjan: 12, dozen: 12,
  "ایک": 1, "دو": 2, "تین": 3, "چار": 4, "پانچ": 5, "دس": 10, "آدھا": 0.5,
};

/** Units that measure weight or volume, in kilos or litres. */
const MEASURES: Record<string, number> = {
  kg: 1, kilo: 1, kilos: 1, kilogram: 1, "کلو": 1, gram: 0.001, grams: 0.001, g: 0.001, "گرام": 0.001, pao: 0.25, "پاؤ": 0.25,
  litre: 1, litres: 1, liter: 1, liters: 1, ltr: 1, l: 1, "لیٹر": 1, ml: 0.001,
};
const PACKS = new Set(["packet", "packets", "pack", "packs", "pkt", "dabba", "dabbe", "bottle", "bottles", "پیکٹ", "ڈبہ"]);
const FILLER = new Set(["chahiye", "chahye", "mangwa", "mangwao", "mujhe", "hamein", "bhi", "ka", "ki", "ke", "wala", "of", "please", "plz", "bhej", "ghar", "rashan", "list", "چاہیے", "کا", "کی"]);
const JOINS = new Set(["aur", "and", "plus", "اور"]);

export interface ListItem {
  /** What was said for this item. */
  phrase: string;
  product?: StoreProduct;
  /** Packs to buy. */
  qty: number;
}

/** The size of one pack in kilos or litres, if the name says it. */
function packSize(name: string) {
  const size = name.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/i);
  return size ? Number(size[1]) * MEASURES[size[2].toLowerCase()] : 0;
}

function chunks(text: string) {
  const said = text
    .toLowerCase()
    .replace(/\b(de|kar|bhej) (do|dena)\b/g, " ")
    // "2kg" is two words.
    .replace(/(\d)([a-z])/g, "$1 $2");
  const words = said.match(/\d+(?:\.\d+)?|[\p{L}\p{M}]+|[,،\n]/gu) ?? [];
  const parts: string[][] = [[]];
  const named = (part: string[]) => part.some((word) => !(word in NUMBERS) && !(word in MEASURES) && !PACKS.has(word) && !/^\d/.test(word));
  for (const word of words) {
    const part = parts[parts.length - 1];
    if (/^[,،\n]$/.test(word) || JOINS.has(word)) parts.push([]);
    else if (!FILLER.has(word)) {
      // Speech has no commas: a new number after a name starts the next item.
      if ((/^\d/.test(word) || word in NUMBERS) && named(part)) parts.push([word]);
      else part.push(word);
    }
  }
  return parts.filter((part) => part.length);
}

/** Null when the text is not a pantry list, so it can be searched as usual. */
export function readList(text: string, products: StoreProduct[]): ListItem[] | null {
  const pantry = products.filter((product) => product.categoryId === "grocery");
  let measured = false;
  const items = chunks(text).map((words): ListItem => {
    let amount = 1;
    let unit = 0;
    const rest: string[] = [];
    for (const word of words) {
      if (/^\d/.test(word)) amount = Number(word);
      else if (word in NUMBERS) amount = NUMBERS[word];
      else if (word in MEASURES) unit = MEASURES[word];
      else if (!PACKS.has(word)) rest.push(word);
      if (word in MEASURES || PACKS.has(word)) measured = true;
    }
    const match = PANTRY.find(([names]) => names.some((name) => rest.includes(name)));
    const product = match && pantry.find((item) => item.name.includes(match[1]));
    const size = product ? packSize(product.name) : 0;
    const packs = unit && size ? Math.ceil((amount * unit) / size - 0.001) : Math.ceil(amount);
    const most = Math.min(10, product?.stock ?? 10);
    return { phrase: words.join(" "), product, qty: Math.max(1, Math.min(packs, most)) };
  });
  const found = items.some((item) => item.product);
  if (!found || (items.length < 2 && !measured)) return null;
  // The same thing said twice is one line.
  return items.reduce<ListItem[]>((list, item) => {
    const same = item.product && list.find((other) => other.product?.id === item.product!.id);
    if (!same) return [...list, item];
    same.qty = Math.min(same.qty + item.qty, 10, item.product!.stock);
    same.phrase = `${same.phrase}, ${item.phrase}`;
    return list;
  }, []);
}
