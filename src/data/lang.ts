import type { Lang } from "@/data/ai-types";

/** Urdu-script words (e.g. from voice input) mapped to their Roman Urdu form. */
const URDU_SCRIPT_WORDS: [string, string][] = [
  ["کتنا", "kitna"],
  ["کتنے", "kitne"],
  ["سستا", "sasta"],
  ["سستی", "sasti"],
  ["مہنگا", "mehnga"],
  ["دکھاؤ", "dikhao"],
  ["دکھائیں", "dikhao"],
  ["بتاؤ", "batao"],
  ["بتائیں", "batao"],
  ["موازنہ", "compare"],
  ["قیمت", "price"],
  ["قیمتیں", "prices"],
  ["آرڈر", "order"],
  ["کہاں", "kahan"],
  ["میرا", "mera"],
  ["چاہیے", "chahiye"],
  ["مجھے", "mujhe"],
  ["ہیڈفونز", "headphones"],
  ["فون", "phone"],
  ["جوتے", "joote"],
  ["گھڑی", "watch"],
  ["لیپ ٹاپ", "laptop"],
  ["تک", "tak"],
  ["ہزار", "hazar"],
  ["پسند", "pasand"],
  ["الرٹ", "alert"],
  ["ہسٹری", "history"],
  ["بمقابلہ", "vs"],
];

const URDU_SCRIPT_RE = /[\u0600-\u06FF]/;

const ROMAN_URDU_MARKERS = new Set([
  "kitna", "kitne", "kitni", "sasta", "sasti", "sastay", "mehnga", "mehngi",
  "dikhao", "dikha", "batao", "bata", "chahiye", "chahie", "mujhe", "mera",
  "meri", "mere", "hai", "hain", "kahan", "kahaan", "nahi", "nahin", "acha",
  "achha", "theek", "thik", "kya", "kaun", "kaunsa", "kaunsi", "aur", "mein",
  "pasand", "khareed", "khareedna", "lena", "karo", "karna", "behtar",
  "sabse", "qeemat", "muqabla", "shukria", "jaldi", "muft", "bhai", "yar",
  "yaar", "salam", "assalam", "aoa", "kam", "zyada", "wala", "wali", "ka",
  "ki", "ke", "abhi", "kab", "kyun", "lagao", "dena", "do", "yaad",
  "joote", "joota", "jutay", "hazar", "hazaar", "tak", "kuch", "bhi", "hatao",
  "mehnge", "sastay", "dikhana", "batana", "wishlist mein", "khali",
]);

// Words that are also common in English and so are not counted on their own.
const AMBIGUOUS = new Set(["do", "kam", "ka", "ki", "ke", "bata", "dena"]);

/** Lowercases and converts Urdu-script keywords to Roman Urdu. */
export function normalizeText(text: string): string {
  let out = text.toLowerCase();
  if (URDU_SCRIPT_RE.test(out)) {
    for (const [urdu, roman] of URDU_SCRIPT_WORDS) {
      out = out.split(urdu).join(` ${roman} `);
    }
  }
  return out;
}

export function detectLang(text: string): Lang {
  if (URDU_SCRIPT_RE.test(text)) return "ur";
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const strong = words.filter(
    (w) => ROMAN_URDU_MARKERS.has(w) && !AMBIGUOUS.has(w)
  );
  return strong.length >= 1 ? "ur" : "en";
}

export function tr(lang: Lang, en: string, ur: string): string {
  return lang === "ur" ? ur : en;
}
