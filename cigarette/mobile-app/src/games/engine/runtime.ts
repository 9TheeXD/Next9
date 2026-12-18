// Mounts a game into a DOM element: canvas sizing at device resolution, the frame loop, pointer and
// keyboard input, pausing when the page is hidden, and sound unlocking on the first tap.

import { Sfx } from "./audio";
import { syncBus } from "./syncbus";
import { setRenderQuality, weakDevice } from "./quality";
import type { GameDefinition, GameEvent, GameInstance, PointerInfo } from "./types";

export interface GameHandle {
  pause(): void;
  resume(): void;
  setMuted(muted: boolean): void;
  readonly paused: boolean;
  destroy(): void;
}

export interface MountOptions {
  onEvent?: (e: GameEvent) => void;
  /** Called when the game pauses itself because the page was hidden. */
  onAutoPause?: () => void;
  muted?: boolean;
}

export const STORE_PREFIX = "nb_game_";

export function mountGame(def: GameDefinition, host: HTMLElement, opts: MountOptions = {}): GameHandle {
  const canvas = document.createElement("canvas");
  canvas.style.position = "absolute";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";
  canvas.style.touchAction = "none";
  canvas.style.userSelect = "none";
  (canvas.style as any).webkitUserSelect = "none";
  (canvas.style as any).webkitTapHighlightColor = "transparent";
  canvas.setAttribute("aria-label", def.title);
  canvas.setAttribute("role", "img");
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  host.appendChild(canvas);

  // Plain context on purpose: alpha:false and desynchronized both showed half-drawn frames and
  // pixel noise on some iOS/Android GPUs. The page colour behind it hides any unpainted area.
  canvas.style.background = def.palette?.[0] || "#000";
  const ctx = canvas.getContext("2d")!;

  // Glow (shadowBlur) is the most expensive thing a 2D canvas can draw: every shape gets blurred
  // again each frame. On struggling devices it is switched off here for every game at once.
  let shadows = true;
  const blurDesc = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "shadowBlur");
  if (blurDesc?.get && blurDesc.set) {
    const { get, set } = blurDesc;
    Object.defineProperty(ctx, "shadowBlur", {
      configurable: true,
      get() {
        return get.call(ctx);
      },
      set(v: number) {
        set.call(ctx, shadows ? v : 0);
      },
    });
  }
  const sfx = new Sfx();
  sfx.setMuted(!!opts.muted);
  sfx.startMusic(def.category); // quiet background loop; it begins after the first tap
  const reducedMotion =
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Countdown overlay ("3, 2, 1, เริ่ม!"): while it runs the game is drawn but not updated.
  let cdLeft = 0;
  let cdLabel = "";
  let cdLastShown = -1;
  let live = false; // between a "start" and an "end" event
  function countdown(seconds = 3, label = "เตรียมตัว") {
    if (reducedMotion) seconds = Math.min(seconds, 2);
    cdLeft = Math.max(0.5, seconds) + 0.55; // the extra part shows "เริ่ม!"
    cdLabel = label;
    cdLastShown = -1;
  }

  const game: GameInstance = def.create({
    canvas,
    ctx,
    sfx,
    reducedMotion,
    countdown,
    counting: () => cdLeft > 0,
    emit: (e) => {
      if (e.type === "start") {
        live = true;
        if (def.countdown) countdown();
      } else if (e.type === "end") {
        live = false;
        cdLeft = 0;
      }
      opts.onEvent?.(e);
    },
    store: {
      get: (k) => {
        try {
          return localStorage.getItem(STORE_PREFIX + def.id + "_" + k);
        } catch {
          return null;
        }
      },
      set: (k, v) => {
        try {
          localStorage.setItem(STORE_PREFIX + def.id + "_" + k, v);
          syncBus.changed();
        } catch {
          /* storage full or blocked */
        }
      },
    },
  });

  // ── Resolution governor ──────────────────────────────────────────────────────────────────────
  // Steps through these pixel ratios (capped by the screen's own ratio). It goes down when frames
  // arrive late and back up when there is clear headroom. A screen locked at 30 Hz shows late frames
  // at any resolution, so if dropping a step did not help, it stops dropping.
  const deviceRatio = () => Math.min(window.devicePixelRatio || 1, 2);
  const STEPS = [2, 1.75, 1.5, 1.25, 1]; // never below 1: lower looks like a blurry mosaic
  let maxStep = 0; // index of the sharpest allowed step for this screen
  let step = 0;
  // Tests can pin the resolution (window.__NB_FIXED_SCALE__ = 2) to compare frame times fairly.
  const fixedScale = () => (typeof window !== "undefined" ? Number((window as any).__NB_FIXED_SCALE__) || 0 : 0);
  function pickSteps() {
    const fixed = fixedScale();
    if (fixed) {
      const i = STEPS.indexOf(fixed);
      maxStep = step = i >= 0 ? i : 0;
      return;
    }
    const cap = deviceRatio();
    maxStep = STEPS.findIndex((s) => s <= cap + 0.01);
    if (maxStep < 0) maxStep = STEPS.length - 1;
    step = Math.max(step, maxStep);
  }
  pickSteps();
  if (weakDevice() && !fixedScale()) step = Math.max(step, STEPS.indexOf(1.5));
  let winStart = 0;
  let winFrames = 0;
  let winSum = 0;
  let slowWindows = 0;
  let lastDropAvg = 0;
  let uselessDrops = 0;
  // Very slow phones: once the resolution can drop no further and the game code
  // itself still takes most of a frame, draw on every other screen refresh (steady 30 fps) instead
  // of an uneven mix of 60, 30 and 20 fps that makes motion jerk.
  let half = false;
  let skip = false;
  let halfVotes = 0;
  let winWork = 0;
  let refresh = 1e9; // shortest screen refresh seen on a skipped frame while halved
  let noHalf = false; // the screen itself runs at 30 Hz (iOS Low Power Mode): halving would give 15 fps

  function applyQuality() {
    const s = STEPS[step];
    // Glow goes first on weak phones and as soon as the resolution had to drop below 1.5.
    const weak = weakDevice() && !fixedScale();
    shadows = s >= 1.5 && !(weak && step > maxStep);
    setRenderQuality(s, s < 1.5 || weak);
  }
  applyQuality();

  function measure(now: number, interval: number) {
    if (fixedScale()) return;
    if (interval > 250) {
      winStart = now; // tab switch, alert, GC pause: not a real frame rate
      winFrames = winSum = winWork = 0;
      return;
    }
    if (!winStart) winStart = now;
    winFrames++;
    winSum += interval;
    if (now - winStart < 1000 || winFrames < 20) return;
    const avg = winSum / winFrames;
    const work = winWork / winFrames;
    winStart = now;
    winFrames = winSum = winWork = 0;
    if (half && refresh > 25) (half = false), (noHalf = true);
    refresh = 1e9;
    // Only when lowering the resolution is over (lowest step, or drops stopped helping) and the game's
    // own work fits in two refreshes: a 30 Hz screen (little work) or a hopeless phone gain nothing.
    const settled = step === STEPS.length - 1 || uselessDrops >= 2;
    if (!half && !noHalf && settled && avg > 28 && work > 14 && work < 30) {
      if (++halfVotes >= 3) (half = true), (halfVotes = 0);
    } else if (half && (work < 9 || work > 40)) {
      if (++halfVotes >= 3) (half = false), (halfVotes = 0);
    } else halfVotes = 0;
    if (avg > 21 && step < STEPS.length - 1 && uselessDrops < 2) {
      if (++slowWindows < 3) return; // a short hiccup is not a slow phone
      slowWindows = 0;
      if (lastDropAvg && avg > lastDropAvg * 0.92) uselessDrops++; // the last drop did not help
      lastDropAvg = avg;
      step++;
      applyQuality();
      resize(true);
    } else {
      slowWindows = 0;
    }
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rect = { left: 0, top: 0 };
  function resize(force = false) {
    const r = host.getBoundingClientRect();
    rect = { left: r.left, top: r.top };
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    pickSteps();
    applyQuality(); // keep renderScale() equal to the canvas scale, so sprite caches draw 1:1
    // Cap the backing store (~2.4 MP): bigger canvases run out of GPU memory on phones/tablets and flicker.
    const d = Math.min(STEPS[step], Math.sqrt(2.4e6 / (w * h)));
    if (d < STEPS[step]) setRenderQuality(d, d < 1.5 || weakDevice()); // sprite caches must match
    if (!force && w === width && h === height && d === dpr) return;
    width = w;
    height = h;
    dpr = d;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    game.resize(w, h);
    game.render();
  }
  resize();
  const onResize = () => resize();
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
  ro?.observe(host);
  // Android can drop a 2D context under GPU memory pressure; redraw everything when it comes back.
  const onRestored = () => resize(true);
  canvas.addEventListener("contextrestored", onRestored);
  window.addEventListener("resize", onResize);

  let paused = false;
  let raf = 0;
  let last = performance.now();
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (half && (skip = !skip)) {
      refresh = Math.min(refresh, now - last); // one screen refresh: tells a 60 Hz screen from a 30 Hz one
      return; // every other refresh; dt below covers both
    }
    const interval = now - last;
    const dt = Math.min(0.05, Math.max(0, interval / 1000));
    last = now;
    if (paused) return;
    measure(now, interval);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cdLeft > 0) {
      cdLeft = Math.max(0, cdLeft - dt);
      game.render();
      drawCountdown();
      return;
    }
    const t0 = performance.now();
    game.update(dt);
    game.render();
    winWork += performance.now() - t0;
  }

  function drawCountdown() {
    const n = Math.ceil(cdLeft - 0.55); // 3, 2, 1, then 0 = "เริ่ม!"
    if (n !== cdLastShown) {
      cdLastShown = n;
      if (n > 0) sfx.tone({ freq: 520, dur: 0.12, vol: 0.14, type: "sine" });
      else sfx.tone({ freq: 880, dur: 0.25, vol: 0.18, type: "triangle" });
    }
    const frac = n > 0 ? cdLeft - 0.55 - (n - 1) : cdLeft / 0.55; // 1 → 0 within the current number
    const w = width;
    const h = height;
    const c = ctx;
    c.save();
    c.fillStyle = `rgba(6, 10, 24, ${n > 0 ? 0.45 : 0.45 * frac})`;
    c.fillRect(0, 0, w, h);
    const k = reducedMotion ? 1 : 1 + 0.35 * Math.max(0, frac - 0.6) / 0.4;
    const alpha = Math.min(1, frac * 3);
    c.globalAlpha = alpha;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const size = Math.min(w, h) * (n > 0 ? 0.32 : 0.16) * k;
    c.font = `800 ${Math.round(size)}px "NBPrompt", "Prompt", "Kanit", sans-serif`;
    c.lineWidth = Math.max(4, size * 0.07);
    c.strokeStyle = "rgba(0,0,0,0.35)";
    const text = n > 0 ? String(n) : "เริ่ม!";
    c.strokeText(text, w / 2, h / 2);
    c.fillStyle = n > 0 ? "#ffffff" : "#7cf5c4";
    c.fillText(text, w / 2, h / 2);
    if (n > 0 && cdLabel) {
      c.globalAlpha = 0.9;
      c.font = `600 ${Math.round(Math.max(15, Math.min(w, h) * 0.05))}px "NBPrompt", "Prompt", sans-serif`;
      c.fillStyle = "#e2e8f0";
      c.fillText(cdLabel, w / 2, h / 2 - Math.min(w, h) * 0.31);
    }
    // ring that empties once per number
    if (n > 0) {
      const r = Math.min(w, h) * 0.22;
      c.globalAlpha = 0.85;
      c.lineWidth = 6;
      c.strokeStyle = "rgba(255,255,255,0.18)";
      c.beginPath();
      c.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = "#7cf5c4";
      c.beginPath();
      c.arc(w / 2, h / 2, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      c.stroke();
    }
    c.restore();
  }
  raf = requestAnimationFrame(frame);

  // Pointer input
  // Reading the canvas position forces the browser to finish layout, so it is read once per touch
  // (on "down") instead of on every move.
  function toInfo(e: PointerEvent, type: PointerInfo["type"]): PointerInfo {
    if (type === "down") {
      const r = canvas.getBoundingClientRect();
      rect = { left: r.left, top: r.top };
    }
    return { type, x: e.clientX - rect.left, y: e.clientY - rect.top, id: e.pointerId, t: performance.now() };
  }
  const onDown = (e: PointerEvent) => {
    sfx.unlock();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable */
    }
    e.preventDefault();
    if (!paused && cdLeft <= 0) game.pointer(toInfo(e, "down"));
  };
  const onMove = (e: PointerEvent) => {
    if (!paused && cdLeft <= 0) game.pointer(toInfo(e, "move"));
  };
  const onUp = (e: PointerEvent) => {
    if (!paused) game.pointer(toInfo(e, "up"));
  };
  const onCancel = (e: PointerEvent) => {
    if (!paused) game.pointer(toInfo(e, "cancel"));
  };
  const noMenu = (e: Event) => e.preventDefault();
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("contextmenu", noMenu);

  const onKey = (e: KeyboardEvent) => {
    if (paused || !game.key) return;
    if (cdLeft > 0 && e.type === "keydown") return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
    if (e.type === "keydown") sfx.unlock();
    if (game.key(e.code, e.type === "keydown")) e.preventDefault();
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);

  const onVisibility = () => {
    if (document.hidden && !paused) {
      handle.pause();
      opts.onAutoPause?.();
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  const handle: GameHandle = {
    pause() {
      paused = true;
      sfx.pauseMusic(true);
    },
    resume() {
      paused = false;
      sfx.pauseMusic(false);
      last = performance.now();
      winStart = 0;
      winFrames = winSum = winWork = 0;
      if (def.countdown && live) countdown(3, "เล่นต่อ");
    },
    setMuted(m: boolean) {
      sfx.setMuted(m);
    },
    get paused() {
      return paused;
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("contextmenu", noMenu);
      game.destroy?.();
      freeOwned(game, 0, new Set());
      sfx.destroy();
      canvas.removeEventListener("contextrestored", onRestored);
      canvas.width = canvas.height = 0; // iOS frees canvas memory only at GC unless the canvas is emptied
      canvas.remove();
    },
  };

  // Empties the closed game's own sprite canvases now. iOS frees a dropped canvas only at GC, so a
  // few games opened in a row could pass its canvas memory limit and draw blank or garbled.
  // Shared module caches treat an emptied canvas as missing and make it again.
  function freeOwned(o: unknown, depth: number, seen: Set<object>) {
    if (!o || typeof o !== "object" || depth > 3 || seen.has(o)) return;
    seen.add(o);
    if (o instanceof HTMLCanvasElement) {
      if (o !== canvas) o.width = o.height = 0;
      return;
    }
    if (o instanceof Node || o instanceof CanvasRenderingContext2D || ArrayBuffer.isView(o)) return;
    const vals = o instanceof Map ? Array.from(o.values()) : Array.isArray(o) ? o : Object.values(o);
    for (const v of vals) freeOwned(v, depth + 1, seen);
  }

  // Redraw once the Thai web fonts arrive, so the first frame is not drawn in a fallback font.
  const fonts = (document as any).fonts;
  if (fonts?.load) {
    // Load the Thai glyphs explicitly (a load without sample text fetches only the Latin part).
    const th = "ภาษาไทย";
    Promise.all(
      ['500 16px "NBPrompt"', '700 20px "NBPrompt"', '800 20px "NBPrompt"', '500 16px "NBSarabun"', '700 16px "NBSarabun"'].map(
        (f) => fonts.load(f, th).catch(() => [])
      )
    )
      .then(() => game.render())
      .catch(() => {});
  }

  return handle;
}
