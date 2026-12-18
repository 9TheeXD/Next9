"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: "admin", password }),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        // Must be an admin to access dashboard
        if (json.data.user.role !== "ADMIN") {
          setError("ปฏิเสธการเข้าถึง ต้องใช้สิทธิ์ผู้ดูแลระบบ");
          setLoading(false);
          return;
        }

        // Store token
        sessionStorage.setItem("__admin_token", json.data.token);
        
        // Redirect back to intended page or dashboard
        const searchParams = new URLSearchParams(window.location.search);
        const to = searchParams.get("to");
        router.push(to || "/dashboard");
      } else {
        setError(json.error || "ข้อมูลรับรองไม่ถูกต้อง");
      }
    } catch (err) {
      setError("เกิดข้อผิดพลาดระหว่างการเข้าสู่ระบบ โปรดลองอีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cs-page relative flex min-h-screen items-center justify-center overflow-hidden px-4 font-prompt">
      <div className="cs-sky" aria-hidden><i /><i /><i /></div>
      {/* the breath: rings behind the card */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2">
        <div className="cs-ring inset-[0%]" />
        <div className="cs-ring inset-[14%]" />
        <div className="cs-ring inset-[28%]" />
      </div>
      <div className="cs-glass cs-rise relative w-full max-w-md rounded-[34px] p-8 shadow-cs-lg sm:p-12">
        <div className="h-14 w-14 overflow-hidden rounded-2xl shadow-cs-sm">
          <Image src="/logo.png" alt="Next Breath" width={56} height={56} className="object-cover" />
        </div>
        <h1 className="mt-8 text-3xl font-extrabold leading-tight sm:text-4xl">
          พอร์ทัลผู้ดูแลระบบ
        </h1>
        <p className="mt-3 font-sarabun text-lg text-cs-dim">
          ลงชื่อเข้าใช้เพื่อเข้าถึงการวิเคราะห์ผลกระทบ
        </p>

        <form className="mt-10 space-y-6" onSubmit={handleLogin}>
          {error && (
            <div role="alert" className="rounded-2xl bg-cs-danger/10 p-4 font-sarabun text-[15px] text-cs-danger">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="pw" className="block text-[15px] font-medium text-cs-dim">
              รหัสผ่านผู้ดูแลระบบ
            </label>
            <input
              id="pw"
              type="password"
              required
              autoComplete="current-password"
              className="mt-2 block min-h-12 w-full rounded-2xl border border-cs-line bg-cs-surface px-4 py-3 text-cs-text placeholder:text-cs-mute/60 shadow-cs-sm outline-none transition-[border-color,box-shadow] focus:border-cs-primary focus:shadow-[0_0_0_4px_rgba(23,103,210,0.15)]"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="cs-lift flex min-h-14 w-full items-center justify-center rounded-full bg-cs-primary px-4 py-3 text-lg font-bold text-white shadow-cs-blue hover:bg-cs-primary-deep disabled:opacity-50"
          >
            {loading ? "กำลังลงชื่อเข้าใช้..." : "ลงชื่อเข้าใช้"}
          </button>
        </form>
        <a href="/" className="mt-6 inline-flex min-h-11 items-center text-[15px] text-cs-mute underline underline-offset-4 hover:text-cs-text">กลับหน้าแรก</a>
      </div>
    </div>
  );
}
