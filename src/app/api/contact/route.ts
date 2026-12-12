import { NextRequest, NextResponse } from "next/server";
import { sendContactSupportEmail } from "@/lib/email-delivery";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  formatRetryAfterMessage,
  getClientIp,
  RATE_LIMIT_CONFIGS,
  recordRateLimitAttempt,
} from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateKeys = [
      { key: `contact-ip:${ip}`, config: RATE_LIMIT_CONFIGS.RECOVERY_EMAIL },
    ];
    const preCheck = await checkRateLimit(rateKeys);
    if (!preCheck.allowed) {
      return NextResponse.json(
        {
          error: formatRetryAfterMessage(
            preCheck.retryAfterSeconds,
            "contact submissions"
          ),
        },
        {
          status: 429,
          headers: { "Retry-After": String(preCheck.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const topic = String(body?.topic ?? "SUPPORT").trim().slice(0, 40) || "SUPPORT";
    const name = String(body?.name ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const details = String(body?.details ?? "").trim().slice(0, 120);
    const message = String(body?.message ?? "").trim();

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address so we can reply." },
        { status: 400 }
      );
    }

    if (!message || message.length < 10) {
      return NextResponse.json(
        { error: "Please write a message of at least 10 characters." },
        { status: 400 }
      );
    }

    await recordRateLimitAttempt(rateKeys);

    const saved = await prisma.contactMessage.create({
      data: {
        topic,
        name: name.slice(0, 100),
        email,
        details,
        message: message.slice(0, 2000),
      },
    });

    await sendContactSupportEmail({
      topic,
      name: saved.name,
      fromEmail: saved.email,
      details: saved.details,
      message: saved.message,
    }).catch(() => {});

    return NextResponse.json(
      {
        submitted: true,
        message:
          topic === "REVIEW"
            ? "Thank you for sharing your parent feedback!"
            : "Message received! Our parent support team will reply via email.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not submit your message. Please try again." },
      { status: 400 }
    );
  }
}
