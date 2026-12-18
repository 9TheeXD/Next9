"use client";

import React, { useState, useEffect } from "react";
import { LuX, LuCheck } from "react-icons/lu";

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  initialData: {
    displayName: string;
    phoneNumber: string;
    xp: number;
  };
  onSuccess: () => void;
}

export default function EditUserModal({ isOpen, onClose, userId, initialData, onSuccess }: EditUserModalProps) {
  const [formData, setFormData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormData(initialData);
      setError(null);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = sessionStorage.getItem("__admin_token");
      if (!token) throw new Error("Authentication required");

      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          displayName: formData.displayName,
          phoneNumber: formData.phoneNumber,
          xp: Number(formData.xp),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "อัปเดตข้อมูลล้มเหลว");
      }

      onSuccess();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-cs-text">แก้ไขข้อมูลผู้ใช้</h3>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-cs-dim mb-1">
              ชื่อผู้ใช้
            </label>
            <input
              type="text"
              required
              value={formData.displayName}
              onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
              className="w-full rounded-xl bg-cs-surface border border-cs-line px-4 py-2.5 text-cs-text placeholder-cs-mute focus:border-cs-primary focus:outline-none focus:ring-1 focus:ring-cs-primary transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-cs-dim mb-1">
              เบอร์โทรศัพท์
            </label>
            <input
              type="tel"
              required
              value={formData.phoneNumber}
              onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
              className="w-full rounded-xl bg-cs-surface border border-cs-line px-4 py-2.5 text-cs-text placeholder-cs-mute focus:border-cs-primary focus:outline-none focus:ring-1 focus:ring-cs-primary transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-cs-dim mb-1">
              XP ปัจจุบัน
            </label>
            <input
              type="number"
              min="0"
              required
              value={formData.xp}
              onChange={(e) => setFormData({ ...formData, xp: Number(e.target.value) })}
              className="w-full rounded-xl bg-cs-surface border border-cs-line px-4 py-2.5 text-cs-text placeholder-cs-mute focus:border-cs-primary focus:outline-none focus:ring-1 focus:ring-cs-primary transition-colors"
            />
          </div>

          <div className="pt-4 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 rounded-xl bg-cs-bg2 py-2.5 text-sm font-semibold text-cs-dim hover:bg-cs-bg2 transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-cs-primary py-2.5 text-sm font-semibold text-white hover:bg-cs-primary-deep transition-colors disabled:opacity-50"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-cs-line border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <LuCheck size={18} />
                  บันทึก
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
