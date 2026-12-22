// A shop's public link (/s/<id>) and the share sheet for it. The link page opens the shop's chat in the MsgMart app.
const SITE_URL = "https://msgmart.online";

export const shopLink = (shopId: number) => `${SITE_URL}/s/${shopId}`;

/** Opens the phone's share sheet with the shop's name and link; copies the link where there is none. Returns what happened. */
export async function shareShop(shop: { id: number; title: string }): Promise<"shared" | "copied" | "failed"> {
  const url = shopLink(shop.id);
  const text = `${shop.title} on MsgMart: chat with the shop, see its products and order.`;
  try {
    if (typeof navigator.share === "function") {
      await navigator.share({ title: `${shop.title} on MsgMart`, text, url });
      return "shared";
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch (problem) {
    // Closing the share sheet is not a failure.
    return (problem as Error).name === "AbortError" ? "shared" : "failed";
  }
}
