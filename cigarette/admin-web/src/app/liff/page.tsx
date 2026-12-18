import { redirect } from "next/navigation";
import { APP_URL } from "@/lib/line";

/** Old LIFF endpoint: the LINE page is now the real app. Forward there in LIFF mode, keeping the query (to=line-settings, liff.state, ...). */
export default async function Liff({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = new URLSearchParams({ liff: "1" });
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === "string" && k !== "liff") q.set(k, v);
  redirect(`${APP_URL}/?${q}`);
}
