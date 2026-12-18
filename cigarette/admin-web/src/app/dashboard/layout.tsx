"use client";

import React, { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import { LuMenu } from "react-icons/lu";
import { useRouter, usePathname } from "next/navigation";
import Image from "next/image";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const token = sessionStorage.getItem("__admin_token");
    if (!token) {
      router.replace(`/login?to=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, router]);

  return (
    <div className="cs-page relative flex min-h-screen">
      {/* Static sky wash: nothing animates under the glass nav, so the blur never recomposites per frame */}
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-[radial-gradient(60rem_40rem_at_100%_-10%,var(--color-cs-aurora-a),transparent_70%),radial-gradient(40rem_30rem_at_-10%_110%,var(--color-cs-aurora-c),transparent_70%)] opacity-70" />

      {/* Mobile top bar (glass, fixed) */}
      <header className="cs-glass fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-4 shadow-cs-sm md:hidden">
        <div className="flex items-center gap-3">
          <Image src="/logo.png" alt="" width={32} height={32} className="rounded-lg object-cover" />
          <p className="text-base font-bold text-cs-text">Next Breath</p>
        </div>
        <button
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="เปิดเมนู"
          className="flex h-11 w-11 items-center justify-center rounded-full text-cs-dim transition-colors hover:bg-cs-bg2 hover:text-cs-text"
        >
          <LuMenu size={24} />
        </button>
      </header>

      <Sidebar
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      <main className="relative w-full flex-1 px-4 pb-10 pt-24 md:ml-72 md:px-10 md:pt-10">
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>
    </div>
  );
}
