# Next Breath — Deployment (Vercel)

ระบบนี้รันบน **Vercel ทั้งหมด** ไม่มี VPS, Docker, PM2 หรือ nginx อีกแล้ว
push เข้า branch production ของ Vercel แล้ว Vercel จะ build และ deploy ให้เอง

## โครงสร้าง

```
┌──────────────────────────┐   /api/* (rewrite)   ┌───────────────────────────┐
│ ciga-app  (Vercel)       │ ───────────────────▶ │ ciga-next9  (Vercel)      │
│ Root: cigarette/mobile-app│                      │ Root: cigarette/admin-web │
│ Expo export → static PWA │                      │ Next.js: API + dashboard  │
└──────────────────────────┘                      └────────────┬──────────────┘
                                                               │
                         ┌─────────────────────────┬───────────┴──────────┬────────────────────┐
                         ▼                         ▼                      ▼                    ▼
                 Supabase Postgres          Cloudflare R2           Firebase (FCM)       cron-job.org
                 (Singapore, pooler 6543)   ไฟล์เสียงที่อัปโหลด      push notification    เรียก /api/cron/*
```

| Vercel project | URL | Root Directory | Framework | Build |
|---|---|---|---|---|
| `ciga-next9` (API + dashboard) | https://ciga-next9.vercel.app | `cigarette/admin-web` | Next.js | `npm run build` = `prisma generate && next build` |
| `app-ciga-next9` (แอป) | https://app-ciga-next9.vercel.app | `cigarette/mobile-app` | Other | ตั้งไว้ใน `mobile-app/vercel.json` (`npm run build`, output `dist`) |

- function ของ ciga-next9 อยู่ที่ `sin1` (Singapore) ใน `admin-web/vercel.json` ให้ใกล้ Supabase
- แอปเรียก API ผ่าน path เดียวกัน (`/api`) แล้ว `mobile-app/vercel.json` rewrite ต่อไปที่ `https://ciga-next9.vercel.app/api/*`
  ถ้าโดเมนของ ciga-next9 เปลี่ยน ให้แก้ปลายทาง rewrite นั้นบรรทัดเดียว

## Environment Variables

ตั้งใน Vercel → Project → Settings → Environment Variables รายการเต็มอยู่ใน `.env.example` ของแต่ละ project

**ciga-next9** (`admin-web/.env.example`)
- `DATABASE_URL` — Supabase "Transaction pooler" (port 6543) ต่อท้าย `?sslmode=no-verify`
- `PG_POOL_MAX` — ขนาด pool ต่อ instance (ค่าแนะนำ 3)
- `JWT_SECRET` — ห้ามเปลี่ยน ถ้าเปลี่ยนผู้ใช้ทุกคนจะหลุด login
- `ADMIN_PASSWORD` — รหัสผ่าน admin dashboard
- `CORS_ORIGIN` — โดเมนของแอป
- `NEXT_PUBLIC_APP_URL` — ลิงก์ไปแอปจากหน้า landing
- `FIREBASE_SERVICE_ACCOUNT` — JSON ของ service account ทั้งไฟล์ (บรรทัดเดียว)
- `CRON_SECRET` — กุญแจของ cron ทุกตัว (ดูหัวข้อ Cron)
- `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_LOGIN_CHANNEL_ID`, `LIFF_ID` — ระบบ LINE (แอปใช้ `EXPO_PUBLIC_LIFF_ID`) (ดูหัวข้อ LINE)
- `CF_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_BUCKET` — เก็บไฟล์เสียงที่ admin อัปโหลด

**ciga-app** (`mobile-app/.env.example`) — อ่านตอน build เท่านั้น
- `EXPO_PUBLIC_API_URL=/api`
- `EXPO_PUBLIC_ADMIN_URL`, `EXPO_PUBLIC_APP_URL` (ไม่บังคับ)

แก้ env แล้วต้อง **Redeploy** ค่าใหม่ถึงจะมีผล

## Cron

Vercel Hobby ไม่มี cron ถี่ จึงใช้ cron-job.org เรียก endpoint พร้อมกุญแจ `CRON_SECRET`
ส่งกุญแจได้สองแบบ: `?key=<CRON_SECRET>` หรือ header `Authorization: Bearer <CRON_SECRET>`

