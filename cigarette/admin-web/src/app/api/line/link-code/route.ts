import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

const TTL_MS = 10 * 60 * 1000;

/** POST /api/line/link-code — a fresh 4-digit code (10 minutes) to send to the LINE OA. */
export async function POST(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
  try {
    const now = new Date();
    await prisma.lineLinkCode.deleteMany({ where: { expiresAt: { lt: now } } });
    // No two live codes are equal, so a code always points at exactly one account.
    const live = new Set((await prisma.lineLinkCode.findMany({ where: { userId: { not: auth.userId } }, select: { code: true } })).map((c) => c.code));
    let code = "";
    for (let i = 0; i < 50 && (!code || live.has(code)); i++) code = String(crypto.randomInt(0, 10000)).padStart(4, "0");
    if (live.has(code)) return NextResponse.json({ success: false, error: "Try again shortly" }, { status: 503 });
    const expiresAt = new Date(now.getTime() + TTL_MS);
    await prisma.lineLinkCode.upsert({ where: { userId: auth.userId }, update: { code, expiresAt }, create: { userId: auth.userId, code, expiresAt } });
    return NextResponse.json({ success: true, data: { code, expiresAt: expiresAt.toISOString() } });
  } catch (e: any) {
    console.error("line link-code error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
