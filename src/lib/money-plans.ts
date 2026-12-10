// Installments and saving up: the arithmetic.

/** Monthly payment on a reducing balance; `rate` is percent per year. */
export function monthlyPayment(price: number, rate: number, months: number) {
  const r = rate / 1200;
  return Math.ceil(r ? (price * r) / (1 - (1 + r) ** -months) : price / months);
}

/** Everything paid. Without markup that is the price: rounding up each month is not a charge. */
export const totalCost = (price: number, rate: number, months: number) =>
  rate ? monthlyPayment(price, rate, months) * months : price;

/** The same day some months later, or that month's last day: 31 August plus 6 is the end of February. */
export function addMonths(date: Date, count: number) {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + count + 1, 0).getDate();
  return new Date(date.getFullYear(), date.getMonth() + count, Math.min(date.getDate(), lastDay));
}

/** An ISO date in local time. */
export const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** What to put aside each month until a date ("2027-04-15", or "2027-04"). */
export function savingPlan(price: number, saved: number, until: string, now = new Date()) {
  const [year, month] = until.split("-").map(Number);
  const months = Math.max(1, (year - now.getFullYear()) * 12 + (month - 1 - now.getMonth()));
  const left = Math.max(0, price - saved);
  return { months, left, monthly: Math.ceil(left / months), percent: price > 0 ? Math.min(100, Math.floor((saved / price) * 100)) : 0 };
}

export type GoalStatus = "reached" | "overdue" | "behind" | "on-track";

/** Behind when less is saved than an even monthly pace would have reached by now. */
export function goalStatus(goal: { price: number; saved: number; until: string; createdAt?: number }, now = new Date()): GoalStatus {
  if (goal.saved >= goal.price) return "reached";
  const [year, month] = goal.until.split("-").map(Number);
  const end = (year - now.getFullYear()) * 12 + (month - 1 - now.getMonth());
  const passed = goal.until.length > 7 ? goal.until < isoDate(now) : end < 0;
  if (passed) return "overdue";
  if (!goal.createdAt) return "on-track";
  const start = new Date(goal.createdAt);
  const elapsed = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth();
  const total = Math.max(1, elapsed + end);
  return goal.saved < (goal.price * elapsed) / total ? "behind" : "on-track";
}
