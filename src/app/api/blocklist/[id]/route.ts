import { NextRequest, NextResponse } from "next/server";
import { isParentAuthorized } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = await req.json();
    const updated = await prisma.blocklistRule.update({
      where: { id },
      data: { isActive: Boolean(body.isActive) },
    });
    return NextResponse.json({ rule: updated });
  } catch {
    return NextResponse.json({ error: "Rule not found." }, { status: 404 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    await prisma.blocklistRule.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Rule not found." }, { status: 404 });
  }
}
