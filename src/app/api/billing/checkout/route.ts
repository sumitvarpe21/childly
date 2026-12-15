import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedParent } from "@/lib/auth";
import {
  FAMILY_PRO_PLANS,
  getRazorpayKeyId,
  isRazorpayConfigured,
  PlanCode,
} from "@/lib/billing";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Please log in and unlock your Parent PIN to upgrade." },
      { status: 401 }
    );
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      {
        error:
          "Online checkout is not enabled yet—all Family Pro features are currently free during beta!",
        code: "BILLING_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const rawCode = String(body?.planCode ?? "PRO_MONTHLY").toUpperCase();
    if (rawCode !== "PRO_MONTHLY" && rawCode !== "PRO_YEARLY") {
      return NextResponse.json(
        { error: "Invalid subscription plan selected." },
        { status: 400 }
      );
    }

    const planCode = rawCode as PlanCode;
    const plan = FAMILY_PRO_PLANS[planCode];
    const keyId = getRazorpayKeyId();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: plan.amountPaise,
        currency: "INR",
        receipt: `childly_${auth.user.id.slice(-8)}_${Date.now()}`,
        notes: {
          parentId: auth.user.id,
          planCode,
        },
      }),
    });

    if (!rzpRes.ok) {
      const errBody = await rzpRes.text().catch(() => "");
      console.error("[billing/checkout] Razorpay order failed:", errBody);
      return NextResponse.json(
        { error: "Could not initialize payment order. Please try again." },
        { status: 502 }
      );
    }

    const orderData = (await rzpRes.json()) as {
      id: string;
      amount: number;
      currency: string;
    };

    await prisma.subscriptionOrder.create({
      data: {
        parentId: auth.user.id,
        planCode,
        amountPaise: orderData.amount,
        currency: orderData.currency,
        razorpayOrderId: orderData.id,
        status: "CREATED",
      },
    });

    return NextResponse.json({
      orderId: orderData.id,
      amountPaise: orderData.amount,
      currency: orderData.currency,
      keyId,
      plan,
      prefill: {
        name: auth.user.name,
        email: auth.user.email,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to start checkout." },
      { status: 400 }
    );
  }
}
