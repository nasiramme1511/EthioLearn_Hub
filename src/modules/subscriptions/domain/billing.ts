import type { BillingPeriod } from "@/generated/prisma/client";

export function getSubscriptionEndDate(start: Date, period: BillingPeriod): Date | null {
  if (period === "LIFETIME") return null;
  const months = period === "YEARLY" ? 12 : 1;
  const end = new Date(start);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}

export function amountInMajorUnits(amountMinor: number, currency: string): string {
  const fractionDigits = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits ?? 2;
  return (amountMinor / 10 ** fractionDigits).toFixed(fractionDigits);
}

export function amountInMinorUnits(amount: number, currency: string): number {
  const fractionDigits = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits ?? 2;
  return Math.round(amount * 10 ** fractionDigits);
}
