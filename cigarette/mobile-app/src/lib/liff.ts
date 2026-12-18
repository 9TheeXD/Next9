// LIFF mode: the app opened inside LINE (LIFF endpoint = https://app.../?liff=1). The user signs in
// with their LINE account (POST /api/line/session) instead of the normal app sign-in.
import { Platform } from "react-native";

declare global {
  interface Window {
    liff?: { init(o: { liffId: string }): Promise<void>; isLoggedIn(): boolean; login(o?: { redirectUri?: string }): void; getIDToken(): string | null };
  }
}

const FLAG = "nb_liff";
const web = Platform.OS === "web" && typeof window !== "undefined";

function query(): URLSearchParams {
  const q = new URLSearchParams(window.location.search);
  // Before liff.init the deep link is still packed in liff.state ("?to=line-settings").
  const state = q.get("liff.state");
  if (state) new URLSearchParams(state.split("?")[1] || "").forEach((v, k) => q.set(k, v));
  return q;
}

/** True for the whole tab once it was opened as LIFF: the router drops ?liff=1 from the URL right away. */
export const isLiff: boolean = (() => {
  if (!web) return false;
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get("liff") === "1" || q.has("liff.state")) sessionStorage.setItem(FLAG, "1");
    return sessionStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
})();

let target: string | null = null;
/** Where the LINE link asked to go (to=line-settings; old links: tab=settings). Read once. */
export function takeLiffTarget(): "line-settings" | null {
  const t = target;
  target = null;
  return t === "line-settings" || t === "settings" ? "line-settings" : null;
}

/** Loads the LIFF SDK, runs liff.init and returns LINE's id token (null = not signed in to LINE). */
export async function liffIdToken(): Promise<string | null> {
  const q = query();
  target = q.get("to") || q.get("tab");
  if (!window.liff) {
    await new Promise<void>((ok, fail) => {
      const s = document.createElement("script");
      s.src = "https://static.line-scdn.net/liff/edge/2/sdk.js";
      s.onload = () => ok();
      s.onerror = () => fail(new Error("sdk"));
      document.head.appendChild(s);
    });
  }
  await window.liff!.init({ liffId: process.env.EXPO_PUBLIC_LIFF_ID || "" });
  if (!window.liff!.isLoggedIn()) {
    window.liff!.login({ redirectUri: window.location.href });
    return new Promise(() => {}); // LINE takes over the page
  }
  return window.liff!.getIDToken();
}

/** The API said 401 (the 12-hour token ran out): reload to sign in with LINE again. At most once a minute, so a dead link cannot loop. */
export function liffReauth(): boolean {
  if (!isLiff) return false;
  const last = Number(sessionStorage.getItem("nb_liff_reload") || 0);
  if (Date.now() - last < 60_000) return false;
  sessionStorage.setItem("nb_liff_reload", String(Date.now()));
  window.location.reload();
  return true;
}
