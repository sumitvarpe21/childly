import crypto from "crypto";

export type PlanCode = "PRO_MONTHLY" | "PRO_YEARLY";

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  priceInr: number;
  amountPaise: number;
  durationDays: number;
  billingLabel: string;
  description: string;
}

export const FAMILY_PRO_PLANS: Record<PlanCode, PlanDefinition> = {
  PRO_MONTHLY: {
    code: "PRO_MONTHLY",
    name: "Family Pro (Monthly)",
    priceInr: 99,
    amountPaise: 9900,
    durationDays: 30,
    billingLabel: "₹99 / month",
    description: "Full family controls, billed monthly.",
  },
  PRO_YEARLY: {
    code: "PRO_YEARLY",
    name: "Family Pro (Yearly)",
    priceInr: 799,
    amountPaise: 79900,
    durationDays: 365,
    billingLabel: "₹799 / year (Save 33%)",
    description: "Best value — 12 months of Family Pro.",
  },
};

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() &&
      process.env.RAZORPAY_KEY_SECRET?.trim()
  );
}

export function getRazorpayKeyId(): string {
  return process.env.RAZORPAY_KEY_ID?.trim() || "";
}

export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  const keySecret = params.secret ?? process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  if (!keySecret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");

  try {
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(params.signature.trim(), "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function computePlanExpiry(
  currentExpiresAt: Date | null,
  planCode: PlanCode,
  nowMs = Date.now()
): Date {
  const plan = FAMILY_PRO_PLANS[planCode];
  const baseMs =
    currentExpiresAt && currentExpiresAt.getTime() > nowMs
      ? currentExpiresAt.getTime()
      : nowMs;
  return new Date(baseMs + plan.durationDays * 24 * 60 * 60 * 1000);
}
