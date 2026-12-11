import { NextRequest, NextResponse } from "next/server";
import { getLoggedInAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function sanitizeDeviceLabel(ua: string): string {
  const lower = ua.toLowerCase();
  if (/iphone|ipad|ipod/.test(lower)) return "iOS";
  if (/android/.test(lower)) return "Android";
  if (/mobile/.test(lower)) return "Mobile";
  if (/windows|macintosh|linux/.test(lower)) return "Desktop";
  return ua.slice(0, 60) || "Web";
}

export async function POST(req: NextRequest) {
  try {
    const rawText = await req.text();
    if (!rawText) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const body = JSON.parse(rawText) as {
      sessionKey?: string;
      currentDay?: string;
      currentTitle?: string;
      leaving?: boolean;
    };

    const sessionKey = String(body?.sessionKey ?? "")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 80);

    if (sessionKey.length < 8) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    if (body?.leaving) {
      await prisma.viewerSession
        .updateMany({
          where: { sessionKey },
          data: { isActive: false },
        })
        .catch(() => {});
      return NextResponse.json({ ok: true });
    }

    const account = getLoggedInAccount(req);
    let validParentId: string | null = null;
    if (account?.userId) {
      const parent = await prisma.parentUser
        .findUnique({
          where: { id: account.userId },
          select: { id: true },
        })
        .catch(() => null);
      validParentId = parent?.id ?? null;
    }

    const currentDay = String(body?.currentDay ?? "").trim().slice(0, 24);
    const currentTitle = String(body?.currentTitle ?? "").trim().slice(0, 120);
    const deviceLabel = sanitizeDeviceLabel(
      req.headers.get("user-agent") ?? ""
    );

    await prisma.viewerSession.upsert({
      where: { sessionKey },
      update: {
        isActive: true,
        isLoggedIn: Boolean(validParentId),
        parentId: validParentId,
        currentDay,
        currentTitle,
        userAgent: deviceLabel,
      },
      create: {
        sessionKey,
        isActive: true,
        isLoggedIn: Boolean(validParentId),
        parentId: validParentId,
        currentDay,
        currentTitle,
        userAgent: deviceLabel,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
