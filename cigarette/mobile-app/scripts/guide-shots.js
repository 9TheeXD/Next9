// Captures the first-play guide pictures from the real games and writes src/games/engine/guides.ts.
//
//   node scripts/guide-shots.js            all games
//   node scripts/guide-shots.js dots xo    only these (the others keep their entries in guides.ts)
//
// Each game is compiled with tsc and mounted with the app's own runtime in headless Chromium at a
// phone size. For every step the script reaches the state with real pointer input, saves the canvas
// as public/guides/<game>-<n>.webp, then performs the step's gesture at the same points and checks
// that the game reacted (so the pointer drawn in the guide is exactly where a touch works).
// Points are stored as fractions of the saved picture.

const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const cp = require("child_process");

const APP = path.join(__dirname, "..");
const OUT_IMG = path.join(APP, "public", "guides");
const OUT_TS = path.join(APP, "src", "games", "engine", "guides.ts");
const BUILD = path.join(os.tmpdir(), "nb-guide-build");
const VW = 390; // CSS size of the game stage on a common phone (screen minus the game's top bar)
const VH = 720;
const IMG_W = 480; // saved picture width in pixels

// ── Game steps ────────────────────────────────────────────────────────────────────────────────
// Each step: text (one short Thai sentence), optional prep (reach the state), act (returns the
// gesture in CSS px of the stage), watch (expression whose value must change after the gesture),
// crop ([top, bottom] in CSS px; full width). `h` is the helper object built in run().

const T = (x, y) => ({ kind: "tap", pts: [[x, y]] });
const D = (...pts) => ({ kind: "drag", pts });
const H = (x, y, ms = 1200) => ({ kind: "hold", pts: [[x, y]], ms });

