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
- `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_LOGIN_CHANNEL_ID`, `LIFF_ID`, `NEXT_PUBLIC_LIFF_ID` — ระบบ LINE (ดูหัวข้อ LINE)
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
| `/api/cron/line-remind?key=…` | ทุก 5 นาที | ส่งข้อความเตือนทาง LINE ตามที่ผู้ใช้ตั้งไว้ (ไม่ได้บันทึกกี่วัน เวลา ช่วงห้ามรบกวน ฯลฯ) |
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

ทำงานอย่างไร: ผู้ใช้ดูรหัส 4 หลักประจำบัญชี (`displayId` สุ่มที่ติดกับบัญชี ไม่ใช่ PIN) ในแอป (โปรไฟล์ › เชื่อมต่อ LINE) แล้วพิมพ์ส่งในแชท OA เช่น `1234` หรือ `ผูก 1234` ถ้าบัญชีตั้ง PIN ไว้ บอทจะขอ PIN อีกครั้งก่อนผูก; บัญชีที่เชื่อม LINE อื่นอยู่แล้วจะไม่ถูกแทนที่ (ต้องยกเลิกในแอปก่อน); พิมพ์ผิด 5 ครั้งโดนล็อก 15 นาที (นับต่อบัญชี LINE) — รหัส 4 หลักเดาได้ง่าย จึงใช้ล็อกนี้ร่วมกับ PIN เป็นตัวกัน
บัญชีที่ไม่ได้ตั้ง PIN จะไม่ผูกทันที: บอทสร้างคำขอ (อายุ 10 นาที) แล้วเจ้าของต้องกด "ยืนยัน" ในแอป (`GET/POST /api/line/pending`) บอทตอบเหมือนกันทั้งรหัสที่มีและไม่มีอยู่จริง เพื่อไม่บอกว่ามีบัญชีนั้นไหม
และนับการลองต่อรหัสปลายทางรวมทุกบัญชี LINE: ครบ 10 ครั้งใน 1 ชั่วโมง รหัสนั้นจะถูกปิดรับ 1 ชั่วโมง (ตาราง `LineLinkRequest`, `LineTargetAttempt`)
(ตาราง `LineLinkCode` เดิมไม่ได้ใช้แล้ว ปล่อยทิ้งไว้ได้)
หลังเชื่อมแล้ว บอทจะเตือน/ตอบคำสั่ง และเมนูด้านล่างแชทเปิดบันทึก สถานะ เคล็ดลับ แอป และหน้าตั้งค่า (`/liff`)
ผู้ใช้เปิด/ปิดและตั้งเวลาได้เองทั้งหมดในแอปหรือหน้า `/liff` ส่วนรหัส PIN 4 หลักใช้ล็อกหน้าเว็บใน LINE (เก็บแบบ hash, ผิด 5 ครั้งล็อก 15 นาที)

ขั้นตอนที่ต้องทำเอง (ทำจากโค้ดไม่ได้):
1. **ฐานข้อมูล** — รัน SQL ใน `admin-web/prisma/migrations/20261217000000_line/migration.sql` บน Supabase (หรือ `npx prisma db push`) **ก่อน** deploy โค้ดนี้ (ไฟล์นี้เพิ่มตาราง `LineLinkRequest` และ `LineTargetAttempt` แล้ว รันซ้ำได้ — ต้องรันอีกครั้งก่อน deploy เวอร์ชันนี้ ไม่อย่างนั้นบอทจะเชื่อมบัญชีไม่ได้)
2. **LINE Developers Console** → Messaging API channel ของ OA: คัดลอก *Channel secret* → `LINE_CHANNEL_SECRET`, ออก *Channel access token (long-lived)* → `LINE_CHANNEL_ACCESS_TOKEN`
   ตั้ง *Webhook URL* = `https://ciga-next9.vercel.app/api/line/webhook` กด Verify แล้วเปิด *Use webhook*
   ใน LINE Official Account Manager ปิด *Auto-reply messages* และเปิด *Webhooks*
3. สร้าง **LINE Login channel** (provider เดียวกัน) แล้วเพิ่ม **LIFF app**: Endpoint URL = `https://ciga-next9.vercel.app/liff`, Scope = `openid` (ตั้ง size เป็น Full)
   ได้ LIFF ID → `LIFF_ID` และ `NEXT_PUBLIC_LIFF_ID` (ค่าเดียวกัน), และ Channel ID ของ Login channel → `LINE_LOGIN_CHANNEL_ID`
4. ตั้งค่า env ใน Vercel (ciga-next9) แล้ว **Redeploy** (`NEXT_PUBLIC_LIFF_ID` อ่านตอน build)
5. **Rich Menu** — รันครั้งเดียวจากเครื่องที่ตั้ง env แล้ว:
   `LINE_CHANNEL_ACCESS_TOKEN=… LIFF_ID=… node admin-web/scripts/create-richmenu.mjs`
   (ใช้รูป `admin-web/scripts/richmenu.png` 2500×1686; แก้ดีไซน์ที่ `richmenu.html` แล้วรัน `node admin-web/scripts/render-richmenu.mjs`)
6. **cron-job.org** — เพิ่มงานเรียก `https://ciga-next9.vercel.app/api/cron/line-remind?key=<CRON_SECRET>` ทุก 5 นาที
