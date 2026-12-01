import { distanceKm } from "./geo";

/** Platform commission on the delivery fee. */
export const DEFAULT_COMMISSION_RATE = 0.2;

/** Delivery fee in USD: $1.50 minimum plus $0.40 per km, rounded to cents. */
export function deliveryFeeUsd(km: number): number {
  return Math.round(Math.max(1.5, 1.5 + 0.4 * km) * 100) / 100;
}

export function toSspAmount(usd: number, sspPerUsd: number): number {
  return Math.round(usd * sspPerUsd * 100) / 100;
}

export { distanceKm };

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready_for_pickup: "Ready for pickup",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Allowed status moves. Key = current status, value = allowed next statuses. */
export const ORDER_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered"],
};

/** Rider net earnings for an order: commission is taken from the delivery fee only. */
export function riderEarningsUsd(deliveryFeeUsd: number, commissionRate: number, tipUsd: number): number {
  return Math.round((deliveryFeeUsd * (1 - commissionRate) + tipUsd) * 100) / 100;
}