const SPECS = {
  dots: {
    crop: [0, 560],
    setup: async (h) => {
      await h.menuPick("humans", "2");
      await h.start();
    },
    steps: [
      {
        text: "แตะที่เส้นระหว่างจุด 2 จุด เพื่อวาดเส้น",
        watch: "g.edges.join()",
        act: async (h) => {
          const [gx, gy, gs] = await h.g("[g.gx, g.gy, g.gs]");
          return T(gx + gs * 1.5, gy + gs);
        },
      },
      {
        text: "ปิดกล่องครบ 4 ด้าน ได้กล่องนั้น และได้เล่นอีกตา",
        prep: async (h) => {
          const [gx, gy, gs] = await h.g("[g.gx, g.gy, g.gs]");
          // two more sides of the middle box (players take turns), the last side is the step
          await h.tap(gx + gs * 1, gy + gs * 1.5);
          await h.tap(gx + gs * 1.5, gy + gs * 2);
        },
        watch: "g.boxes.join()",
        act: async (h) => {
          const [gx, gy, gs] = await h.g("[g.gx, g.gy, g.gs]");
          return T(gx + gs * 2, gy + gs * 1.5);
        },
      },
    ],
  },

  xo: {
    crop: [40, 560],
    setup: async (h) => {
      await h.menuPick("mode", "friend");
      await h.start();
    },
    steps: [
      {
        text: "แตะช่องว่าง เพื่อวาง X ของคุณ",
        watch: "g.cells.join()",
        act: async (h) => h.xo(1, 1),
      },
      {
        text: "เรียงให้ครบ 3 ช่องในแนวเดียวกัน ก็ชนะ",
        prep: async (h) => {
          for (const [r, c] of [[0, 0], [0, 1], [2, 0]]) {
            const p = await h.xo(r, c);
            await h.tap(...p.pts[0]);
          }
        },
        watch: "g.cells.join()",
        act: async (h) => h.xo(2, 1),
      },
    ],
  },

  connect4: {
    crop: [40, 560],
    setup: async (h) => {
      await h.menuPick("mode", "friend");
      await h.start();
    },
    steps: [
      {
        text: "แตะแถวแนวตั้งที่อยากหย่อนเหรียญ เหรียญจะตกลงล่างสุด",
        watch: "g.cells.join()",
        act: async (h) => h.c4(3),
      },
      {
        text: "เรียงเหรียญสีเดียวกันให้ครบ 4 เม็ด ก็ชนะ",
        prep: async (h) => {
          for (const c of [3, 4, 4, 5, 5]) {
            const p = await h.c4(c);
            await h.tap(...p.pts[0], 900);
          }
        },
        watch: "g.cells.join()",
        act: async (h) => h.c4(2),
      },
    ],
  },

  othello: {
    crop: [40, 560],
    setup: (h) => h.start(),
    steps: [
      {
        text: "แตะช่องที่มีวงกลมบอก เพื่อวางหมากสีดำของคุณ",
        watch: "g.cells.join()",
        act: async (h) => h.othello(2 * 8 + 3),
      },
      {
        text: "หนีบหมากขาวไว้ตรงกลาง หมากนั้นจะพลิกเป็นสีของคุณ",
        prep: (h) => h.wait(2200), // the bot answers
        watch: "g.cells.join()",
        act: async (h) => h.othello(await h.g(`(${othelloBest})(g.cells)`)),
      },
    ],
  },

  checkers: {
    crop: [40, 560],
    setup: (h) => h.start(),
    steps: [
      {
        text: "แตะหมากของคุณ จะมีจุดบอกช่องที่เดินได้",
        watch: "g.sel",
        act: async (h) => h.cell8(6 * 8 + 1),
      },
      {
        text: "แตะจุดนั้นเพื่อเดิน หมากเดินทแยงไปข้างหน้า",
        watch: "g.cells.join()",
        act: async (h) => h.cell8(await h.g("g.targets[0].path[g.targets[0].path.length - 1]")),
      },
    ],
  },

  chess: {
    crop: [40, 600],
    setup: (h) => h.start(),
    steps: [
      {
        text: "แตะหมากของคุณ จุดบนกระดานคือช่องที่เดินได้",
        watch: "g.selected",
        act: async (h) => h.chess(6 * 8 + 4),
      },
      {
        text: "แตะจุดเพื่อเดินหมาก ติดตรงไหนกดปุ่มหลอดไฟขอคำใบ้",
        watch: "g.moveList.length",
        act: async (h) => h.chess(4 * 8 + 4),
      },
    ],
  },

  blocks: {
    setup: (h) => h.start(),
    steps: [
      {
        text: "แตะปุ่มซ้าย-ขวา เพื่อเลื่อนบล็อก หรือลากบนกระดานก็ได้",
        watch: "g.piece.x",
        act: (h) => h.pad("right"),
      },
      {
        text: "แตะปุ่มหมุน เพื่อหมุนบล็อก",
        prep: async (h) => {
          // a square block does not turn
          while ((await h.g("g.piece && g.piece.kind")) === "O") await h.tap(...(await h.pad("hard")).pts[0], 600);
        },
        watch: "JSON.stringify(g.piece.cells)",
        act: (h) => h.pad("rotate"),
      },
      {
        text: "แตะปุ่มทิ้งลง บล็อกจะตกทันที แถวที่เต็มจะหายไป",
        watch: "JSON.stringify(g.board)",
        act: (h) => h.pad("hard"),
      },
    ],
  },

  blast: {
    crop: [40, 720],
    setup: (h) => h.start(),
    steps: [
      {
        text: "แตะค้างที่บล็อกด้านล่าง แล้วลากขึ้นไปวางบนกระดาน",
        watch: "JSON.stringify(g.board)",
        act: (h) => h.blast(0, 1, 2),
      },
      {
        text: "เติมแถวหรือแนวตั้งให้เต็ม แถวนั้นจะหายไป",
        watch: "JSON.stringify(g.board)",
        act: (h) => h.blast(1, 4, 5),
      },
    ],
  },

  merge: {
    setup: (h) => h.start(),
    steps: [
      {
        text: "แตะค้างแล้วเลื่อนซ้าย-ขวา ปล่อยนิ้วเพื่อหย่อนผลไม้",
        watch: "g.nextId",
        act: async (h) => {
          const j = await h.g("g.jar");
          return D([j.x + j.w * 0.3, j.y + j.h * 0.25], [j.x + j.w * 0.62, j.y + j.h * 0.25]);
        },
      },
      {
        text: "ผลไม้เหมือนกันชนกัน จะรวมเป็นลูกใหญ่ขึ้น",
        prep: (h) => h.wait(900),
        watch: "g.nextId",
        act: async (h) => {
          const j = await h.g("g.jar");
          return D([j.x + j.w * 0.4, j.y + j.h * 0.25], [j.x + j.w * 0.62, j.y + j.h * 0.25]);
        },
      },
    ],
  },

  gems: {
    crop: [0, 640],
    setup: (h) => h.start(/เริ่มรอบ/),
    steps: [
      {
        text: "ปัดอัญมณีไปสลับกับเม็ดข้างๆ ให้สีเดียวกันเรียงกัน 3 เม็ด",
        watch: "g.score",
        act: (h) => h.gemSwap(),
      },
      {
        text: "เรียงต่อกันได้หลายรอบ คะแนนจะยิ่งคูณเพิ่ม",
        prep: (h) => h.wait(2500),
        watch: "g.score",
        act: (h) => h.gemSwap(),
      },
    ],
  },

  tiles: {
    setup: (h) => h.start(/เริ่มด่าน/),
    steps: [
      {
        text: "แตะกระเบื้องที่ไม่มีอะไรทับ เพื่อเก็บลงถาดด้านล่าง",
        watch: "g.tray.length + '/' + g.tiles.filter((t) => t.state === 'board').length",
        act: (h) => h.tile(),
      },
      {
        text: "เก็บรูปเดียวกันครบ 3 ชิ้น จะหายไป อย่าให้ถาดเต็ม",
        prep: async (h) => h.tap(...(await h.tile()).pts[0], 900),
        watch: "g.tiles.filter((t) => t.state === 'board').length",
        act: (h) => h.tile(),
      },
    ],
  },

  bubbles: {
    setup: (h) => h.start(),
    steps: [
      {
        text: "ลากนิ้วเพื่อเล็ง ปล่อยนิ้วเพื่อยิง สีเดียวกัน 3 ลูกจะแตก",
        watch: "JSON.stringify(g.grid)",
        after: 1800,
        act: async (h) => {
          const [w, hh] = await h.g("[g.w, g.h]");
          return D([w * 0.5, hh - 200], [w * 0.36, hh - 260]);
        },
      },
      {
        text: "แตะลูกที่รออยู่ข้างๆ เพื่อสลับสีลูกที่จะยิง",
        watch: "[g.current, g.next].join()",
        act: async (h) => {
          const [s, R] = await h.g("[g.shooter(), g.R]");
          return T(s.x + R * 3, s.y);
        },
      },
    ],
  },

  sudoku: {
    crop: [0, 640],
    setup: (h) => h.start(/^ง่าย$/),
    steps: [
      {
        text: "แตะช่องว่างที่อยากเติมเลข",
        watch: "g.sel",
        act: async (h) => {
          const [gx, gy, cell, i] = await h.g("[g.gx, g.gy, g.cell, g.puzzle.findIndex((v, i) => !v && i > 30)]");
          return T(gx + ((i % 9) + 0.5) * cell, gy + (Math.floor(i / 9) + 0.5) * cell);
        },
      },
      {
        text: "แตะเลขด้านล่างเพื่อเติม เลขห้ามซ้ำในแถวและกล่องเดียวกัน",
        watch: "g.values.join()",
        act: async (h) => {
          const [L, n] = await h.g("[g.padLayout(), g.solution[g.sel]]");
          return T(L.x0 + (n - 0.5) * L.numW, L.top + L.numH / 2);
        },
      },
    ],
  },

  slice: {
    setup: (h) => h.start(/เริ่มรอบ/),
    steps: [
      {
        text: "ปัดนิ้วผ่านผลไม้ เพื่อหั่น ระวังอย่าปัดโดนก้อนควัน",
        watch: "g.sliced",
        act: async (h) => {
          const f = await h.until("g.things.find((t) => t.kind >= 0 && !t.cut && t.y > 200 && t.y < 480 && t.x > 60 && t.x < 330 && t.vy < 0)");
          return D([f.x, f.y + 120], [f.x, f.y - 120]);
        },
      },
      {
        text: "ปัดทีเดียวโดนหลายลูก ได้คะแนนโบนัส",
        watch: "g.sliced",
        act: async (h) => {
          const f = await h.until("g.things.find((t) => t.kind >= 0 && !t.cut && t.y > 200 && t.y < 480 && t.x > 60 && t.x < 330 && t.vy < 0)");
          return D([f.x - 40, f.y + 130], [f.x + 40, f.y - 130]);
        },
      },
    ],
  },

  shooter: {
    setup: (h) => h.start(/ออกบิน/),
    steps: [
      {
        text: "แตะค้างตรงไหนก็ได้ แล้วลากนิ้ว เพื่อบังคับยาน ยานยิงเอง",
        watch: "Math.round(g.world.px)",
        act: async (h) => {
          const [x, y] = await h.g("[g.world.px, g.world.py]");
          return D([x, y + 80], [x - 100, y + 60]);
        },
      },
      {
        text: "หลบกระสุนศัตรู และบินไปเก็บไอเทมเพื่ออัปเกรดปืน",
        prep: (h) => h.wait(1500),
        watch: "Math.round(g.world.px)",
        act: async (h) => {
          const [x, y] = await h.g("[g.world.px, g.world.py]");
          return D([x, y + 80], [x + 150, y + 30]);
        },
      },
    ],
  },

  snake: {
    setup: (h) => h.start(),
    steps: [
      {
        text: "แตะค้างแล้วลากนิ้วไปทางไหน งูจะเลี้ยวไปทางนั้น",
        watch: "g.player.target.toFixed(2)",
        act: async (h) => {
          const [w, hh] = await h.g("[g.w, g.h]");
          return D([w * 0.45, hh * 0.6], [w * 0.3, hh * 0.45]);
        },
      },
      {
        text: "แตะค้างปุ่มพุ่ง เพื่อวิ่งเร็ว กินจุดแสงให้ตัวยาวขึ้น",
        watch: "g.boostId",
        act: async (h) => {
          const b = await h.g("g.boostBtn");
          return H(b.x, b.y, 1200);
        },
      },
    ],
  },

  hockey: {
    setup: (h) => h.start(),
    steps: [
      {
        text: "แตะค้างที่ไม้ตีของคุณ (ครึ่งล่าง) แล้วลากไปตีลูก",
        prep: (h) => h.until("g.goalT <= 0 && g.puck.y > g.rink.y + g.rink.h * 0.55 ? 1 : 0"),
        watch: "Math.round(g.mallets[0].y)",
        act: async (h) => {
          const [m, puck] = await h.g("[g.mallets[0], g.puck]");
          return D([m.x, m.y + m.r * 0.6], [puck.x, puck.y + m.r * 1.5]);
        },
      },
      {
        text: "ตีลูกให้เข้าประตูฝั่งบน ใครครบแต้มก่อนชนะ",
        prep: (h) => h.until("g.goalT <= 0 && g.puck.y > g.rink.y + g.rink.h * 0.55 ? 1 : 0"),
        watch: "Math.round(g.mallets[0].x) + ',' + Math.round(g.mallets[0].y)",
        act: async (h) => {
          const [m, r, puck] = await h.g("[g.mallets[0], g.rink, g.puck]");
          const x = Math.abs(puck.x - m.x) > 30 ? puck.x : r.x + r.w * (m.x > r.x + r.w / 2 ? 0.3 : 0.7);
          return D([m.x, m.y + m.r * 0.6], [x, Math.max(puck.y + m.r * 1.5, r.y + r.h * 0.62)]);
        },
      },
    ],
  },

  pulse: {
    setup: (h) => h.start(/เริ่มวิ่ง/),
    steps: [
      {
        text: "แตะหน้าจอ ตัวละครจะกระโดด ข้ามหนามและหลุม",
        watch: "g.run.held",
        act: (h) => H(195, 400, 250),
      },
      {
        text: "แตะค้างไว้ จะกระโดดซ้ำเองทุกครั้งที่ลงถึงพื้น",
        prep: (h) => h.wait(600),
        watch: "g.run.held",
        act: (h) => H(195, 400, 1500),
      },
    ],
  },

  defense: {
    setup: async (h) => {
      await h.g("g.openLoadout(1)"); // map 1 from the map screen
      await h.wait(600);
      await h.start(null, "g.hits.find((x) => /startMap/.test(x.act.toString()))");
    },
    steps: [
      {
        text: "แตะก้อนหินข้างทาง เพื่อเลือกที่วางป้อม",
        watch: "JSON.stringify(g.sel)",
        act: async (h) => {
          const [geo, p] = await h.g("[g.geo, g.world.pads[4]]");
          return T(geo.ox + p[0] * geo.cell, geo.oy + p[1] * geo.cell);
        },
      },
      {
        text: "แตะป้อมด้านล่างที่อยากสร้าง ป้อมจะยิงศัตรูเอง",
        watch: "g.world.towers.filter(Boolean).length",
        act: async (h) => {
          const b = await h.g("g.hits[0]");
          return T(b.x + b.w / 2, b.y + b.h / 2);
        },
      },
      {
        text: "แตะป้อมที่สร้างแล้ว เพื่ออัปเกรดให้แรงขึ้น",
        watch: "JSON.stringify(g.sel)",
        act: async (h) => {
          const [geo, p] = await h.g("[g.geo, g.world.pads[4]]");
          return T(geo.ox + p[0] * geo.cell, geo.oy + p[1] * geo.cell);
        },
      },
    ],
  },

  party: {
    steps: [
      {
        text: "เลือกจำนวนคนเล่น แล้วแตะ ไปเลือกเกม",
        watch: "g.phase",
        act: (h) => h.buttonAt(/ไปเลือก/),
      },
      {
        text: "แตะเลือกมินิเกมที่อยากเล่น",
        prep: (h) => h.wait(1000),
        watch: "g.phase",
        after: 2200, // a short roll animation first
        act: async (h) => {
          const c = await h.g("g.cards.find((c) => c.kind === 'game')");
          return T(c.x + c.w / 2, c.y + c.h / 2);
        },
      },
      {
        text: "ทุกคนแตะ พร้อม ที่มุมของตัวเอง แล้วเล่นตามที่เกมบอก",
        watch: "JSON.stringify(g.ready)",
        act: async (h) => {
          const [w, hh] = await h.g("[g.w, g.h]");
          return T(w * 0.25, hh - 57);
        },
      },
    ],
  },

  stars: {
    setup: async (h) => {
      await h.button(/เล่นด่าน/);
      await h.button(/เริ่มเลย/);
    },
    steps: [
      {
        text: "ดาวจะสว่างทีละดวง จำไว้ แล้วแตะดวงแรกที่สว่าง",
        watch: "g.inputIdx + '/' + g.roundIdx",
        act: (h) => h.star(),
      },
      {
        text: "แตะดาวตามลำดับเดิมให้ครบ เพื่อผ่านด่าน",
        watch: "g.inputIdx + '/' + g.roundIdx",
        act: (h) => h.star(),
      },
    ],
  },

  lantern: {
    setup: (h) => h.start(/10 ลมหายใจ/),
    steps: [
      {
        text: "ตอนวงกลมขยาย หายใจเข้า แล้วแตะค้างไว้",
        watch: "g.holding",
        act: async (h) => {
          await h.until("g.lastPhase === 'out' ? 1 : 0");
          await h.until("g.lastPhase === 'in' ? 1 : 0");
          return H(195, 470, 2500);
        },
      },
      {
        text: "ตอนวงกลมหด หายใจออก แล้วปล่อยนิ้ว",
        act: async (h) => {
          await h.until("g.lastPhase === 'out' ? 1 : 0");
          await h.wait(1200);
          return { kind: "none", pts: [] };
        },
      },
    ],
  },
};

