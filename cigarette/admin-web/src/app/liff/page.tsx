"use client";

// The LINE web page (LIFF): opened from the rich menu inside LINE. Signs in with the LINE account,
// asks for the 4-digit PIN when one is set, then offers quick logging, status, tips and settings.

import { useCallback, useEffect, useState } from "react";
import { LuArrowUpRight, LuBell, LuChartLine, LuCloudOff, LuLightbulb, LuLink, LuLock, LuPencilLine, LuWind } from "react-icons/lu";

declare global {
  interface Window {
    liff?: { init(o: { liffId: string }): Promise<void>; isLoggedIn(): boolean; login(): void; getIDToken(): string | null; closeWindow(): void };
  }
}

type Tab = "today" | "status" | "tips" | "settings";
interface Summary { displayName: string; todaySmoked: number | null; todayCravings: number; loggedToday: boolean; smokeFreeDays: number | null; moneySaved: number | null }
interface Settings { enabled: boolean; remindNoLog: boolean; noLogDays: number; remindHour: number; remindMinute: number; remindCraving: boolean; cravingHour: number; remindQuote: boolean; quoteHour: number; remindMilestone: boolean; quietStartHour: number; quietEndHour: number }

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://app-ciga-next9.vercel.app";
const TABS: [Tab, string][] = [["today", "วันนี้"], ["status", "สถานะ"], ["tips", "เคล็ดลับ"], ["settings", "ตั้งค่า"]];

