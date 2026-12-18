import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { summaryOf, TIPS } from "@/lib/line";

export const dynamic = "force-dynamic";

/** GET /api/line/summary — today's numbers and the tips list for the LINE web page. */
export async function GET(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth) return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
  try {
    return NextResponse.json({ success: true, data: { summary: await summaryOf(auth.userId), tips: TIPS } });
  } catch (e: any) {
    console.error("line summary error:", e.message);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
