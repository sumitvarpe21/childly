import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedParent } from "@/lib/auth";
import {
  computePlanExpiry,
  isRazorpayConfigured,
  PlanCode,
  verifyRazorpayPaymentSignature,
} from "@/lib/billing";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login required." },
      { status: 401 }
    );
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Billing is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const orderId = String(body?.razorpay_order_id ?? "").trim();
    const paymentId = String(body?.razorpay_payment_id ?? "").trim();
    const signature = String(body?.razorpay_signature ?? "").trim();

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json(
        { error: "Missing payment verification fields." },
        { status: 400 }
      );
    }

    const order = await prisma.subscriptionOrder.findUnique({
      where: { razorpayOrderId: orderId },
    });
    if (!order || order.parentId !== auth.user.id) {
      return NextResponse.json(
        { error: "Subscription order not found." },
        { status: 404 }
      );
    }

    const valid = verifyRazorpayPaymentSignature({
      orderId,
      paymentId,
      signature,
    });
    if (!valid) {
      await prisma.subscriptionOrder.update({
        where: { id: order.id },
        data: { status: "FAILED" },
      });
      return NextResponse.json(
        { error: "Invalid payment signature." },
        { status: 400 }
      );
    }

    const planCode: PlanCode =
      order.planCode === "PRO_YEARLY" ? "PRO_YEARLY" : "PRO_MONTHLY";
    const nextExpiry = computePlanExpiry(auth.user.planExpiresAt, planCode);

    await prisma.$transaction([
      prisma.subscriptionOrder.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          razorpayPaymentId: paymentId,
        },
      }),
      prisma.parentUser.update({
        where: { id: auth.user.id },
        data: {
          planTier: "PRO",
          planExpiresAt: nextExpiry,
        },
      }),
    ]);

    return NextResponse.json({
      verified: true,
      planTier: "PRO",
      planExpiresAt: nextExpiry,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not verify payment." },
      { status: 400 }
    );
  }
}
