import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedParent } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  MAX_TRUSTED_CHANNELS,
  resolveYouTubeChannel,
} from "@/lib/youtube-channels";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login and PIN required." },
      { status: 401 }
    );
  }

  const channels = await prisma.trustedChannel.findMany({
    where: { parentId: auth.user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    channels,
    customCount: channels.filter((c) => !c.isDefault).length,
    maxChannels: MAX_TRUSTED_CHANNELS,
    trustedChannelsOnly: auth.user.trustedChannelsOnly,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login and PIN required." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();

    if (body?.action === "SYNC_DEFAULTS") {
      const defaults = await prisma.trustedChannel.findMany({
        where: { parentId: null, isActive: true },
        orderBy: { createdAt: "asc" },
      });

      if (defaults.length > 0) {
        await prisma.trustedChannel.createMany({
          data: defaults.map((d) => ({
            parentId: auth.user!.id,
            channelId: d.channelId,
            handle: d.handle,
            channelTitle: d.channelTitle,
            channelUrl: d.channelUrl,
            isDefault: true,
            isActive: true,
          })),
          skipDuplicates: true,
        });
      }

      const channels = await prisma.trustedChannel.findMany({
        where: { parentId: auth.user.id },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      });
      return NextResponse.json({ channels, synced: true });
    }

    const customCount = await prisma.trustedChannel.count({
      where: { parentId: auth.user.id, isDefault: false },
    });
    if (customCount >= MAX_TRUSTED_CHANNELS) {
      return NextResponse.json(
        {
          error: `You can add up to ${MAX_TRUSTED_CHANNELS} custom YouTube channels alongside Admin defaults. Edit or remove one to add another.`,
        },
        { status: 400 }
      );
    }

    const rawInput = String(body?.channelInput ?? body?.input ?? "");
    const resolved = await resolveYouTubeChannel(rawInput);

    const duplicate = await prisma.trustedChannel.findFirst({
      where: {
        parentId: auth.user.id,
        OR: [
          { channelUrl: resolved.channelUrl },
          ...(resolved.channelId ? [{ channelId: resolved.channelId }] : []),
        ],
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `"${duplicate.channelTitle}" is already in your trusted channels.` },
        { status: 409 }
      );
    }

    const channel = await prisma.trustedChannel.create({
      data: {
        parentId: auth.user.id,
        channelId: resolved.channelId,
        handle: resolved.handle,
        channelTitle: resolved.channelTitle,
        channelUrl: resolved.channelUrl,
        isDefault: false,
        isActive: true,
      },
    });

    return NextResponse.json({ channel }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not add trusted channel.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
