import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** DELETE /api/line/link — unlink this account from LINE (reminders stop). */
export async function DELETE(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
  try {
    await prisma.lineLink.deleteMany({ where: { userId: auth.userId } });
    await prisma.lineLinkCode.deleteMany({ where: { userId: auth.userId } });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("line unlink error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
