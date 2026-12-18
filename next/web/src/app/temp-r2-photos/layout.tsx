// TEMPORARY COPY of app/photos/layout.tsx — uses R2 directly (read-only).
// To remove completely later:
//   rm -rf next/web/src/app/temp-r2-photos next/web/src/components/temp-r2-photos next/web/src/lib/temp-r2-photos next/web/src/pages/api/temp-r2-photos

import type { Metadata } from "next";
import "./legacy-home.css";
import "./legacy-album.css";
import "@/components/temp-r2-photos/folders/folders.css";

export const metadata: Metadata = {
  title: "อัลบั้มรูป (ชั่วคราว R2)",
  icons: { icon: "/assets/icons/photos.svg" },
  robots: { index: false, follow: false },
};

export default function TempR2PhotosLayout({ children }: LayoutProps<"/temp-r2-photos">) {
  return (
    <>
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 999,
          background: "#78350f",
          color: "#fef3c7",
          fontSize: "12px",
          textAlign: "center",
          padding: "5px 10px",
          lineHeight: 1.4,
        }}
      >
        โหมดชั่วคราว (โหลดจาก R2 โดยตรง · เรียงตามวันที่ล่าสุด · อ่าน/ดาวน์โหลดเท่านั้น)
      </div>
      {children}
    </>
  );
}
