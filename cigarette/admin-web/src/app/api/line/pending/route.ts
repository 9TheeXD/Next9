import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { LINKED_TEXT, bindLine, push, text } from "@/lib/line";

export const dynamic = "force-dynamic";

const unauth = () => NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
const live = (userId: string) => prisma.lineLinkRequest.findFirst({ where: { userId, expiresAt: { gt: new Date() } } });

/** GET /api/line/pending — the LINE link request waiting for this user's approval, or null. */
export async function GET(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return unauth();
  try {
    const r = await live(auth.userId);
    return NextResponse.json({ success: true, data: r ? { lineName: r.lineName, expiresAt: r.expiresAt } : null });
  } catch (e: any) {
    console.error("line pending error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

/** POST /api/line/pending {approve} — approve (bind + confirm in LINE) or deny (drop silently) the request. */
export async function POST(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return unauth();
  try {
    const { approve } = await request.json();
    if (typeof approve !== "boolean") return NextResponse.json({ success: false, error: "approve must be boolean" }, { status: 400 });
    const r = await live(auth.userId);
    if (!r) {
      await prisma.lineLinkRequest.deleteMany({ where: { userId: auth.userId } });
      return NextResponse.json({ success: false, error: "No pending request" }, { status: 404 });
    }
    if (!approve) {
      await prisma.lineLinkRequest.deleteMany({ where: { userId: auth.userId } });
      return NextResponse.json({ success: true, data: { linked: false } });
    }
    await bindLine(r.lineUserId, auth.userId);
    await push(r.lineUserId, [text(LINKED_TEXT)]);
    return NextResponse.json({ success: true, data: { linked: true } });
  } catch (e: any) {
    console.error("line pending respond error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
