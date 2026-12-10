import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { DAYS_OF_WEEK } from "@/lib/constants";
import { clearLiveDiscoveryMemoryCache } from "@/lib/live-shorts";
import { prisma } from "@/lib/prisma";
import { normalizeBlocklistValue } from "@/lib/video-url";

export async function PATCH(req: NextRequest) {
  if (!isAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = String(body?.action ?? "");

    if (action === "UPDATE_GLOBAL_SETTINGS") {
      const data: {
        liveDiscoveryEnabled?: boolean;
        testDayOverride?: string | null;
        pinCode?: string;
      } = {};

      if (typeof body?.liveDiscoveryEnabled === "boolean") {
        data.liveDiscoveryEnabled = body.liveDiscoveryEnabled;
      }
      if ("testDayOverride" in body) {
        const day = body.testDayOverride
          ? String(body.testDayOverride).toUpperCase()
          : null;
        if (day && !DAYS_OF_WEEK.includes(day as (typeof DAYS_OF_WEEK)[number])) {
          return NextResponse.json({ error: "Invalid weekday." }, { status: 400 });
        }
        data.testDayOverride = day;
      }
      if (typeof body?.pinCode === "string" && body.pinCode.trim()) {
        const pin = body.pinCode.trim();
        if (!/^\d{4,6}$/.test(pin)) {
          return NextResponse.json(
            { error: "PIN must be 4 to 6 digits." },
            { status: 400 }
          );
        }
        data.pinCode = pin;
      }

      const settings = await prisma.parentSettings.upsert({
        where: { id: 1 },
        update: data,
        create: {
          id: 1,
          pinCode: data.pinCode ?? "1234",
          dailyClipLimit: 0,
          liveDiscoveryEnabled: data.liveDiscoveryEnabled ?? true,
          testDayOverride: data.testDayOverride ?? null,
        },
      });
      return NextResponse.json({ globalSettings: settings });
    }

    if (action === "FLUSH_LIVE_POOL") {
      const cacheKey = body?.cacheKey ? String(body.cacheKey) : undefined;
      if (cacheKey) {
        await prisma.liveDiscoveryPool.deleteMany({ where: { cacheKey } });
        clearLiveDiscoveryMemoryCache(cacheKey);
      } else {
        await prisma.liveDiscoveryPool.deleteMany({});
        clearLiveDiscoveryMemoryCache();
      }
      return NextResponse.json({ flushed: true, cacheKey: cacheKey ?? "ALL" });
    }

    if (action === "ADD_GLOBAL_BLOCK_RULE") {
      const ruleType = String(body?.ruleType ?? "KEYWORD").toUpperCase();
      const rawValue = String(body?.value ?? "").trim();
      const reason = String(body?.reason ?? "Blocked by app admin").trim();

      if (!["VIDEO_ID", "CREATOR", "KEYWORD"].includes(ruleType)) {
        return NextResponse.json({ error: "Invalid rule type." }, { status: 400 });
      }
      if (!rawValue) {
        return NextResponse.json(
          { error: "Block rule value is required." },
          { status: 400 }
        );
      }

      const value = normalizeBlocklistValue(ruleType, rawValue);

      const rule = await prisma.blocklistRule.create({
        data: {
          parentId: null,
          ruleType,
          value,
          reason,
          isActive: true,
        },
      });
      return NextResponse.json({ rule }, { status: 201 });
    }

    if (action === "TOGGLE_GLOBAL_BLOCK_RULE") {
      const id = String(body?.id ?? "");
      const isActive = Boolean(body?.isActive);
      const existing = await prisma.blocklistRule.findFirst({
        where: { id, parentId: null },
      });
      if (!existing) {
        return NextResponse.json({ error: "Rule not found." }, { status: 404 });
      }
      const rule = await prisma.blocklistRule.update({
        where: { id },
        data: { isActive },
      });
      return NextResponse.json({ rule });
    }

    if (action === "DELETE_GLOBAL_BLOCK_RULE") {
      const id = String(body?.id ?? "");
      await prisma.blocklistRule.deleteMany({
        where: { id, parentId: null },
      });
      return NextResponse.json({ deleted: true });
    }

    if (action === "UPDATE_GLOBAL_VIDEO_STATUS") {
      const id = String(body?.id ?? "");
      const approvalStatus = String(body?.approvalStatus ?? "").toUpperCase();
      if (!["APPROVED", "PENDING", "BLOCKED"].includes(approvalStatus)) {
        return NextResponse.json(
          { error: "Invalid approval status." },
          { status: 400 }
        );
      }
      const existing = await prisma.video.findFirst({
        where: { id, parentId: null },
      });
      if (!existing) {
        return NextResponse.json({ error: "Video not found." }, { status: 404 });
      }
      const video = await prisma.video.update({
        where: { id },
        data: { approvalStatus },
      });
      return NextResponse.json({ video });
    }

    if (action === "DELETE_GLOBAL_VIDEO") {
      const id = String(body?.id ?? "");
      await prisma.video.deleteMany({ where: { id, parentId: null } });
      return NextResponse.json({ deleted: true });
    }

    return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: "Failed to apply admin control change." },
      { status: 400 }
    );
  }
}