export default function LiffPage() {
  const [phase, setPhase] = useState<"loading" | "pin" | "unlinked" | "ready" | "error">("loading");
  const [msg, setMsg] = useState("");
  const [pin, setPin] = useState("");
  const [token, setToken] = useState("");
  const [tab, setTab] = useState<Tab>("today");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [tips, setTips] = useState<string[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [toast, setToast] = useState("");

  const api = useCallback(
    async (path: string, init?: RequestInit, tk = token) => {
      const res = await fetch(`/api${path}`, { ...init, headers: { "Content-Type": "application/json", ...(tk ? { Authorization: `Bearer ${tk}` } : {}) }, cache: "no-store" });
      return { ok: res.ok, status: res.status, json: await res.json().catch(() => ({})) };
    },
    [token]
  );

  const refresh = useCallback(async (tk = token) => {
    const [a, b] = await Promise.all([api("/line/summary", undefined, tk), api("/line/settings", undefined, tk)]);
    setSummary(a.json.data?.summary ?? null);
    setTips(a.json.data?.tips ?? []);
    setSettings(b.json.data?.settings ?? null);
  }, [api, token]);
  const signIn = useCallback(async (pinTry?: string) => {
    const idToken = window.liff?.getIDToken();
    if (!idToken) {
      setPhase("error");
      setMsg("เปิดหน้านี้จากเมนูใน LINE");
      return;
    }
    const r = await api("/line/session", { method: "POST", body: JSON.stringify({ idToken, pin: pinTry }) }, "");
    const d = r.json.data;
    if (d?.token) {
      setToken(d.token);
      setPhase("ready");
      void refresh(d.token);
    } else if (d?.needPin) {
      setPhase("pin");
      setMsg(pinTry ? r.json.error || "รหัสไม่ถูกต้อง" : "");
      setPin("");
    } else if (d && d.linked === false) setPhase("unlinked");
    else {
      setPhase("error");
      setMsg(r.json.error || "เข้าสู่ระบบไม่สำเร็จ");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  useEffect(() => {
    const s = document.createElement("script");
    s.src = "https://static.line-scdn.net/liff/edge/2/sdk.js";
    s.onload = async () => {
      try {
        await window.liff!.init({ liffId: process.env.NEXT_PUBLIC_LIFF_ID || "" });
        if (!window.liff!.isLoggedIn()) return window.liff!.login();
        const t = new URLSearchParams(location.search).get("tab") as Tab | null;
        if (t && TABS.some(([k]) => k === t)) setTab(t);
        signIn();
      } catch {
        setPhase("error");
        setMsg("เปิดหน้านี้ได้เฉพาะในแอป LINE");
      }
    };
    s.onerror = () => {
      setPhase("error");
      setMsg("โหลด LINE ไม่ได้ ตรวจสอบอินเทอร์เน็ต");
    };
    document.body.appendChild(s);
    return () => void s.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  const say = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2200); };
  const log = async (body: object, ok: string) => { const r = await api("/logs", { method: "POST", body: JSON.stringify(body) }); say(r.ok ? ok : "บันทึกไม่สำเร็จ"); void refresh(); };
  const save = async (patch: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    const r = await api("/line/settings", { method: "PUT", body: JSON.stringify(patch) });
    say(r.ok ? "บันทึกแล้ว" : "บันทึกไม่สำเร็จ");
  };

  // Static paper + still sky wash: nothing animates behind the glass tab bar, so cheap phones never repaint the blur.
  const shell = "cs-page relative min-h-dvh bg-[radial-gradient(28rem_22rem_at_100%_-4rem,var(--color-cs-aurora-a),transparent_70%),radial-gradient(22rem_18rem_at_-6rem_8rem,var(--color-cs-aurora-b),transparent_70%)] bg-no-repeat font-prompt text-cs-text";
  const primaryBtn = "cs-lift inline-flex min-h-14 w-full items-center justify-center rounded-full bg-cs-primary px-7 text-lg font-bold text-white shadow-cs-blue hover:bg-cs-primary-deep disabled:opacity-40 disabled:shadow-none";
  if (phase === "loading")
    return (
      <main className={`${shell} grid place-items-center`}>
        <div className="relative h-28 w-28" aria-hidden>
          <span className="cs-ring inset-0" /><span className="cs-ring inset-3" /><span className="cs-ring inset-6" />
          <span className="absolute inset-9 rounded-full bg-cs-primary shadow-cs-blue" />
        </div>
        <p className="sr-only" role="status">กำลังเปิด…</p>
      </main>
    );
  if (phase === "error")
    return (
      <main className={`${shell} grid place-items-center p-8 text-center`}>
        <div className="max-w-xs">
          <LuCloudOff size={40} className="mx-auto text-cs-primary" aria-hidden />
          <p className="mt-4 text-lg font-semibold leading-relaxed">{msg}</p>
        </div>
      </main>
    );
  if (phase === "unlinked")
    return (
      <main className={`${shell} px-6 pt-20 text-center`}>
        <div className="mx-auto max-w-sm cs-rise">
          <LuLink size={40} className="mx-auto text-cs-primary" aria-hidden />
          <h1 className="mt-4 text-2xl font-bold">ยังไม่ได้เชื่อมกับแอป</h1>
          <p className="mt-3 text-base leading-7 text-cs-dim">เปิดแอป Next Breath › โปรไฟล์ › เชื่อมต่อ LINE<br />ดูรหัส 4 หลักประจำบัญชีของคุณ แล้วพิมพ์ส่งมาในแชท LINE OA</p>
          <a className={`${primaryBtn} mt-8`} href={APP_URL}>เปิดแอป</a>
        </div>
      </main>
    );
  if (phase === "pin")
    return (
      <main className={`${shell} grid place-items-center px-6`}>
        <form className="w-full max-w-xs text-center cs-rise" onSubmit={(e) => { e.preventDefault(); void signIn(pin); }}>
          <LuLock size={36} className="mx-auto text-cs-primary" aria-hidden />
          <h1 className="mt-3 mb-6 text-2xl font-bold">ใส่รหัส 4 หลัก</h1>
          <input aria-label="รหัส 4 หลัก" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            className="w-full rounded-[22px] border border-cs-line bg-cs-surface py-4 text-center text-4xl font-bold tracking-[0.5em] text-cs-text shadow-cs-md outline-none transition-[border-color,box-shadow] focus:border-cs-primary focus:shadow-[0_0_0_4px_rgba(23,103,210,0.15)]" />
          <p className="mt-3 min-h-6 text-sm font-medium text-cs-danger" role="alert">{msg}</p>
          <button disabled={pin.length !== 4} className={`${primaryBtn} mt-2`}>เข้าใช้งาน</button>
        </form>
      </main>
    );

  const card = "rounded-[26px] bg-cs-surface p-5 shadow-cs-md";
  const chip = "cs-lift min-h-14 rounded-2xl bg-white/15 text-lg font-bold text-white ring-1 ring-white/30 hover:bg-white/25 active:bg-white active:text-cs-primary";
  const row = "flex min-h-14 items-center justify-between gap-4 border-t border-cs-line py-2 first:border-t-0";
  const toggle = (k: keyof Settings, label: string) => (
    <label className={row}><span className="text-base">{label}</span>
      <input type="checkbox" className="h-6 w-6 shrink-0 accent-cs-primary" checked={!!settings?.[k]} onChange={(e) => save({ [k]: e.target.checked })} /></label>
  );
  const hour = (k: keyof Settings, label: string) => (
    <label className={row}><span className="text-base text-cs-dim">{label}</span>
      <select className="min-h-11 rounded-xl border border-cs-line bg-cs-bg px-3 text-base text-cs-text" value={Number(settings?.[k] ?? 0)} onChange={(e) => save({ [k]: Number(e.target.value) })}>
        {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
      </select></label>
  );
  const ICONS: Record<Tab, React.ReactNode> = { today: <LuPencilLine size={22} />, status: <LuChartLine size={22} />, tips: <LuLightbulb size={22} />, settings: <LuBell size={22} /> };

  return (
    <main className={`${shell} pb-32`}>
      <div className="mx-auto max-w-[560px]">
      <header className="px-6 pb-4 pt-8"><p className="text-base text-cs-mute">สวัสดี</p><h1 className="text-[28px] font-bold leading-tight">{summary?.displayName ?? "Next Breath"}</h1></header>
      <section key={tab} className="space-y-4 px-4">
        {tab === "today" && (<>
          <div className="cs-rise rounded-[34px] bg-gradient-to-br from-cs-primary via-cs-primary to-cs-primary-soft p-6 text-white shadow-cs-lg">
            <h2 className="text-[22px] font-bold">วันนี้สูบไปกี่มวน?</h2>
            <p className="mt-1 text-[15px] text-white/90">แตะจำนวนที่ใกล้ที่สุด บันทึกได้ทันที</p>
            <div className="mt-5 grid grid-cols-3 gap-2.5">{[0, 1, 2, 3, 5, 10].map((n) => <button key={n} className={chip} onClick={() => log({ cigarettesSmoked: n }, n ? `บันทึก ${n} มวน` : "ไม่สูบเลย เก่งมาก!")}>{n} <span className="text-sm font-medium">มวน</span></button>)}</div>
          </div>
          <div className={`${card} cs-rise cs-rise-1`}>
            <h2 className="text-lg font-bold">กำลังอยากสูบ?</h2>
            <p className="mt-1 text-[15px] text-cs-mute">บันทึกไว้ แล้วหายใจช้าๆ ความอยากจะผ่านไป</p>
            <button className="cs-lift mt-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-cs-danger/10 text-lg font-bold text-cs-danger hover:bg-cs-danger/15" onClick={() => log({ cravingCount: 1 }, "บันทึกแล้ว ลองหายใจลึกๆ 10 ครั้ง")}><LuWind size={20} aria-hidden />บันทึกความอยาก</button>
            <a className="mt-2 flex min-h-12 items-center justify-center gap-1 text-base font-semibold text-cs-primary underline-offset-4 hover:underline" href={APP_URL}>เปิดแอปเล่นเกมให้ใจนิ่ง <LuArrowUpRight size={18} aria-hidden /></a>
          </div>
        </>)}
        {tab === "status" && (
          summary ? (<>
            {summary.smokeFreeDays !== null && (
              <div className="cs-rise rounded-[34px] bg-gradient-to-br from-cs-primary via-cs-primary to-cs-primary-soft p-6 text-white shadow-cs-lg">
                <p className="text-base text-white/90">นับจากวันเลิก</p>
                <p className="mt-1 text-[64px] font-extrabold leading-none tabular-nums">{summary.smokeFreeDays}<span className="ml-2 text-2xl font-bold">วัน</span></p>
              </div>
            )}
            <div className={`${card} cs-rise cs-rise-1`}>
              <div className={row}><span className="text-cs-dim">วันนี้</span><span className="text-right font-semibold">{summary.loggedToday ? `${summary.todaySmoked} มวน · อยาก ${summary.todayCravings} ครั้ง` : "ยังไม่ได้บันทึก"}</span></div>
              {summary.moneySaved !== null && <div className={row}><span className="text-cs-dim">ประหยัดไปแล้ว</span><span className="text-xl font-bold text-cs-amber tabular-nums">{summary.moneySaved.toLocaleString("th-TH")} บาท</span></div>}
            </div>
          </>) : <p className={card}>กำลังโหลด…</p>
        )}
        {tab === "tips" && tips.map((t, i) => <p key={t} className={`${card} cs-rise flex gap-3 text-base leading-7`} style={{ animationDelay: `${Math.min(i, 7) * 70}ms` }}><LuLightbulb size={20} className="mt-1 shrink-0 text-cs-amber" aria-hidden />{t}</p>)}
        {tab === "settings" && settings && (<>
          <div className={`${card} cs-rise py-2`}>{toggle("enabled", "เปิดการแจ้งเตือนทั้งหมด")}</div>
          <div className={`${card} cs-rise cs-rise-1 py-2`}>
            {toggle("remindNoLog", "เตือนเมื่อไม่ได้บันทึกหลายวัน")}
            <label className={row}><span className="text-base text-cs-dim">หลังจากไม่บันทึก (วัน)</span>
              <input type="number" min={1} max={30} className="min-h-11 w-20 rounded-xl border border-cs-line bg-cs-bg px-3 text-center text-base text-cs-text" defaultValue={settings.noLogDays} onBlur={(e) => { const v = Math.min(30, Math.max(1, Number(e.target.value) || 2)); void save({ noLogDays: v }); }} /></label>
            {hour("remindHour", "เวลาที่เตือน")}
            {toggle("remindCraving", "เคล็ดลับช่วงอยากสูบ")}{hour("cravingHour", "เวลา")}
            {toggle("remindQuote", "ข้อความให้กำลังใจรายวัน")}{hour("quoteHour", "เวลา")}
            {toggle("remindMilestone", "แจ้งเมื่อครบหลักไมล์ (7, 30 วัน…)")}
          </div>
          <div className={`${card} cs-rise cs-rise-2 py-2`}><h2 className="pt-3 pb-1 text-lg font-bold">ช่วงเวลาห้ามรบกวน</h2>{hour("quietStartHour", "เริ่ม")}{hour("quietEndHour", "สิ้นสุด")}</div>
        </>)}
      </section>
      </div>
      <nav className="cs-glass fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] mx-auto grid max-w-[528px] grid-cols-4 rounded-full p-1.5 shadow-cs-md" aria-label="เมนู">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[13px] font-semibold transition-colors ${tab === k ? "bg-cs-primary text-white" : "text-cs-mute hover:text-cs-text"}`}>{ICONS[k]}{l}</button>)}
      </nav>
      {toast && <div role="status" className="fixed inset-x-0 bottom-28 mx-auto w-fit max-w-[90vw] rounded-full bg-cs-text px-5 py-3 text-[15px] font-medium text-white shadow-cs-lg cs-rise">{toast}</div>}
    </main>
  );
}
