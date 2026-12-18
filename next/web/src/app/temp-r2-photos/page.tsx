// TEMPORARY FILE — Standalone read-only R2 photo browser page while waiting to merge Turso DB.
// Does NOT modify any existing route or database.
// To remove completely later:
// Trigger: production deploy on main after branch switch.
//   rm -rf next/web/src/pages/api/temp-r2-photos next/web/src/app/temp-r2-photos

import type { Metadata } from "next";
import { TempR2PhotosClient } from "./TempR2PhotosClient";

export const metadata: Metadata = {
  title: "คลังภาพชั่วคราว (R2)",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function TempR2PhotosPage() {
  return <TempR2PhotosClient />;
}
