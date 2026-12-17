// Renders richmenu.html to richmenu.png (2500x1686, under LINE's 1 MB limit). Needs playwright + network for the font.
import { createRequire } from "module";
const { chromium } = createRequire(import.meta.url)("playwright");
import path from "path";
import { fileURLToPath } from "url";
const dir = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2500, height: 1686 } });
await page.goto("file://" + path.join(dir, "richmenu.html"), { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(dir, "richmenu.png") });
await browser.close();
