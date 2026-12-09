// The end of a group's choosing: the most picks win, the AI breaks a tie, and
// everyone is told what it costs per person.
import type { ChatMessageItem, ChatProductCard } from "@/data/chats";
import { aiTool } from "@/lib/ai-tool";

/** Votes for products that are on the board; taken-back votes do not count. */
export const votesOf = (message: ChatMessageItem) =>
  Object.values(message.votes ?? {}).filter((choice) => choice >= 0 && choice < (message.products?.length ?? 0));

const met = (product: ChatProductCard) => product.checks?.filter((check) => check.ok).length ?? 0;

const describe = (product: ChatProductCard) =>
  `${product.name}; ${product.currency} ${product.price}; ${product.seller}; ${product.stockLabel}; ${product.specSummary}; ${(product.checks ?? [])
    .map((check) => `${check.who} wanted ${check.need}: ${check.ok ? "met" : "not met"}`)
    .join(", ")}`.slice(0, 500);

const rupees = (product: ChatProductCard, amount: number) => `${product.currency} ${amount.toLocaleString("en-US")}`;

/** What was chosen, by whom, and what it costs each person either way. */
function prices(message: ChatMessageItem, people: number, nameOf: (key: string) => string) {
  const chosen = (message.products ?? []).flatMap((product, index) => {
    const names = Object.entries(message.votes ?? {}).flatMap(([key, choice]) => (choice === index ? [nameOf(key)] : []));
    if (!names.length) return [];
    return [
      [
        `• ${product.name} (${names.join(", ")})`,
        `  Qeemat: ${rupees(product, product.price)}`,
        `  Sab mil kar aik lein: ${rupees(product, Math.ceil(product.price / people))} per person`,
        `  Har aik apna le: ${rupees(product, product.price)} per person`,
      ].join("\n"),
    ];
  });
  return chosen.join("\n\n");
}

export async function verdict(
  message: ChatMessageItem,
  members: number,
  nameOf: (key: string) => string
): Promise<{ text: string; winner: ChatProductCard } | null> {
  const products = message.products ?? [];
  const votes = votesOf(message);
  if (!votes.length) return null;
  const counts = products.map((_, index) => votes.filter((choice) => choice === index).length);
  const most = Math.max(...counts);
  const tied = products.filter((_, index) => counts[index] === most);
  const people = Math.max(members, votes.length);
  const summary = `\n\n${people} logon ke hisaab se:\n${prices(message, people, nameOf)}`;
  if (tied.length === 1) {
    return { winner: tied[0], text: `✅ Final: ${tied[0].name} (${votes.length} mein se ${most} ne select kiya).${summary}` };
  }
  let winner: ChatProductCard;
  let reason: string;
  try {
    const choice = await aiTool<{ index: number; reason: string }>("pick", { options: tied.map(describe) });
    winner = tied[choice.index] ?? tied[0];
    reason = choice.reason;
  } catch {
    // Without the AI: the one that meets more needs, then the cheaper one.
    winner = [...tied].sort((a, b) => met(b) - met(a) || a.price - b.price)[0];
    reason = "Zyada shartein poori karta hai ya sasta hai.";
  }
  return { winner, text: `⚖️ Pasand barabar hai. Mera mashwara: ${winner.name}. ${reason}${summary}` };
}
