"use client";

import React, { useState } from "react";
import { LuX, LuDownload, LuFileSpreadsheet, LuFileText, LuFileJson, LuFile } from "react-icons/lu";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  role: string;
}

type ExportFormat = "xlsx" | "csv" | "json" | "pdf";

const formats: { value: ExportFormat; label: string; icon: React.ReactNode; desc: string }[] = [
  { value: "xlsx", label: "Excel (.xlsx)", icon: <LuFileSpreadsheet size={20} />, desc: "ตารางข้อมูลแบบสเปรดชีต" },
  { value: "csv", label: "CSV (.csv)", icon: <LuFileText size={20} />, desc: "ข้อมูลคั่นด้วยจุลภาค" },
  { value: "json", label: "JSON (.json)", icon: <LuFileJson size={20} />, desc: "ข้อมูลแบบ structured" },
  { value: "pdf", label: "PDF (.pdf)", icon: <LuFile size={20} />, desc: "เอกสารพร้อมโลโก้และ header" },
];

export default function ExportModal({ isOpen, onClose, role }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async (format: ExportFormat) => {
    setLoading(true);
    setError(null);

    try {
      const token = sessionStorage.getItem("__admin_token");
      if (!token) {
        window.location.href = `/login?to=${encodeURIComponent(window.location.pathname)}`;
        return;
      }

      const res = await fetch(
        `/api/admin/export?format=${format}&role=${role}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!res.ok) {
        throw new Error("ส่งออกข้อมูลล้มเหลว");
      }

      const contentType = res.headers.get("content-type") || "";
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;

      const dateStr = new Date().toISOString().split("T")[0];
      const roleLabel = role === "FAMILY" ? "family" : "smokers";
      a.download = `nextbreath_${roleLabel}_${dateStr}.${format}`;

      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-cs-text">ส่งออกข้อมูล</h3>
            <p className="text-sm text-cs-mute mt-1">
              {role === "FAMILY" ? "ข้อมูลผู้ติดตาม" : "ข้อมูลผู้สูบบุหรี่"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-cs-bg2 text-cs-mute hover:text-cs-text transition"
          >
            <LuX size={20} />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-cs-danger/30 bg-cs-danger/10 p-3 text-sm text-cs-danger">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {formats.map((fmt) => (
            <button
              key={fmt.value}
              onClick={() => handleExport(fmt.value)}
              disabled={loading}
              className="w-full flex items-center gap-4 p-4 rounded-xl border border-cs-line bg-cs-surface hover:bg-cs-bg hover:border-cs-primary/30 transition disabled:opacity-50"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cs-primary/15 text-cs-primary">
                {fmt.icon}
              </div>
              <div className="text-left flex-1">
                <p className="text-sm font-semibold text-cs-text">{fmt.label}</p>
                <p className="text-xs text-cs-mute">{fmt.desc}</p>
              </div>
              <LuDownload size={18} className="text-cs-mute" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
