// TEMPORARY COPY of app/photos/album/page.tsx — skips DB/ensureSchema metadata lookup.
// To remove completely later:
//   rm -rf next/web/src/app/temp-r2-photos next/web/src/components/temp-r2-photos next/web/src/lib/temp-r2-photos next/web/src/pages/api/temp-r2-photos

import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTransition } from "@/components/PageTransition";
import { AlbumRoute } from "@/components/temp-r2-photos/AlbumRoute";
import { AlbumFallback } from "@/components/temp-r2-photos/album/AlbumPage";

export const metadata: Metadata = {
  title: "อัลบั้มรูป (ชั่วคราว R2)",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function TempAlbumPageRoute() {
  return (
    <Suspense
      fallback={
        <PageTransition>
          <AlbumFallback />
        </PageTransition>
      }
    >
      <AlbumRoute />
    </Suspense>
  );
}
