import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedParent } from "@/lib/auth";
import { APPROVAL_STATUSES, LANGUAGES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const existing = await prisma.video.findFirst({
    where: { id, parentId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (body.approvalStatus !== undefined) {
      const status = String(body.approvalStatus).trim().toUpperCase();
      if (
        !APPROVAL_STATUSES.includes(status as (typeof APPROVAL_STATUSES)[number])
      ) {
        return NextResponse.json(
          { error: "Invalid approval status." },
          { status: 400 }
        );
      }
      data.approvalStatus = status;
    }

    if (body.theme !== undefined) data.theme = String(body.theme).trim();

    if (body.language !== undefined) {
      const lang = String(body.language).trim().toUpperCase();
      if (!LANGUAGES.includes(lang as (typeof LANGUAGES)[number])) {
        return NextResponse.json({ error: "Invalid language." }, { status: 400 });
      }
      data.language = lang;
    }

    if (body.title !== undefined) data.title = String(body.title).trim();
    if (body.creatorName !== undefined)
      data.creatorName = String(body.creatorName).trim();
    if (body.tags !== undefined) data.tags = String(body.tags).trim();
    if (body.ageGroup !== undefined)
      data.ageGroup = String(body.ageGroup).trim();

    const updated = await prisma.video.update({
      where: { id: existing.id },
      data,
    });

    return NextResponse.json({ video: updated });
  } catch {
    return NextResponse.json(
      { error: "Update failed." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const existing = await prisma.video.findFirst({
    where: { id, parentId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  await prisma.video.delete({ where: { id: existing.id } });
  return NextResponse.json({ deleted: true });
}
