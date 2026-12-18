import { formatMoney } from "@/lib/money";

type Price = { toString(): string } | null;

export const PRICE_NOT_SET = "cena nije uneta";

/** A price the laboratory has not entered yet is said in words, never shown as 0 RSD. An entered 0 is a real price. */
export function formatTestPrice(price: Price): string {
  return price === null ? PRICE_NOT_SET : formatMoney(price);
}

export function countWithoutPrice(items: readonly { price: Price }[]): number {
  return items.filter((i) => i.price === null).length;
}
