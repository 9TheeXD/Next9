// Creates the LINE rich menu (6 buttons), uploads richmenu.png and makes it the default for everyone.
//   LINE_CHANNEL_ACCESS_TOKEN=... LIFF_ID=... NEXT_PUBLIC_APP_URL=https://... node scripts/create-richmenu.mjs [image.png]
// Re-running makes a new menu and switches to it; delete old ones in LINE Official Account Manager or via the API.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const liff = process.env.LIFF_ID;
const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://app-ciga-next9.vercel.app";
if (!token || !liff) {
  console.error("Set LINE_CHANNEL_ACCESS_TOKEN and LIFF_ID");
  process.exit(1);
}
const image = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), "richmenu.png");
const auth = { Authorization: `Bearer ${token}` };

const W = 2500, H = 1686, cw = Math.floor(W / 3), ch = H / 2;
const area = (i, action) => ({ bounds: { x: (i % 3) * cw, y: Math.floor(i / 3) * ch, width: cw, height: ch }, action });
const post = (data, label) => ({ type: "postback", data, label, displayText: label });

const menu = {
  size: { width: W, height: H },
  selected: true,
  name: "Next Breath menu",
  chatBarText: "เมนู",
  areas: [
    area(0, post("a=log", "บันทึกวันนี้")),
    area(1, post("a=craving", "อยากสูบ")),
    area(2, post("a=status", "สถานะ")),
    area(3, post("a=tips", "กำลังใจ")),
    area(4, { type: "uri", label: "เปิดแอป", uri: appUrl }),
    area(5, { type: "uri", label: "ตั้งค่า", uri: `https://liff.line.me/${liff}?tab=settings` }),
  ],
};

async function check(res, what) {
  if (!res.ok) throw new Error(`${what} failed: ${res.status} ${await res.text()}`);
  return res;
}

const created = await check(
  await fetch("https://api.line.me/v2/bot/richmenu", { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(menu) }),
  "create"
);
const { richMenuId } = await created.json();
await check(
  await fetch(`https://api-data.line.me/v2/bot/richmenu/${richMenuId}/content`, { method: "POST", headers: { ...auth, "Content-Type": "image/png" }, body: fs.readFileSync(image) }),
  "upload image"
);
await check(await fetch(`https://api.line.me/v2/bot/user/all/richmenu/${richMenuId}`, { method: "POST", headers: auth }), "set default");
console.log("Rich menu is live:", richMenuId);
