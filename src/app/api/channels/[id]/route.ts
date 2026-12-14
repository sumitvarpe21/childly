import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedParent } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveYouTubeChannel } from "@/lib/youtube-channels";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login and PIN required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Channel ID required." }, { status: 400 });
  }

  const existing = await prisma.trustedChannel.findFirst({
    where: { id, parentId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Channel not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const updates: {
      channelTitle?: string;
      isActive?: boolean;
      channelId?: string | null;
      handle?: string | null;
      channelUrl?: string;
    } = {};

    if (typeof body?.channelInput === "string" && body.channelInput.trim()) {
      const resolved = await resolveYouTubeChannel(body.channelInput.trim());
      const duplicate = await prisma.trustedChannel.findFirst({
        where: {
          parentId: auth.user.id,
          id: { not: id },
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
      updates.channelId = resolved.channelId;
      updates.handle = resolved.handle;
      updates.channelUrl = resolved.channelUrl;
      updates.channelTitle =
        typeof body?.channelTitle === "string" && body.channelTitle.trim()
          ? body.channelTitle.trim().slice(0, 100)
          : resolved.channelTitle;
    } else if (
      typeof body?.channelTitle === "string" &&
      body.channelTitle.trim()
    ) {
      updates.channelTitle = body.channelTitle.trim().slice(0, 100);
    }

    if (typeof body?.isActive === "boolean") {
      updates.isActive = body.isActive;
    }

    const channel = await prisma.trustedChannel.update({
      where: { id },
      data: updates,
    });

    return NextResponse.json({ channel });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not update trusted channel.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login and PIN required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Channel ID required." }, { status: 400 });
  }

  await prisma.trustedChannel.deleteMany({
    where: { id, parentId: auth.user.id },
  });

  return NextResponse.json({ deleted: true });
}