| Endpoint | ความถี่ | หน้าที่ |
|---|---|---|
| `/api/cron/smart-push?key=…` | ทุก 5 นาที | แจ้งเตือนรายวันตามเวลาที่ผู้ใช้เลือก |
| `/api/cron/line-remind?key=…` | ทุก 15 นาที (นาทีที่ 0, 15, 30, 45) | ส่งข้อความเตือนทาง LINE ตามที่ผู้ใช้ตั้งไว้ (ไม่ได้บันทึกกี่วัน เวลา ช่วงห้ามรบกวน ฯลฯ) |
| `/api/cron/craving-push?key=…` | ไม่บังคับ | แจ้งเตือนช่วงเวลาเสี่ยงอยากสูบ |
| `/api/cron/notifications?key=…` | ไม่บังคับ | แจ้งเตือนแบบเดิม (สำรอง) |

ถ้าไม่มีกุญแจหรือกุญแจผิด endpoint จะตอบ 401 และไม่ส่งอะไรออกไป

## ฐานข้อมูล (Prisma + Supabase)

Vercel build รันแค่ `prisma generate` **ไม่ได้แก้ schema ของฐานข้อมูลให้**
ถ้าแก้ `admin-web/prisma/schema.prisma` ต้อง push schema เองจากเครื่องที่มี `DATABASE_URL`:

```bash
cd cigarette/admin-web
npm install
DATABASE_URL="<Supabase direct/session connection>" npx prisma db push
```

ทำก่อน deploy โค้ดที่ใช้ตารางหรือคอลัมน์ใหม่ ไม่งั้น API จะ error

## ทำงานในเครื่อง

```bash
# API + dashboard
cd cigarette/admin-web
cp .env.example .env.local   # ใส่ค่า
npm install
npm run dev                  # http://localhost:3000

# แอป (อีก terminal)
cd cigarette/mobile-app
npm install
EXPO_PUBLIC_API_URL=http://localhost:3000/api npx expo start --web
```

ก่อน push ให้เช็คว่า build ผ่าน:

```bash
cd cigarette/admin-web && npm run build
cd cigarette/mobile-app && npm run build    # tsc --noEmit + expo export + service worker
```

`mobile-app` รัน `tsc --noEmit` ตอน build ถ้ามี type error Vercel จะ build ไม่ผ่าน

## ตรวจหลัง deploy

- Vercel → Deployments → ดู build log และ Runtime Logs ของ ciga-next9
- เปิดแอป → login → บันทึกวันนี้ → เปิด SOS เล่นเกม 1 เกม
- เปิด `/dashboard` ของ ciga-next9 ด้วยบัญชี admin

## ไม่ใช้แล้ว

- Docker (`ciga-next9`, `nextbreath-db`), `docker-compose`, `sudo`, PM2, nginx/Coolify
- โฟลเดอร์ `admin-web/persistent-sounds/` เป็นสำเนาไฟล์เสียงสมัย VPS (ตอนนี้เสียงอยู่ใน R2)
  อัปโหลดเข้า R2 ด้วย `node admin-web/scripts/upload-sounds.mjs persistent-sounds`

## ข้อมูลเกมของผู้ใช้
เหรียญ ของในร้าน อัปเกรด คะแนนสูงสุด และด่านที่ปลดล็อก เก็บบนเครื่องและซิงก์ขึ้นตาราง `GameSave` ตามบัญชี (`/api/game-state`)
ตารางนี้สร้างด้วย `admin-web/prisma/migrations/20261114080000_game_save/migration.sql` (รันซ้ำได้) — ถ้าตั้ง DB ใหม่ให้รันไฟล์นี้ด้วย


## LINE (บอท LINE OA + เว็บใน LINE + Rich Menu)

