import { getServerSession } from '@/lib/session';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
const { getDb } = require('@/lib/db');
const { isValidDateFormat } = require('@/lib/config');
import { getScoreLabel } from '@/lib/scoreUtils';

export const dynamic = 'force-dynamic';

// Average council score per grade / room in a date range as a CSV file (opens in Excel and Google Sheets).
// GET ?start=YYYY-MM-DD&end=YYYY-MM-DD[&name=file-name-part]
export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'admin') return new Response('Unauthorized', { status: 401 });

  const { searchParams } = new URL(request.url);
  const start = searchParams.get('start');
  const end = searchParams.get('end');
  if (!isValidDateFormat(start) || !isValidDateFormat(end) || start > end) return new Response('Invalid range', { status: 400 });

  // Council scores only, same rule as the dashboard: one average per grade overall (room 0) and per room.
  const rows = await getDb()
    .prepare(
      `SELECT e.grade, e.room, AVG(e.score) AS avg_score
       FROM evaluations e LEFT JOIN whitelist w ON w.prefix = e.evaluator_id
       WHERE e.date >= ? AND e.date <= ? AND e.score > 0
         AND (w.role = 'council' OR (w.role IS NULL AND (e.evaluator_id = 'council' OR e.evaluator_id NOT GLOB '*[^0-9]*')))
       GROUP BY e.grade, e.room
       ORDER BY e.grade, e.room`,
    )
    .all(start, end);

  const cell = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [['ห้อง', 'คะแนนประเมิน', 'ระดับ'].join(',')];
  for (const r of rows) {
    lines.push([r.room === 0 ? `ม.${r.grade} (ภาพรวม)` : `ม.${r.grade}/${r.room}`, Number(r.avg_score).toFixed(2), getScoreLabel(r.avg_score)].map(cell).join(','));
  }
  // The BOM makes Excel read the Thai text as UTF-8.
  const body = '﻿' + lines.join('\r\n') + '\r\n';
  const name = (searchParams.get('name') || `${start}_${end}`).replace(/[^\w.\-ก-๙/ ]/g, '').replace(/[/ ]/g, '-').slice(0, 60);
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="assess-${start}_${end}.csv"; filename*=UTF-8''${encodeURIComponent(`คะแนน-${name}.csv`)}`,
      'Cache-Control': 'no-store',
    },
  });
}
