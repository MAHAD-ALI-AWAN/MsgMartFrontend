import type {
  ChatOrder,
  PaymentMethod,
  PriceAlert,
} from "@/data/chats";

export const PAYMENT_METHODS: PaymentMethod[] = [
  "cod",
  "jazzcash",
  "easypaisa",
  "card",
];

const MAX_LIST = 25;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Trims, removes control characters and caps the length. */
export function cleanString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max);
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parseAlert(value: unknown): PriceAlert | null {
  if (!isRecord(value)) return null;
  const id = cleanString(value.id, 80);
  const productId = cleanString(value.productId, 60);
  const productName = cleanString(value.productName, 120);
  const currency = cleanString(value.currency, 8);
  const createdAt = cleanString(value.createdAt, 40);
  const targetPrice = finiteNumber(value.targetPrice);
  if (!id || !productId || !productName || !currency || targetPrice === null) {
    return null;
  }
  if (targetPrice <= 0) return null;
  return { id, productId, productName, currency, targetPrice, createdAt };
}

export function parseOrder(value: unknown): ChatOrder | null {
  if (!isRecord(value) || !isRecord(value.customer)) return null;
  const price = finiteNumber(value.price);
  const deliveryFee = finiteNumber(value.deliveryFee);
  const total = finiteNumber(value.total);
  const deliveryDays = finiteNumber(value.deliveryDays);
  const payment = value.payment as PaymentMethod;
  const order: ChatOrder = {
    id: cleanString(value.id, 40),
    productId: cleanString(value.productId, 60),
    productName: cleanString(value.productName, 120),
    currency: cleanString(value.currency, 8),
    seller: cleanString(value.seller, 80),
    price: price ?? 0,
    deliveryFee: deliveryFee ?? 0,
    total: total ?? 0,
    deliveryDays: deliveryDays ?? 1,
    payment,
    customer: {
      name: cleanString(value.customer.name, 60),
      phone: cleanString(value.customer.phone, 20),
      address: cleanString(value.customer.address, 200),
      city: cleanString(value.customer.city, 60),
    },
    createdAt: cleanString(value.createdAt, 40),
  };
  if (!order.id || !order.productId || !order.productName) return null;
  if (price === null || deliveryFee === null || total === null) return null;
  if (!PAYMENT_METHODS.includes(payment)) return null;
  if (Number.isNaN(Date.parse(order.createdAt))) return null;
  return order;
}

export function parseList<T>(
  value: unknown,
  parse: (item: unknown) => T | null
): T[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_LIST)
    .map(parse)
    .filter((item): item is T => item !== null);
}

export function parseIdList(value: unknown): string[] {
  return parseList(value, (item) => {
    const id = cleanString(item, 60);
    return id || null;
  });
}

export interface CheckoutFieldErrors {
  name?: string;
  phone?: string;
  address?: string;
  city?: string;
  payment?: string;
}

/** Validates checkout form input. Returns cleaned values or field errors. */
export function validateCheckout(
  input: unknown
):
  | {
      ok: true;
      customer: ChatOrder["customer"];
      payment: PaymentMethod;
    }
  | { ok: false; errors: CheckoutFieldErrors } {
  const body = isRecord(input) ? input : {};
  const customerInput = isRecord(body.customer) ? body.customer : {};
  const name = cleanString(customerInput.name, 60);
  const phoneRaw = cleanString(customerInput.phone, 20).replace(/[\s-]/g, "");
  const address = cleanString(customerInput.address, 200);
  const city = cleanString(customerInput.city, 60);
  const payment = body.payment;

  const errors: CheckoutFieldErrors = {};
  if (name.length < 2) errors.name = "Enter your full name.";
  if (!/^\+?\d{7,15}$/.test(phoneRaw)) {
    errors.phone = "Enter a valid mobile number, with the country code if it is not local.";
  }
  if (address.length < 8) errors.address = "Enter your full delivery address.";
  if (city.length < 2) errors.city = "Enter your city.";
  if (!PAYMENT_METHODS.includes(payment as PaymentMethod)) {
    errors.payment = "Choose a payment method.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    customer: { name, phone: phoneRaw, address, city },
    payment: payment as PaymentMethod,
  };
}
