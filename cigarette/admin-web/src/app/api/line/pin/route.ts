import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { checkPin, isPin, setPin } from "@/lib/line";

export const dynamic = "force-dynamic";

const locked = (wait?: number) =>
  NextResponse.json({ success: false, error: wait ? `Too many tries, wait ${wait}s` : "Wrong PIN", wait }, { status: wait ? 429 : 403 });

/** POST /api/line/pin {pin} — check the PIN (the app and the LINE page lock use this). */
export async function POST(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
  try {
    const { pin } = await request.json();
    const r = await checkPin(auth.userId, pin);
    return r.ok ? NextResponse.json({ success: true, data: { hasPin: r.hasPin } }) : locked(r.wait);
  } catch (e: any) {
    console.error("pin check error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

/** PUT /api/line/pin {pin, currentPin?} — set, change or (pin=null) remove the PIN. Changing needs the current one. */
export async function PUT(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
  try {
    const { pin, currentPin } = await request.json();
    if (pin !== null && !isPin(pin)) return NextResponse.json({ success: false, error: "PIN must be 4 digits" }, { status: 400 });
    const r = await checkPin(auth.userId, currentPin);
    if (!r.ok) return locked(r.wait);
    if (pin === null) await prisma.userPin.deleteMany({ where: { userId: auth.userId } });
    else await setPin(auth.userId, pin);
    return NextResponse.json({ success: true, data: { hasPin: pin !== null } });
  } catch (e: any) {
    console.error("pin set error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
