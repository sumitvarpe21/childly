import { NextRequest, NextResponse } from "next/server";
import { isParentAuthorized } from "@/lib/auth";
import { BLOCKLIST_RULE_TYPES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { normalizeBlocklistValue } from "@/lib/video-url";

export async function GET(req: NextRequest) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  const rules = await prisma.blocklistRule.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ rules });
}

export async function POST(req: NextRequest) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const ruleType = String(body.ruleType ?? "").trim().toUpperCase();
    const rawValue = String(body.value ?? "").trim();
    const reason = body.reason ? String(body.reason).trim() : null;

    if (
      !BLOCKLIST_RULE_TYPES.includes(
        ruleType as (typeof BLOCKLIST_RULE_TYPES)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Rule type must be VIDEO_ID, CREATOR, or KEYWORD." },
        { status: 400 }
      );
    }

    if (!rawValue) {
      return NextResponse.json(
        { error: "Rule value is required." },
        { status: 400 }
      );
    }

    const value = normalizeBlocklistValue(ruleType, rawValue);
    const created = await prisma.blocklistRule.create({
      data: {
        ruleType,
        value,
        reason,
        isActive: true,
      },
    });

    return NextResponse.json({ rule: created }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create blocklist rule." },
      { status: 400 }
    );
  }
}
