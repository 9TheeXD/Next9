"use client";

import React, { useState, useRef } from "react";
import { LuPlay, LuPause, LuTrash2, LuRotateCcw, LuPencil, LuCheck, LuX } from "react-icons/lu";
import { useAlert } from "@/components/ui/AlertProvider";

interface Sound {
  id: string;
  name: string;
  description: string | null;
  url: string;
  defaultUrl: string | null;
  isSystem: boolean;
  duration: number;
  category: string;
  createdAt: string;
}

interface Props {
  sound: Sound;
  onDelete: (id: string, isReset: boolean) => void;
  onUpdate?: () => void;
}

export default function SoundTrackCard({ sound, onDelete, onUpdate }: Props) {
  const { showAlert, showConfirm } = useAlert();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(sound.name);
  const [editDesc, setEditDesc] = useState(sound.description || "");
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveEdit = async () => {
    if (!editName.trim()) {
      showAlert({ message: "กรุณาระบุชื่อเสียง", type: "warning" });
      return;
    }
    setIsSaving(true);
    try {
      const token = sessionStorage.getItem("__admin_token");
      const formData = new FormData();
      formData.append("name", editName);
      formData.append("description", editDesc);

      const res = await fetch(`/api/admin/sounds/${sound.id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setIsEditing(false);
        if (onUpdate) onUpdate();
      } else {
        showAlert({ message: json.error || "แก้ไขข้อมูลล้มเหลว", type: "error" });
      }
    } catch (err) {
      showAlert({ message: "เกิดข้อผิดพลาดในการบันทึก", type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const togglePlay = async () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        setIsLoading(true);
        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch (err) {
          console.error("Failed to play audio:", err);
        } finally {
          setIsLoading(false);
        }
      }
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const isCustomizedSystem = sound.isSystem && sound.url !== sound.defaultUrl && sound.defaultUrl;

  let displayUrl = sound.url;
  if (sound.isSystem && displayUrl.includes('nextbreath-sounds.s3')) {
    const filename = displayUrl.split('/').pop();
    displayUrl = `/api/sounds/${filename}`;
  }

  return (
    <div className="rounded-2xl bg-cs-bg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <audio 
        ref={audioRef} 
        src={displayUrl} 
        onEnded={() => setIsPlaying(false)}
        onWaiting={() => setIsLoading(true)}
        onPlaying={() => setIsLoading(false)}
        onCanPlay={() => setIsLoading(false)}
        preload="metadata"
      />
      
      <div className="flex items-center gap-4 flex-1">
        <button
          onClick={togglePlay}
          disabled={isLoading}
          className="w-12 h-12 shrink-0 rounded-full bg-cs-primary/20 text-cs-primary flex items-center justify-center hover:bg-cs-primary/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-cs-primary border-t-transparent rounded-full animate-spin" />
          ) : isPlaying ? (
            <LuPause size={20} className="fill-current" />
          ) : (
            <LuPlay size={20} className="fill-current ml-1" />
          )}
        </button>
        
        <div className="flex-1 mr-4">
          {isEditing ? (
            <div className="space-y-2 mt-1 w-full max-w-sm">
              <input 
                type="text" 
                value={editName} 
                onChange={e => setEditName(e.target.value)} 
                className="w-full bg-cs-surface border border-cs-line rounded px-2 py-1.5 text-sm text-cs-text focus:outline-none focus:border-cs-primary" 
                placeholder="ชื่อเสียง"
              />
              <input 
                type="text" 
                value={editDesc} 
                onChange={e => setEditDesc(e.target.value)} 
                className="w-full bg-cs-surface border border-cs-line rounded px-2 py-1.5 text-sm text-cs-text focus:outline-none focus:border-cs-primary" 
                placeholder="รายละเอียด"
              />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <h4 className="font-semibold text-cs-text">{sound.name}</h4>
                {sound.isSystem && (
                  <span className="text-xs bg-cs-bg2 text-cs-dim px-2 py-0.5 rounded-full">
                    System
                  </span>
                )}
                {isCustomizedSystem && (
                  <span className="text-xs bg-cs-primary/20 text-cs-primary px-2 py-0.5 rounded-full">
                    Customized
                  </span>
                )}
              </div>
              {sound.description && (
                <p className="text-sm text-cs-dim mt-1">{sound.description}</p>
              )}
            </>
          )}
          <p className="text-xs text-cs-mute mt-1">
            ความยาว {formatTime(sound.duration)} • อัปโหลดเมื่อ {new Date(sound.createdAt).toLocaleDateString("th-TH")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-cs-line pt-4 sm:border-0 sm:pt-0 shrink-0 flex-wrap sm:flex-nowrap justify-end">
        {isEditing ? (
          <>
            <button
              onClick={handleSaveEdit}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-cs-aqua hover:text-cs-aqua hover:bg-cs-aqua/10 rounded-lg transition-colors disabled:opacity-50"
              title="บันทึก"
            >
              <LuCheck size={16} /> บันทึก
            </button>
            <button
              onClick={() => {
                setEditName(sound.name);
                setEditDesc(sound.description || "");
                setIsEditing(false);
              }}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-cs-mute hover:text-cs-text hover:bg-cs-bg2 rounded-lg transition-colors disabled:opacity-50"
              title="ยกเลิก"
            >
              <LuX size={16} /> ยกเลิก
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-cs-primary hover:text-cs-primary-deep hover:bg-cs-primary/10 rounded-lg transition-colors"
              title="แก้ไขรายละเอียด"
            >
              <LuPencil size={16} /> แก้ไข
            </button>
            {sound.isSystem ? (
              isCustomizedSystem ? (
                <button
                  onClick={async () => {
                    const confirmed = await showConfirm({
                      title: "ยืนยันการคืนค่า",
                      message: `ต้องการคืนค่าเสียง "${sound.name}" เป็นเสียงระบบเริ่มต้นใช่หรือไม่?`,
                      confirmText: "คืนค่าเริ่มต้น",
                      isDanger: true
                    });
                    if (confirmed) {
                      onDelete(sound.id, true);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-cs-amber hover:text-cs-amber hover:bg-cs-amber/10 rounded-lg transition-colors"
                  title="คืนค่าเริ่มต้น"
                >
                  <LuRotateCcw size={16} /> รีเซ็ต
                </button>
              ) : null
            ) : (
              <button
                onClick={async () => {
                  const confirmed = await showConfirm({
                    title: "ยืนยันการลบ",
                    message: `ลบเสียง "${sound.name}" ใช่หรือไม่?`,
                    confirmText: "ลบ",
                    isDanger: true
                  });
                  if (confirmed) {
                    onDelete(sound.id, false);
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-cs-danger hover:text-cs-danger hover:bg-cs-danger/10 rounded-lg transition-colors"
                title="ลบเสียง"
              >
                <LuTrash2 size={16} /> ลบ
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
