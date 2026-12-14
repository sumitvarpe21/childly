import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { DAYS_OF_WEEK } from "@/lib/constants";
import { clearPublicScopeCache } from "@/lib/feed-service";
import { clearLiveDiscoveryMemoryCache } from "@/lib/live-shorts";
import { prisma } from "@/lib/prisma";
import { normalizeBlocklistValue } from "@/lib/video-url";
import { resolveYouTubeChannel } from "@/lib/youtube-channels";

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

    if (action === "ADD_DEFAULT_CHANNEL") {
      const rawInput = String(body?.channelInput ?? body?.input ?? "").trim();
      const resolved = await resolveYouTubeChannel(rawInput);

      const existing = await prisma.trustedChannel.findFirst({
        where: {
          parentId: null,
          OR: [
            { channelUrl: resolved.channelUrl },
            ...(resolved.channelId ? [{ channelId: resolved.channelId }] : []),
          ],
        },
      });
      if (existing) {
        return NextResponse.json(
          {
            error: `"${existing.channelTitle}" is already in the default channels list.`,
          },
          { status: 409 }
        );
      }

      const channel = await prisma.trustedChannel.create({
        data: {
          parentId: null,
          channelId: resolved.channelId,
          handle: resolved.handle,
          channelTitle: resolved.channelTitle,
          channelUrl: resolved.channelUrl,
          isDefault: true,
          isActive: true,
        },
      });

      // Seed this new admin default channel to existing parents who don't already have it
      const parents = await prisma.parentUser.findMany({
        select: { id: true },
      });
      if (parents.length > 0) {
        await prisma.trustedChannel.createMany({
          data: parents.map((p) => ({
            parentId: p.id,
            channelId: resolved.channelId,
            handle: resolved.handle,
            channelTitle: resolved.channelTitle,
            channelUrl: resolved.channelUrl,
            isDefault: true,
            isActive: true,
          })),
          skipDuplicates: true,
        });
      }

      clearPublicScopeCache();
      return NextResponse.json({ channel }, { status: 201 });
    }

    if (action === "EDIT_DEFAULT_CHANNEL") {
      const id = String(body?.id ?? "");
      const existing = await prisma.trustedChannel.findFirst({
        where: { id, parentId: null },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "Default channel not found." },
          { status: 404 }
        );
      }
      const nextTitle =
        typeof body?.channelTitle === "string" && body.channelTitle.trim()
          ? body.channelTitle.trim().slice(0, 100)
          : existing.channelTitle;
      const channel = await prisma.trustedChannel.update({
        where: { id },
        data: { channelTitle: nextTitle },
      });
      clearPublicScopeCache();
      return NextResponse.json({ channel });
    }

    if (action === "TOGGLE_DEFAULT_CHANNEL") {
      const id = String(body?.id ?? "");
      const isActive = Boolean(body?.isActive);
      const existing = await prisma.trustedChannel.findFirst({
        where: { id, parentId: null },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "Default channel not found." },
          { status: 404 }
        );
      }
      const channel = await prisma.trustedChannel.update({
        where: { id },
        data: { isActive },
      });
      clearPublicScopeCache();
      return NextResponse.json({ channel });
    }

    if (action === "DELETE_DEFAULT_CHANNEL") {
      const id = String(body?.id ?? "");
      await prisma.trustedChannel.deleteMany({
        where: { id, parentId: null },
      });
      clearPublicScopeCache();
      return NextResponse.json({ deleted: true });
    }

    return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to apply admin control change.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
