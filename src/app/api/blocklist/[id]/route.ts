import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedParent } from "@/lib/auth";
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
  const existing = await prisma.blocklistRule.findFirst({
    where: { id, parentId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Rule not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const updated = await prisma.blocklistRule.update({
      where: { id: existing.id },
      data: { isActive: Boolean(body.isActive) },
    });
    return NextResponse.json({ rule: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update rule." }, { status: 400 });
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
  const existing = await prisma.blocklistRule.findFirst({
    where: { id, parentId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Rule not found." }, { status: 404 });
  }

  await prisma.blocklistRule.delete({ where: { id: existing.id } });
  return NextResponse.json({ deleted: true });
}
