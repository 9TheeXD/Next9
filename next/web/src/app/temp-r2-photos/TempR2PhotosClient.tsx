// TEMPORARY FILE — Client UI for read-only R2 photo browser.
// To remove completely later:
//   rm -rf next/web/src/pages/api/temp-r2-photos next/web/src/app/temp-r2-photos

"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";

interface AlbumSummary {
  id: string;
  coverFile: string | null;
  lastModified: string | null;
}

interface MediaItem {
  id: string;
  thumbFile: string | null;
  viewFile: string;
  originalFile: string;
  isVideo: boolean;
  size: number;
  lastModified: string;
}

const API = "/api/temp-r2-photos";

function fileUrl(albumId: string, file: string, download = false): string {
  const qs = `action=file&album=${encodeURIComponent(albumId)}&file=${encodeURIComponent(file)}${download ? "&download=1" : ""}`;
  return `${API}?${qs}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function mergeMedia(prev: MediaItem[], next: MediaItem[]): MediaItem[] {
  const map = new Map<string, MediaItem>();
  for (let i = 0; i < prev.length; i += 1) map.set(prev[i].id, prev[i]);
  for (let i = 0; i < next.length; i += 1) {
    const n = next[i];
    const p = map.get(n.id);
    if (!p) {
      map.set(n.id, n);
    } else {
      map.set(n.id, {
        id: n.id,
        thumbFile: p.thumbFile || n.thumbFile,
        viewFile: n.viewFile.includes("_medium") ? n.viewFile : p.viewFile || n.viewFile,
        originalFile: n.originalFile.includes("_original") ? n.originalFile : p.originalFile || n.originalFile,
        isVideo: p.isVideo || n.isVideo,
        size: Math.max(p.size, n.size),
        lastModified: n.lastModified > p.lastModified ? n.lastModified : p.lastModified,
      });
    }
  }
  const out = Array.from(map.values());
  out.sort((a, b) => (a.lastModified < b.lastModified ? 1 : a.lastModified > b.lastModified ? -1 : 0));
  return out;
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#0f1115",
    color: "#f1f3f5",
    fontFamily: "'Prompt', system-ui, -apple-system, sans-serif",
    padding: "16px",
    boxSizing: "border-box",
  },
  container: {
    maxWidth: "1280px",
    margin: "0 auto",
  },
  banner: {
    background: "rgba(245, 158, 11, 0.14)",
    border: "1px solid rgba(245, 158, 11, 0.45)",
    color: "#fcd34d",
    borderRadius: "10px",
    padding: "10px 14px",
    fontSize: "13px",
    marginBottom: "16px",
    lineHeight: 1.5,
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "16px",
  },
  title: {
    margin: 0,
    fontSize: "20px",
    fontWeight: 600,
    wordBreak: "break-all",
  },
  btnRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },
  btn: {
    background: "#232730",
    color: "#f1f3f5",
    border: "1px solid #353b48",
    borderRadius: "8px",
    padding: "8px 14px",
    fontSize: "14px",
    cursor: "pointer",
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
  },
  btnPrimary: {
    background: "#2563eb",
    color: "#ffffff",
    border: "1px solid #3b82f6",
    borderRadius: "8px",
    padding: "8px 16px",
    fontSize: "14px",
    fontWeight: 500,
    cursor: "pointer",
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
  },
  input: {
    background: "#181b21",
    color: "#f1f3f5",
    border: "1px solid #353b48",
    borderRadius: "8px",
    padding: "9px 12px",
    fontSize: "14px",
    outline: "none",
    minWidth: "220px",
  },
  albumGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))",
    gap: "12px",
  },
  albumCard: {
    background: "#181b21",
    border: "1px solid #262b34",
    borderRadius: "10px",
    overflow: "hidden",
    cursor: "pointer",
    textAlign: "left",
    padding: 0,
    color: "inherit",
    display: "flex",
    flexDirection: "column",
  },
  albumThumbWrap: {
    width: "100%",
    aspectRatio: "4 / 3",
    background: "#111318",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  albumThumb: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },
  albumMeta: {
    padding: "8px 10px",
  },
  albumId: {
    fontSize: "12px",
    fontWeight: 500,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    color: "#e5e7eb",
  },
  albumDate: {
    fontSize: "11px",
    color: "#9ca3af",
    marginTop: "2px",
  },
  photoGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
    gap: "8px",
  },
  photoTile: {
    position: "relative",
    aspectRatio: "1 / 1",
    background: "#181b21",
    borderRadius: "6px",
    overflow: "hidden",
    cursor: "pointer",
    border: "1px solid #262b34",
    padding: 0,
  },
  badge: {
    position: "absolute",
    top: "6px",
    right: "6px",
    background: "rgba(0,0,0,0.75)",
    color: "#fff",
    fontSize: "10px",
    fontWeight: 600,
    padding: "2px 6px",
    borderRadius: "4px",
  },
  loginBox: {
    maxWidth: "360px",
    margin: "80px auto",
    background: "#181b21",
    border: "1px solid #262b34",
    borderRadius: "12px",
    padding: "24px",
  },
  error: {
    background: "rgba(239, 68, 68, 0.14)",
    border: "1px solid rgba(239, 68, 68, 0.45)",
    color: "#fca5a5",
    borderRadius: "8px",
    padding: "8px 12px",
    fontSize: "13px",
    marginBottom: "12px",
  },
  modal: {
    position: "fixed",
    inset: 0,
    background: "rgba(0, 0, 0, 0.92)",
    zIndex: 9999,
    display: "flex",
    flexDirection: "column",
    padding: "12px",
  },
  modalTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    marginBottom: "8px",
    flexWrap: "wrap",
  },
  modalBody: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 0,
    position: "relative",
  },
  modalMedia: {
    maxWidth: "100%",
    maxHeight: "100%",
    objectFit: "contain",
    borderRadius: "4px",
  },
  navBtn: {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    background: "rgba(24, 27, 33, 0.85)",
    color: "#fff",
    border: "1px solid #3f4654",
    borderRadius: "999px",
    width: "42px",
    height: "42px",
    fontSize: "20px",
    cursor: "pointer",
  },
};

export function TempR2PhotosClient() {
  const [auth, setAuth] = useState<"checking" | "out" | "in">("checking");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [albumsCursor, setAlbumsCursor] = useState<string | null>(null);
  const [loadingAlbums, setLoadingAlbums] = useState(false);
  const [search, setSearch] = useState("");

  const [activeAlbum, setActiveAlbum] = useState<string | null>(null);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [itemsCursor, setItemsCursor] = useState<string | null>(null);
  const [loadingItems, setLoadingItems] = useState(false);

  const [viewIndex, setViewIndex] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadAlbums = useCallback(async (cursor?: string | null) => {
    setLoadingAlbums(true);
    setError("");
    try {
      const qs = `action=albums${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
      const res = await fetch(`${API}?${qs}`, { credentials: "include", cache: "no-store" });
      if (res.status === 401) {
        setAuth("out");
        return;
      }
      const data = (await res.json()) as {
        success?: boolean;
        albums?: AlbumSummary[];
        nextCursor?: string | null;
        message?: string;
      };
      if (!res.ok || !data.success) {
        setError(data.message || "โหลดรายการอัลบั้มไม่สำเร็จ");
        return;
      }
      const list = data.albums || [];
      setAlbums((prev) => (cursor ? [...prev, ...list] : list));
      setAlbumsCursor(data.nextCursor || null);
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
    } finally {
      setLoadingAlbums(false);
    }
  }, []);

  const loadAlbum = useCallback(async (albumId: string, cursor?: string | null) => {
    setLoadingItems(true);
    setError("");
    try {
      const qs = `action=album&album=${encodeURIComponent(albumId)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
      const res = await fetch(`${API}?${qs}`, { credentials: "include", cache: "no-store" });
      if (res.status === 401) {
        setAuth("out");
        return;
      }
      const data = (await res.json()) as {
        success?: boolean;
        items?: MediaItem[];
        nextCursor?: string | null;
        message?: string;
      };
      if (!res.ok || !data.success) {
        setError(data.message || "โหลดรูปในอัลบั้มไม่สำเร็จ");
        return;
      }
      const list = data.items || [];
      setItems((prev) => (cursor ? mergeMedia(prev, list) : list));
      setItemsCursor(data.nextCursor || null);
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
    } finally {
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API}?action=me`, { credentials: "include", cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          setAuth("in");
          void loadAlbums(null);
        } else {
          setAuth("out");
        }
      } catch {
        if (active) setAuth("out");
      }
    })();
    return () => {
      active = false;
    };
  }, [loadAlbums]);

  useEffect(() => {
    if (viewIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewIndex(null);
      else if (e.key === "ArrowLeft") setViewIndex((i) => (i !== null && i > 0 ? i - 1 : i));
      else if (e.key === "ArrowRight") setViewIndex((i) => (i !== null && i < items.length - 1 ? i + 1 : i));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewIndex, items.length]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthError("");
    try {
      const res = await fetch(API, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", password }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !data.success) {
        setAuthError(data.message || "รหัสผ่านไม่ถูกต้อง");
        return;
      }
      setPassword("");
      setAuth("in");
      void loadAlbums(null);
    } catch {
      setAuthError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(API, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
    } finally {
      setAlbums([]);
      setItems([]);
      setActiveAlbum(null);
      setViewIndex(null);
      window.location.href = "/temp-r2-photos/";
    }
  };

  const openAlbum = (albumId: string) => {
    setActiveAlbum(albumId);
    setItems([]);
    setItemsCursor(null);
    setViewIndex(null);
    void loadAlbum(albumId, null);
  };

  const filteredAlbums = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return albums;
    return albums.filter((a) => a.id.toLowerCase().includes(q));
  }, [albums, search]);

  const activeItem = viewIndex !== null ? items[viewIndex] || null : null;

  if (auth === "checking") {
    return (
      <div style={styles.page}>
        <div style={{ textAlign: "center", paddingTop: "100px", color: "#9ca3af" }}>กำลังตรวจสอบสิทธิ์...</div>
      </div>
    );
  }

  if (auth === "out") {
    return (
      <div style={styles.page}>
        <form style={styles.loginBox} onSubmit={handleLogin}>
          <h1 style={{ margin: "0 0 8px", fontSize: "19px" }}>คลังภาพชั่วคราว (R2)</h1>
          <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#9ca3af", lineHeight: 1.5 }}>
            ดึงรูปจาก Cloudflare R2 โดยตรง (อ่าน/ดาวน์โหลดเท่านั้น) ระหว่างรอ merge ฐานข้อมูลเดิม กรอกรหัสผ่านคลังภาพหรือผู้ดูแล
          </p>
          {authError && <div style={styles.error}>{authError}</div>}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="รหัสผ่าน"
            autoComplete="current-password"
            style={{ ...styles.input, width: "100%", boxSizing: "border-box", marginBottom: "12px" }}
            required
          />
          <button
            type="submit"
            disabled={submitting}
            style={{ ...styles.btnPrimary, width: "100%", justifyContent: "center" }}
          >
            {submitting ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.banner}>
          <strong>โหมดชั่วคราว (อ่านจาก R2 โดยตรง):</strong> แสดงชื่อโฟลเดอร์เป็น ID แทนชื่ออัลบั้มภาษาไทย
          (ไม่สามารถแก้ไข/อัปโหลด/ลบได้ และไม่กระทบฐานข้อมูลเดิม)
        </div>

        <div style={styles.header}>
          <div style={styles.btnRow}>
            {activeAlbum && (
              <button
                type="button"
                style={styles.btn}
                onClick={() => {
                  setActiveAlbum(null);
                  setItems([]);
                  setViewIndex(null);
                }}
              >
                ← กลับหน้ารวม
              </button>
            )}
            <h1 style={styles.title}>
              {activeAlbum ? `อัลบั้ม: ${activeAlbum} (${items.length})` : `อัลบั้มทั้งหมด (${albums.length}${albumsCursor ? "+" : ""})`}
            </h1>
          </div>

          <div style={styles.btnRow}>
            {!activeAlbum && (
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหา ID อัลบั้มที่โหลดแล้ว..."
                style={styles.input}
              />
            )}
            <button type="button" style={styles.btn} onClick={handleLogout}>
              ออกจากระบบ
            </button>
          </div>
        </div>

        {error && <div style={styles.error}>{error}</div>}

        {!activeAlbum ? (
          <>
            <div style={styles.albumGrid}>
              {filteredAlbums.map((a) => (
                <button key={a.id} type="button" style={styles.albumCard} onClick={() => openAlbum(a.id)}>
                  <div style={styles.albumThumbWrap}>
                    {a.coverFile ? (
                      <img src={fileUrl(a.id, a.coverFile)} alt={a.id} loading="lazy" style={styles.albumThumb} />
                    ) : (
                      <span style={{ color: "#6b7280", fontSize: "12px" }}>ไม่มีรูปปก</span>
                    )}
                  </div>
                  <div style={styles.albumMeta}>
                    <div style={styles.albumId} title={a.id}>
                      {a.id}
                    </div>
                    <div style={styles.albumDate}>{formatDate(a.lastModified) || "—"}</div>
                  </div>
                </button>
              ))}
            </div>
            {loadingAlbums && <div style={{ textAlign: "center", padding: "20px", color: "#9ca3af" }}>กำลังโหลดอัลบั้ม...</div>}
            {!loadingAlbums && albumsCursor && (
              <div style={{ textAlign: "center", padding: "20px" }}>
                <button type="button" style={styles.btnPrimary} onClick={() => void loadAlbums(albumsCursor)}>
                  โหลดอัลบั้มเพิ่ม
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div style={styles.photoGrid}>
              {items.map((item, idx) => (
                <button key={item.id} type="button" style={styles.photoTile} onClick={() => setViewIndex(idx)}>
                  {item.thumbFile ? (
                    <img
                      src={fileUrl(activeAlbum, item.thumbFile)}
                      alt={item.originalFile}
                      loading="lazy"
                      style={styles.albumThumb}
                    />
                  ) : (
                    <div style={{ ...styles.albumThumbWrap, height: "100%", color: "#9ca3af", fontSize: "12px" }}>
                      {item.isVideo ? "VIDEO" : "FILE"}
                    </div>
                  )}
                  {item.isVideo && <span style={styles.badge}>VIDEO</span>}
                </button>
              ))}
            </div>
            {loadingItems && <div style={{ textAlign: "center", padding: "20px", color: "#9ca3af" }}>กำลังโหลดรูปภาพ...</div>}
            {!loadingItems && items.length === 0 && (
              <div style={{ textAlign: "center", padding: "40px", color: "#9ca3af" }}>ไม่พบไฟล์ในอัลบั้มนี้</div>
            )}
            {!loadingItems && itemsCursor && (
              <div style={{ textAlign: "center", padding: "20px" }}>
                <button type="button" style={styles.btnPrimary} onClick={() => void loadAlbum(activeAlbum, itemsCursor)}>
                  โหลดรูปเพิ่ม
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {activeAlbum && activeItem && viewIndex !== null && (
        <div style={styles.modal} role="dialog" aria-modal="true">
          <div style={styles.modalTop}>
            <div style={{ fontSize: "13px", color: "#d1d5db", wordBreak: "break-all" }}>
              {viewIndex + 1} / {items.length} · {activeItem.originalFile}
              {activeItem.size > 0 ? ` (${formatBytes(activeItem.size)})` : ""}
            </div>
            <div style={styles.btnRow}>
              <a
                href={fileUrl(activeAlbum, activeItem.originalFile, true)}
                style={styles.btnPrimary}
                rel="noopener noreferrer"
              >
                ดาวน์โหลดต้นฉบับ
              </a>
              <button type="button" style={styles.btn} onClick={() => setViewIndex(null)}>
                ปิด (Esc)
              </button>
            </div>
          </div>
          <div style={styles.modalBody}>
            {viewIndex > 0 && (
              <button
                type="button"
                aria-label="ก่อนหน้า"
                style={{ ...styles.navBtn, left: "8px" }}
                onClick={() => setViewIndex(viewIndex - 1)}
              >
                ‹
              </button>
            )}
            {activeItem.isVideo ? (
              <video src={fileUrl(activeAlbum, activeItem.viewFile)} controls autoPlay style={styles.modalMedia} />
            ) : (
              <img
                src={fileUrl(activeAlbum, activeItem.viewFile)}
                alt={activeItem.originalFile}
                style={styles.modalMedia}
              />
            )}
            {viewIndex < items.length - 1 && (
              <button
                type="button"
                aria-label="ถัดไป"
                style={{ ...styles.navBtn, right: "8px" }}
                onClick={() => setViewIndex(viewIndex + 1)}
              >
                ›
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