// Runs in the page: the othello move for black (1) that flips the most discs.
const othelloBest = `function (cells) {
  const D = [-9, -8, -7, -1, 1, 7, 8, 9];
  let best = -1, most = 0;
  for (let i = 0; i < 64; i++) {
    if (cells[i]) continue;
    let n = 0;
    for (const d of D) {
      let j = i + d, k = 0;
      while (j >= 0 && j < 64 && Math.abs((j % 8) - ((j - d) % 8)) <= 1 && cells[j] === 2) { j += d; k++; }
      if (k && j >= 0 && j < 64 && Math.abs((j % 8) - ((j - d) % 8)) <= 1 && cells[j] === 1) n += k;
    }
    if (n > most) { most = n; best = i; }
  }
  return best;
}`;

// ── Harness ───────────────────────────────────────────────────────────────────────────────────
const FONTS = [
  ["NBPrompt", "Prompt-Medium", 500],
  ["NBPrompt", "Prompt-SemiBold", 600],
  ["NBPrompt", "Prompt-Bold", 700],
  ["NBPrompt", "Prompt-ExtraBold", 800],
  ["NBSarabun", "Sarabun-Regular", 400],
  ["NBSarabun", "Sarabun-Medium", 500],
  ["NBSarabun", "Sarabun-Bold", 700],
];
const PAGE = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
${FONTS.map(([f, n, w]) => `@font-face{font-family:'${f}';src:url('/fonts/${n}.woff') format('woff');font-weight:${w}}`).join("\n")}
body{margin:0;background:#000}</style></head><body><div id="host" style="position:fixed;inset:0"></div>
<script type="module">
import { findGame } from "/out/index.js";
import { mountGame } from "/out/engine/runtime.js";
const def = findGame(new URLSearchParams(location.search).get("g"));
const create = def.create;
def.create = (env) => (window.__g = create(env));
await Promise.all(${JSON.stringify(FONTS.map(([f, , w]) => `${w} 16px "${f}"`))}.map((f) => document.fonts.load(f, "ภาษาไทย")));
window.__h = mountGame(def, document.getElementById("host"), { muted: true });
</script></body></html>`;

function build() {
  fs.rmSync(BUILD, { recursive: true, force: true });
  try {
    cp.execSync(
      `npx tsc --outDir ${path.join(BUILD, "out")} --module esnext --target es2020 --moduleResolution bundler --skipLibCheck --lib es2020,dom --noEmitOnError false --rootDir src/games src/games/index.ts src/games/engine/runtime.ts`,
      { cwd: APP, stdio: "ignore" }
    );
  } catch {
    /* type errors elsewhere still emit JS */
  }
  if (!fs.existsSync(path.join(BUILD, "out", "index.js"))) throw new Error("tsc produced no output");
}

function serve() {
  const isFile = (f) => {
    try {
      return fs.statSync(f).isFile();
    } catch {
      return false;
    }
  };
  return new Promise((resolve) => {
    const srv = http.createServer((q, r) => {
      const p = decodeURIComponent(q.url.split("?")[0]);
      if (p === "/") {
        r.writeHead(200, { "content-type": "text/html" });
        return r.end(PAGE);
      }
      let f = p.startsWith("/fonts/") ? path.join(APP, "public", p) : path.join(BUILD, p);
      if (!isFile(f) && isFile(f + ".js")) f += ".js"; // tsc keeps extensionless imports
      else if (!isFile(f) && isFile(f + "/index.js")) f += "/index.js";
      if (!isFile(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { "content-type": f.endsWith(".woff") ? "font/woff" : "text/javascript" });
      fs.createReadStream(f).pipe(r);
    });
    srv.listen(0, () => resolve(srv));
  });
}

async function run(browser, port, id, spec) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1.5 });
  await ctx.addInitScript(() => {
    window.__NB_FIXED_SCALE__ = 1.5;
    let s = 20261218; // same boards on every run
    Math.random = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff), s / 0x7fffffff);
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://localhost:${port}/?g=${id}`);
  await page.waitForFunction(() => window.__h);
  await page.waitForTimeout(700);

  const m = page.mouse;
  /** Finds a button anywhere in the game object by its label. */
  const findButton = async (re) => {
    const b = await page.evaluate((src) => {
      const re = new RegExp(src);
      const seen = new Set();
      const walk = (o, d) => {
        if (!o || typeof o !== "object" || seen.has(o) || d > 3 || o instanceof Node || ArrayBuffer.isView(o)) return null;
        seen.add(o);
        if (typeof o.label === "string" && o.w > 0 && re.test(o.label)) return { x: o.x + o.w / 2, y: o.y + o.h / 2 };
        for (const k of Object.keys(o)) {
          if (k === "env" || k === "particles") continue;
          const r = walk(o[k], d + 1);
          if (r) return r;
        }
        return null;
      };
      return walk(window.__g, 0);
      }, re.source);
    if (!b) throw new Error(`${id}: no button ${re}`);
    return b;
  };

  const h = {
    page,
    g: (expr) => page.evaluate(`(() => { const g = window.__g; return ${expr}; })()`),
    wait: (ms) => page.waitForTimeout(ms),
    tap: async (x, y, ms = 400) => {
      await m.move(x, y);
      await m.down();
      await page.waitForTimeout(90);
      await m.up();
      await page.waitForTimeout(ms);
    },
    gesture: async (gs) => {
      const [x0, y0] = gs.pts[0];
      await m.move(x0, y0);
      await m.down();
      if (gs.kind === "hold") {
        await page.waitForTimeout(gs.ms / 2);
        if (gs.sample) gs.mid = await h.g(gs.sample); // a hold acts while held
        await page.waitForTimeout(gs.ms / 2);
      } else await page.waitForTimeout(90);
      for (const [x, y] of gs.pts.slice(1)) {
        await m.move(x, y, { steps: 12 });
        await page.waitForTimeout(40);
      }
      await m.up();
    },
    /** Presses a button found by its label. */
    button: async (re, ms = 600) => {
      const b = await findButton(re);
      await h.tap(b.x, b.y, ms);
    },
    /** Button centre as a tap gesture (for steps that press a menu button). */
    buttonAt: async (re) => {
      const b = await findButton(re);
      return T(b.x, b.y);
    },
    /** Presses the start button (or the hit area `expr` returns) and waits out the countdown. */
    start: async (re = /เริ่ม|ไปเลือก/, expr) => {
      if (expr) {
        const b = await h.g(expr);
        await h.tap(b.x + b.w / 2, b.y + b.h / 2, 300);
      } else await h.button(re, 300);
      await page.waitForTimeout(3900);
    },
    /** Waits until `expr` is truthy and returns its value. */
    until: async (expr, ms = 15000) => {
      const t0 = Date.now();
      for (;;) {
        const v = await h.g(expr);
        if (v) return v;
        if (Date.now() - t0 > ms) throw new Error(`${id}: timed out waiting for ${expr}`);
        await page.waitForTimeout(50);
      }
    },
    pad: async (act) => {
      const p = await h.g(`g.pads.find((p) => p.act === "${act}")`);
      return T(p.x + p.w / 2, p.y + p.h / 2);
    },
    // Drag tray piece i so its top-left lands on board cell (gx, gy); the piece floats above the finger.
    blast: async (i, gx, gy) => {
      const [bx, by, cell, p, slot, fit] = await h.g(`[g.bx, g.by, g.cell, g.pieces[${i}], g.traySlot(${i}),
        (() => { const c = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (g.fits(g.pieces[${i}], x, y)) c.push([x, y]);
          return c.sort((a, b) => Math.hypot(a[0] - ${gx}, a[1] - ${gy}) - Math.hypot(b[0] - ${gx}, b[1] - ${gy}))[0]; })()]`);
      [gx, gy] = fit;
      return D([slot.cx, slot.cy], [bx + gx * cell + (p.w * cell) / 2, by + gy * cell + p.h * cell + cell * 1.1]);
    },
    gemSwap: async () => {
      const [bx, by, cell, m] = await h.g("[g.bx, g.by, g.cell, g.findMove()]");
      const c = ([r, col]) => [bx + (col + 0.5) * cell, by + (r + 0.5) * cell];
      return D(c(m[0]), c(m[1]));
    },
    // A free tile, preferring the kind already waiting in the tray.
    tile: async () =>
      T(
        ...(await h.g(`(() => {
          const s = g.face();
          const free = g.tiles.filter((t) => t.state === "board" && !g.blocked(t));
          const want = g.tray.filter((t) => t.state !== "gone").map((t) => t.kind);
          const t = free.find((t) => want.includes(t.kind)) || free.sort((a, b) => b.layer - a.layer)[0];
          const p = g.tilePos(t);
          return [p.x + s / 2, p.y + s * 0.56];
        })()`))
      ),
    star: async () => {
      await h.until("g.state === 'input' ? 1 : 0");
      const q = await h.g("g.pos(g.expect[g.inputIdx])");
      return T(q.x, q.y);
    },
    menuPick: async (row, value) => {
      const hit = await page.evaluate(([row, value]) => window.__g.menu.hits.find((x) => x.row === row && x.value === value), [row, value]);
      if (!hit) throw new Error(`${id}: no menu choice ${row}=${value}`);
      await h.tap(hit.x + hit.w / 2, hit.y + hit.h / 2, 200);
    },
    // Cell centres from each board's own layout fields.
    xo: async (r, c) => {
      const [bx, by, bs, n] = await h.g("[g.bx, g.by, g.bs, g.n]");
      return T(bx + ((c + 0.5) * bs) / n, by + ((r + 0.5) * bs) / n);
    },
    c4: async (c) => {
      const [b, cs] = await h.g("[g.board, g.cs]");
      return T(b.x + (c + 0.5) * cs, b.y + b.h - cs * 0.5);
    },
    othello: async (i) => {
      const [b, cs] = await h.g("[g.board, g.cs]");
      return T(b.x + ((i % 8) + 0.5) * cs, b.y + (Math.floor(i / 8) + 0.5) * cs);
    },
    cell8: async (i) => h.othello(i),
    chess: async (i) => {
      const [bx, by, sq] = await h.g("[g.bx, g.by, g.sq]");
      return T(bx + ((i % 8) + 0.5) * sq, by + (Math.floor(i / 8) + 0.5) * sq);
    },
  };

  if (spec.setup) await spec.setup(h);
  const out = [];
  for (let i = 0; i < spec.steps.length; i++) {
    const st = spec.steps[i];
    if (st.prep) await st.prep(h);
    const file = `${id}-${i + 1}.webp`;
    let gs;
    let top, bottom;
    for (let tries = 0; ; ) {
      gs = await st.act(h);
      [top, bottom] = st.crop || spec.crop || [0, VH];
      // Saved between two frames. (Pausing is no good: resuming starts a countdown in action games.)
      const data = await page.evaluate(
        ([top, bottom, outW]) => {
          const c = document.querySelector("canvas");
          const k = c.width / c.clientWidth;
          const o = document.createElement("canvas");
          o.width = outW;
          o.height = Math.round((outW * (bottom - top)) / c.clientWidth);
          o.getContext("2d").drawImage(c, 0, top * k, c.width, (bottom - top) * k, 0, 0, o.width, o.height);
          return o.toDataURL("image/webp", 0.7);
        },
        [top, bottom, IMG_W]
      );
      fs.writeFileSync(path.join(OUT_IMG, file), Buffer.from(data.split(",")[1], "base64"));

      const before = st.watch ? await h.g(st.watch) : null;
      if (gs.kind !== "none") {
        gs.sample = st.watch;
        await h.gesture(gs);
      }
      await page.waitForTimeout(st.after ?? 700);
      if (st.watch) {
        const after = gs.kind === "hold" ? gs.mid : await h.g(st.watch);
        if (JSON.stringify(after) === JSON.stringify(before)) {
          // Action games move on between the picture and the touch: try again with a fresh picture.
          if (++tries < 3) continue;
          throw new Error(`${id} step ${i + 1}: the gesture changed nothing (${st.watch} = ${JSON.stringify(after)})`);
        }
      }
      break;
    }
    const r = (v) => Math.round(v * 1000) / 1000;
    out.push({
      text: st.text,
      img: file,
      aspect: r(VW / (bottom - top)),
      kind: gs.kind === "hold" && gs.ms < 400 ? "tap" : gs.kind, // a short press reads as a tap
      pts: gs.pts.map(([x, y]) => [r(x / VW), r((y - top) / (bottom - top))]),
    });
  }
  if (errors.length) console.warn(`${id}: page errors`, errors);
  await ctx.close();
  return out;
}

