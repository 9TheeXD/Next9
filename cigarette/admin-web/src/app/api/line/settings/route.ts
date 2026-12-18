import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { cleanSettings, SETTING_FIELDS } from "@/lib/line";

export const dynamic = "force-dynamic";

const select = { lineUserId: false, ...Object.fromEntries(Object.keys(SETTING_FIELDS).map((k) => [k, true])), linkedAt: true };

/** GET /api/line/settings — link state, the LINE link code, reminder settings, and whether a PIN is set. */
export async function GET(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
  try {
    const [link, pin, user] = await Promise.all([
      prisma.lineLink.findUnique({ where: { userId: auth.userId }, select }),
      prisma.userPin.findUnique({ where: { userId: auth.userId }, select: { userId: true } }),
      prisma.user.findUnique({ where: { id: auth.userId }, select: { lineCode: true } }),
    ]);
    return NextResponse.json({ success: true, data: { linked: !!link, settings: link, hasPin: !!pin, code: user?.lineCode ?? null } });
  } catch (e: any) {
    console.error("line settings get error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

/** PUT /api/line/settings — change reminder settings (only for the signed-in user's own link). */
export async function PUT(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
  try {
    const data = cleanSettings(await request.json());
    if (!data || !Object.keys(data).length) return NextResponse.json({ success: false, error: "Invalid settings" }, { status: 400 });
    const res = await prisma.lineLink.updateMany({ where: { userId: auth.userId }, data });
    if (!res.count) return NextResponse.json({ success: false, error: "LINE is not linked" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("line settings put error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
