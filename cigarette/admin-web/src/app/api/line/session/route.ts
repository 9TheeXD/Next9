import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createToken } from "@/lib/auth";
import { checkPin, lineUserFromIdToken } from "@/lib/line";

export const dynamic = "force-dynamic";

/**
 * POST /api/line/session {idToken, pin?} — the LINE web page (LIFF) signs in here. LINE vouches for
 * who the user is; the account must already be linked, and a PIN, if set, must match. The reply is a
 * 12-hour token the page uses on the normal API.
 */
export async function POST(request: NextRequest) {
  try {
    const { idToken, pin } = await request.json();
    const lineUserId = await lineUserFromIdToken(String(idToken || ""));
    if (!lineUserId) return NextResponse.json({ success: false, error: "LINE sign-in failed" }, { status: 401 });
    const link = await prisma.lineLink.findUnique({ where: { lineUserId }, include: { user: { select: { id: true, role: true, isDeleted: true } } } });
    if (!link || link.user.isDeleted) return NextResponse.json({ success: true, data: { linked: false } });
    const r = await checkPin(link.userId, pin);
    if (!r.ok) {
      if (!pin) return NextResponse.json({ success: true, data: { linked: true, needPin: true } });
      return NextResponse.json(
        { success: false, data: { linked: true, needPin: true }, error: r.wait ? `Too many tries, wait ${r.wait}s` : "Wrong PIN", wait: r.wait },
        { status: r.wait ? 429 : 403 }
      );
    }
    return NextResponse.json({ success: true, data: { linked: true, token: createToken({ userId: link.user.id, role: link.user.role }, "12h") } });
  } catch (e: any) {
    console.error("line session error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
