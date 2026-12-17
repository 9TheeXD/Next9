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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-nb-bg px-4">
      {/* the breath: rings behind the card */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2">
        <div className="nb-ring absolute inset-[0%]" />
        <div className="nb-ring absolute inset-[12%]" />
        <div className="nb-ring absolute inset-[24%]" />
        <div className="nb-ring absolute inset-[36%]" />
      </div>
      <div className="relative w-full max-w-md rounded-[28px] border border-white/10 bg-nb-surface p-8 sm:p-12">
        <div className="h-14 w-14 overflow-hidden rounded-2xl">
          <Image src="/logo.png" alt="Next Breath" width={56} height={56} className="object-cover" />
        </div>
        <h2 className="mt-8 text-4xl font-extrabold leading-tight text-nb-text">
          พอร์ทัลผู้ดูแลระบบ
        </h2>
        <p className="mt-3 text-base text-nb-dim">
          ลงชื่อเข้าใช้เพื่อเข้าถึงการวิเคราะห์ผลกระทบ
        </p>

        <form className="mt-10 space-y-6" onSubmit={handleLogin}>
          {error && (
            <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="pw" className="block text-sm font-medium text-nb-dim">
              รหัสผ่านผู้ดูแลระบบ
            </label>
            <input
              id="pw"
              type="password"
              required
              autoComplete="current-password"
              className="mt-2 block min-h-12 w-full rounded-2xl border border-white/15 bg-nb-bg px-4 py-3 text-nb-text placeholder-white/25 outline-none transition-colors focus:border-nb-primary"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="flex min-h-12 w-full items-center justify-center rounded-full bg-nb-primary px-4 py-3 text-base font-bold text-nb-on-primary transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? "กำลังลงชื่อเข้าใช้..." : "ลงชื่อเข้าใช้"}
          </button>
        </form>
      </div>
    </div>
  );
}
