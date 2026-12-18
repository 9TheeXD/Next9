import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createToken } from "@/lib/auth";
import { checkPin, lineUserFromIdToken, linkByCode } from "@/lib/line";

export const dynamic = "force-dynamic";

const fail = (status: number, error: string, data: Record<string, unknown>) => NextResponse.json({ success: false, error, data }, { status });

/**
 * POST /api/line/session {idToken, code?, pin?} — the app signs in here when it runs inside LINE (LIFF).
 * LINE vouches for who the user is. Not linked yet: send the app's link code (ab1234) to link first.
 * Then the 4-digit PIN, if one is set. Reply data.step: "notLinked" | "needPin" | "token" (with a 12-hour token).
 * Errors: line_failed, bad_code, locked (data.mins), wrong_pin (data.wait seconds when locked).
 */
export async function POST(request: NextRequest) {
  try {
    const { idToken, code, pin } = await request.json();
    const lineUserId = await lineUserFromIdToken(String(idToken || ""));
    if (!lineUserId) return fail(401, "line_failed", { step: "lineFailed" });
    const link = await prisma.lineLink.findUnique({ where: { lineUserId }, select: { userId: true, user: { select: { isDeleted: true } } } });
    let userId = link && !link.user.isDeleted ? link.userId : null;
    if (!userId) {
      if (!code) return NextResponse.json({ success: true, data: { step: "notLinked" } });
      const r = await linkByCode(lineUserId, String(code));
      if (r.status === "locked") return fail(429, "locked", { step: "notLinked", mins: r.mins });
      if (r.status === "bad") return fail(403, "bad_code", { step: "notLinked" });
      userId = r.userId;
    }
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
    if (!user) return fail(401, "line_failed", { step: "lineFailed" });
    const r = await checkPin(user.id, pin);
    if (!r.ok) {
      if (!pin && !r.wait) return NextResponse.json({ success: true, data: { step: "needPin" } });
      return fail(r.wait ? 429 : 403, "wrong_pin", { step: "needPin", wait: r.wait });
    }
    return NextResponse.json({ success: true, data: { step: "token", token: createToken({ userId: user.id, role: user.role }, "12h") } });
  } catch (e: any) {
    console.error("line session error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
