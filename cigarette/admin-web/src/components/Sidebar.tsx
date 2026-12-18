"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { 
  LuLayoutDashboard, 
  LuUsers, 
  LuSettings, 
  LuLogOut, 
  LuUser, 
  LuClipboardList
} from "react-icons/lu";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  { label: "ภาพรวม", href: "/dashboard", icon: <LuLayoutDashboard /> },
  { label: "จัดการผู้ใช้", href: "/dashboard/users", icon: <LuUsers /> },
  { label: "แบบสอบถาม", href: "/dashboard/surveys", icon: <LuClipboardList /> },
  { label: "การตั้งค่า", href: "/dashboard/settings", icon: <LuSettings /> },
];

export interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("__admin_token");
      window.location.href = "/login";
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-cs-text/30 md:hidden"
          onClick={onClose}
        />
      )}

      {/* Floating glass rail: the only glass surface in the admin */}
      <aside
        className={`cs-glass max-md:!bg-cs-surface fixed bottom-3 left-3 top-3 z-50 flex w-64 flex-col rounded-[28px] shadow-cs-md transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-[110%]"
        }`}
      >
        <div className="flex h-20 items-center gap-3 px-5">
          <Image src="/logo.png" alt="" width={40} height={40} className="rounded-xl object-cover shadow-cs-sm" />
          <div>
            <p className="text-base font-bold leading-tight text-cs-text">Next Breath</p>
            <p className="text-[13px] text-cs-mute">แดชบอร์ดผู้ดูแลระบบ</p>
          </div>
        </div>

        <nav className="mt-2 flex-1 space-y-1 px-3" aria-label="เมนูหลัก">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={`sidebar-link ${isActive ? "active" : ""}`}
              >
                <span className="flex items-center justify-center text-lg">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="m-3 border-t border-cs-line pt-4">
          <div className="mb-3 flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cs-primary text-white">
              <LuUser size={16} />
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="truncate text-sm font-medium text-cs-text">Student Council</p>
              <p className="truncate text-[13px] text-cs-mute">ผู้ดูแลระบบ</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-cs-danger transition-colors hover:bg-cs-danger/10"
          >
            <LuLogOut size={16} /> <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>
    </>
  );
}