ทำงานอย่างไร: ทุกบัญชีมีรหัสเชื่อม LINE ของตัวเอง (`User.lineCode` ตัวอักษรเล็ก 2 ตัว + ตัวเลข 4 ตัว เช่น `ab1234`) ดูได้ในแอป (โปรไฟล์ › เชื่อมต่อ LINE) พิมพ์รหัสนี้ในแชท OA แล้วเชื่อมทันที พิมพ์รหัสของบัญชีอื่นภายหลังเพื่อย้ายไปเชื่อมบัญชีนั้นได้ (LINE เดิมของบัญชีจะได้ข้อความแจ้ง) พิมพ์ผิด 5 ครั้งล็อก 15 นาที (นับต่อบัญชี LINE, ตาราง `LineAttempt`)
เว็บใน LINE (LIFF) คือ**แอปตัวจริง** (`https://app-ciga-next9.vercel.app/?liff=1`) ต่างกันแค่ตอนเข้า: ลงชื่อด้วยบัญชี LINE (`POST /api/line/session`) ถ้ายังไม่เชื่อมจะขอรหัสเชื่อม (กติกาเดียวกับแชท) แล้วขอ PIN ถ้าตั้งไว้ ได้ token 12 ชม. หมดแล้วแอปลงชื่อใหม่เอง ลิงก์ `?to=line-settings` เปิดหน้าโปรไฟล์ที่การ์ดเชื่อมต่อ LINE
หลังเชื่อมแล้ว บอทจะเตือน/ตอบคำสั่ง และเมนูด้านล่างแชทเปิดบันทึก สถานะ เคล็ดลับ แอป และหน้าตั้งค่า
ผู้ใช้เปิด/ปิดและตั้งเวลาได้เองทั้งหมดในแอป ส่วนรหัส PIN 4 หลักใช้ล็อกแอป (เก็บแบบ hash, ผิด 5 ครั้งล็อก 15 นาที)

ขั้นตอนที่ต้องทำเอง (ทำจากโค้ดไม่ได้):
1. **ฐานข้อมูล** — รัน SQL ใน `admin-web/prisma/migrations/20261217000000_line/migration.sql` แล้วตามด้วย `admin-web/prisma/migrations/20261218000000_line_code/migration.sql` บน Supabase (หรือ `npx prisma db push`) **ก่อน** deploy โค้ดนี้ (ไฟล์หลังเพิ่ม `User.lineCode` และสร้างรหัสให้บัญชีเดิม ไม่อย่างนั้นแอปไม่มีรหัสให้เชื่อม)
2. **LINE Developers Console** → Messaging API channel ของ OA: คัดลอก *Channel secret* → `LINE_CHANNEL_SECRET`, ออก *Channel access token (long-lived)* → `LINE_CHANNEL_ACCESS_TOKEN`
   ตั้ง *Webhook URL* = `https://ciga-next9.vercel.app/api/line/webhook` กด Verify แล้วเปิด *Use webhook*
   ใน LINE Official Account Manager ปิด *Auto-reply messages* และเปิด *Webhooks*
3. สร้าง **LINE Login channel** (provider เดียวกัน) แล้วเพิ่ม **LIFF app**: Endpoint URL = `https://app-ciga-next9.vercel.app/?liff=1` (ค่าเดิม `https://ciga-next9.vercel.app/liff` ยังใช้ได้ จะส่งต่อไปที่แอป), Scope = `openid` (ตั้ง size เป็น Full)
   ได้ LIFF ID → `LIFF_ID` (ciga-next9) และ `EXPO_PUBLIC_LIFF_ID` (โปรเจกต์แอป app-ciga-next9, ค่าเดียวกัน), และ Channel ID ของ Login channel → `LINE_LOGIN_CHANNEL_ID`
4. ตั้งค่า env ใน Vercel ทั้ง ciga-next9 และ app-ciga-next9 แล้ว **Redeploy** ทั้งสอง (`EXPO_PUBLIC_LIFF_ID` อ่านตอน build)
5. **Rich Menu** — รันครั้งเดียวจากเครื่องที่ตั้ง env แล้ว:
   `LINE_CHANNEL_ACCESS_TOKEN=… LIFF_ID=… node admin-web/scripts/create-richmenu.mjs`
   (ใช้รูป `admin-web/scripts/richmenu.png` 2500×1686; แก้ดีไซน์ที่ `richmenu.html` แล้วรัน `node admin-web/scripts/render-richmenu.mjs`)
6. **cron-job.org** — เพิ่มงานเรียก `https://ciga-next9.vercel.app/api/cron/line-remind?key=<CRON_SECRET>` ทุก 15 นาที (นาทีที่ 0, 15, 30, 45) ถี่กว่านี้ไม่ช่วยอะไร แต่กินโควตา CPU ของ Vercel
