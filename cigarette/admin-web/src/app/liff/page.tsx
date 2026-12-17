"use client";

// The LINE web page (LIFF): opened from the rich menu inside LINE. Signs in with the LINE account,
// asks for the 4-digit PIN when one is set, then offers quick logging, status, tips and settings.

import { useCallback, useEffect, useState } from "react";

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

  const shell = "min-h-screen bg-nb-bg text-nb-text font-prompt";
  if (phase === "loading") return <main className={`${shell} grid place-items-center`}><div className="relative h-24 w-24" aria-hidden><span className="nb-ring absolute inset-0" /><span className="nb-ring absolute inset-3" /><span className="nb-ring absolute inset-6" /></div><p className="sr-only" role="status">กำลังเปิด…</p></main>;
  if (phase === "error") return <main className={`${shell} grid place-items-center p-8 text-center`}>{msg}</main>;
  if (phase === "unlinked")
    return (
      <main className={`${shell} p-8 pt-20 text-center`}>
        <h1 className="text-xl font-semibold mb-3">ยังไม่ได้เชื่อมกับแอป</h1>
        <p className="opacity-80 leading-7">เปิดแอป Next Breath › โปรไฟล์ › เชื่อมต่อ LINE<br />ดูรหัส 4 หลักประจำบัญชีของคุณ แล้วพิมพ์ส่งมาในแชท LINE OA</p>
        <a className="inline-flex min-h-12 items-center mt-6 rounded-full bg-nb-primary px-7 font-semibold text-nb-on-primary" href={APP_URL}>เปิดแอป</a>
      </main>
    );
  if (phase === "pin")
    return (
      <main className={`${shell} grid place-items-center p-8`}>
        <form className="w-full max-w-xs text-center" onSubmit={(e) => { e.preventDefault(); void signIn(pin); }}>
          <h1 className="text-xl font-semibold mb-4">ใส่รหัส 4 หลัก</h1>
          <input aria-label="รหัส 4 หลัก" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            className="w-full rounded-2xl border border-white/10 bg-nb-surface py-4 text-center text-3xl outline-none focus-visible:ring-2 focus-visible:ring-nb-primary" />
          <p className="mt-3 min-h-6 text-sm text-nb-danger" role="alert">{msg}</p>
          <button disabled={pin.length !== 4} className="mt-2 min-h-12 w-full rounded-full bg-nb-primary font-semibold text-nb-on-primary disabled:opacity-40">เข้าใช้งาน</button>
        </form>
      </main>
    );

  const card = "rounded-3xl bg-nb-surface border border-white/10 p-5 mb-3";
  const btn = "min-h-12 rounded-2xl bg-nb-surface-hi font-semibold active:bg-nb-primary active:text-nb-on-primary focus-visible:ring-2 focus-visible:ring-nb-primary outline-none";
  const toggle = (k: keyof Settings, label: string) => (
    <label className="flex items-center justify-between py-2"><span>{label}</span>
      <input type="checkbox" className="h-6 w-6 accent-nb-primary" checked={!!settings?.[k]} onChange={(e) => save({ [k]: e.target.checked })} /></label>
  );
  const hour = (k: keyof Settings, label: string) => (
    <label className="flex items-center justify-between py-2"><span>{label}</span>
      <select className="rounded-lg bg-nb-surface px-3 py-2" value={Number(settings?.[k] ?? 0)} onChange={(e) => save({ [k]: Number(e.target.value) })}>
        {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
      </select></label>
  );

  return (
    <main className={`${shell} pb-24`}>
      <header className="p-5 pb-2"><p className="text-sm text-nb-dim">สวัสดี</p><h1 className="text-2xl font-semibold">{summary?.displayName ?? "Next Breath"}</h1></header>
      <section className="px-5">
        {tab === "today" && (<>
          <div className={card}>
            <h2 className="font-semibold mb-3">วันนี้สูบไปกี่มวน?</h2>
            <div className="grid grid-cols-3 gap-2">{[0, 1, 2, 3, 5, 10].map((n) => <button key={n} className={btn} onClick={() => log({ cigarettesSmoked: n }, n ? `บันทึก ${n} มวน` : "ไม่สูบเลย เก่งมาก!")}>{n} มวน</button>)}</div>
          </div>
          <div className={card}>
            <h2 className="font-semibold mb-3">กำลังอยากสูบ?</h2>
            <button className={`${btn} w-full`} onClick={() => log({ cravingCount: 1 }, "บันทึกแล้ว ลองหายใจลึกๆ 10 ครั้ง")}>บันทึกความอยาก</button>
            <a className="block mt-2 text-center underline text-nb-primary" href={APP_URL}>เปิดแอปเล่นเกมให้ใจนิ่ง</a>
          </div>
        </>)}
        {tab === "status" && (
          <div className={card}>
            {summary ? (<ul className="leading-8">
              <li>วันนี้: {summary.loggedToday ? `${summary.todaySmoked} มวน · อยาก ${summary.todayCravings} ครั้ง` : "ยังไม่ได้บันทึก"}</li>
              {summary.smokeFreeDays !== null && <li>นับจากวันเลิก: {summary.smokeFreeDays} วัน</li>}
              {summary.moneySaved !== null && <li>ประหยัดไปแล้ว: {summary.moneySaved.toLocaleString("th-TH")} บาท</li>}
            </ul>) : "กำลังโหลด…"}
          </div>
        )}
        {tab === "tips" && tips.map((t) => <p key={t} className={`${card} leading-7`}>{t}</p>)}
        {tab === "settings" && settings && (<>
          <div className={card}>{toggle("enabled", "เปิดการแจ้งเตือนทั้งหมด")}</div>
          <div className={card}>
            {toggle("remindNoLog", "เตือนเมื่อไม่ได้บันทึกหลายวัน")}
            <label className="flex items-center justify-between py-2"><span>หลังจากไม่บันทึก (วัน)</span>
              <input type="number" min={1} max={30} className="w-20 rounded-lg bg-nb-surface px-3 py-2" defaultValue={settings.noLogDays} onBlur={(e) => { const v = Math.min(30, Math.max(1, Number(e.target.value) || 2)); void save({ noLogDays: v }); }} /></label>
            {hour("remindHour", "เวลาที่เตือน")}
            {toggle("remindCraving", "เคล็ดลับช่วงอยากสูบ")}{hour("cravingHour", "เวลา")}
            {toggle("remindQuote", "ข้อความให้กำลังใจรายวัน")}{hour("quoteHour", "เวลา")}
            {toggle("remindMilestone", "แจ้งเมื่อครบหลักไมล์ (7, 30 วัน…)")}
          </div>
          <div className={card}><h2 className="font-semibold">ช่วงเวลาห้ามรบกวน</h2>{hour("quietStartHour", "เริ่ม")}{hour("quietEndHour", "สิ้นสุด")}</div>
        </>)}
      </section>
      <nav className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t border-white/10 bg-nb-bg/95 backdrop-blur" aria-label="เมนู">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} aria-current={tab === k} className={`min-h-14 text-sm font-semibold ${tab === k ? "text-nb-primary" : "text-nb-mute"}`}>{l}</button>)}
      </nav>
      {toast && <div role="status" className="fixed inset-x-0 bottom-20 mx-auto w-fit rounded-full bg-nb-surface-hi border border-white/10 px-5 py-2 text-sm">{toast}</div>}
    </main>
  );
}
