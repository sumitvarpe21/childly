import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Parent ID is required." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const updateData: {
      liveDiscoveryEnabled?: boolean;
      pinCode?: string;
      passwordHash?: string;
      name?: string;
    } = {};

    if (typeof body?.liveDiscoveryEnabled === "boolean") {
      updateData.liveDiscoveryEnabled = body.liveDiscoveryEnabled;
    }

    if (typeof body?.pinCode === "string") {
      const pin = body.pinCode.trim();
      if (!/^\d{4,6}$/.test(pin)) {
        return NextResponse.json(
          { error: "Parent PIN must be 4 to 6 digits." },
          { status: 400 }
        );
      }
      updateData.pinCode = pin;
    }

    if (typeof body?.newPassword === "string" && body.newPassword.length > 0) {
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      updateData.passwordHash = hashPassword(body.newPassword);
    }

    if (typeof body?.name === "string" && body.name.trim().length >= 2) {
      updateData.name = body.name.trim();
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No valid fields provided to update." },
        { status: 400 }
      );
    }

    const updated = await prisma.parentUser.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        pinCode: true,
        liveDiscoveryEnabled: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ parent: updated });
  } catch {
    return NextResponse.json(
      { error: "Could not update parent account." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Parent ID is required." }, { status: 400 });
  }

  try {
    await prisma.parentUser.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch {
    return NextResponse.json(
      { error: "Parent account not found or could not be deleted." },
      { status: 404 }
    );
  }
}