function readExisting() {
  try {
    const src = fs.readFileSync(OUT_TS, "utf8");
    const m = src.match(/export const GUIDES: Record<string, GuideStep\[\]> = (\{[\s\S]*?\n\});/);
    return m ? JSON.parse(m[1]) : {};
  } catch {
    return {};
  }
}

function writeTs(all) {
  const body = JSON.stringify(all, null, 2).replace(/\[\s+([\d.]+),\s+([\d.]+)\s+\]/g, "[$1, $2]");
  fs.writeFileSync(
    OUT_TS,
    `// First-play guides, generated by scripts/guide-shots.js from the real games. Do not edit by hand:
// change the steps in that script and run it again (it also writes public/guides/*.webp).

export interface GuideStep {
  /** One short sentence: what to do. */
  text: string;
  /** Picture in public/guides. */
  img: string;
  /** Picture width / height. */
  aspect: number;
  /** tap: press and release; hold: press, stay, release; drag: press, move along pts, release; none: no finger. */
  kind: "tap" | "hold" | "drag" | "none";
  /** Where the finger goes, as fractions (0..1) of the picture. */
  pts: [number, number][];
}

export const GUIDES: Record<string, GuideStep[]> = ${body};

export function guideFor(id: string): GuideStep[] | undefined {
  return GUIDES[id];
}
`
  );
}

(async () => {
  const only = process.argv.slice(2);
  const ids = only.length ? only : Object.keys(SPECS);
  for (const id of ids) if (!SPECS[id]) throw new Error(`no steps for ${id}`);
  fs.mkdirSync(OUT_IMG, { recursive: true });
  build();
  const srv = await serve();
  const browser = await chromium.launch();
  const all = only.length ? readExisting() : {};
  let failed = 0;
  for (const id of ids) {
    try {
      all[id] = await run(browser, srv.address().port, id, SPECS[id]);
      console.log(`${id}: ${all[id].length} steps`);
    } catch (e) {
      failed++;
      console.error(`FAILED ${e.message}`);
    }
  }
  await browser.close();
  srv.close();
  const ordered = {};
  for (const id of Object.keys(SPECS)) if (all[id]) ordered[id] = all[id];
  writeTs(ordered);
  process.exit(failed ? 1 : 0);
})();
