"use client";

import Image from "next/image";
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { GRID, landCells, project } from "./world-grid";
import s from "./drafting.module.css";

const places = [
  { title: "Bombay", code: "BOM", lat: 19.076, lon: 72.878, note: "Where it began", image: "/mumbai.jpg", coordinates: "19°04′34″ N 72°52′40″ E" },
  { title: "Jersey City", code: "JYC", lat: 40.728, lon: -74.078, note: "Where I grew up", image: "/jersey.jpg", coordinates: "40°43′41″ N 74°04′41″ W" },
  { title: "Dallas", code: "DFW", lat: 32.777, lon: -96.797, note: "Where I am now", image: "/dallas.jpg", coordinates: "32°46′37″ N 96°47′49″ W" },
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Stable pseudo-random in [0, 1): the same print always gets the same jitter, on the server and the client. */
const seeded = (index: number, salt: number) => {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/* ───────────────────────── Place tooltip ───────────────────────── */

const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const PICTURE_W = 164, PICTURE_H = 102;

/** The photo as cover-cropped, levels-stretched luminance, one value per 1px dot. */
function luminance(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = PICTURE_W; canvas.height = PICTURE_H;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const { naturalWidth: width, naturalHeight: height } = image;
  const crop = Math.min(width / PICTURE_W, height / PICTURE_H);
  context.drawImage(image, (width - PICTURE_W * crop) / 2, (height - PICTURE_H * crop) / 2, PICTURE_W * crop, PICTURE_H * crop, 0, 0, PICTURE_W, PICTURE_H);
  const pixels = context.getImageData(0, 0, PICTURE_W, PICTURE_H).data;
  const values = new Float32Array(PICTURE_W * PICTURE_H);
  for (let i = 0; i < values.length; i++) values[i] = (pixels[i * 4] * .2126 + pixels[i * 4 + 1] * .7152 + pixels[i * 4 + 2] * .0722) / 255;
  // City photos are mostly mid-tones; stretching the 3rd–97th percentile keeps a 1-bit print from going flat.
  const sorted = Float32Array.from(values).sort();
  const low = sorted[Math.floor(sorted.length * .03)], high = sorted[Math.floor(sorted.length * .97)];
  for (let i = 0; i < values.length; i++) values[i] = clamp((values[i] - low) / Math.max(.05, high - low), 0, 1);
  return values;
}

export function GeoLabel({ place, placement = "above" }: { place: number; placement?: "above" | "below" }) {
  const city = places[place];
  const id = useId();
  const label = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const job = useRef({ frame: 0, clear: 0, tones: null as Float32Array | null });

  useEffect(() => {
    const current = job.current;
    return () => { cancelAnimationFrame(current.frame); window.clearTimeout(current.clear); };
  }, []);

  /** Prints the photo into the card as white 1px dots: ordered (Bayer) dither, revealed along a diagonal. */
  const print = () => {
    const sheet = canvas.current, image = label.current?.querySelector("img");
    if (!sheet || !image || reducedMotion()) return;
    window.clearTimeout(job.current.clear);
    cancelAnimationFrame(job.current.frame);
    const start = () => {
      const context = sheet.getContext("2d");
      job.current.tones ??= luminance(image);
      const tones = job.current.tones;
      if (!context || !tones) return;
      const dots = context.createImageData(PICTURE_W, PICTURE_H);
      sheet.dataset.printing = "";
      const begun = performance.now();
      const draw = (now: number) => {
        const progress = Math.min(1, (now - begun) / 520);
        for (let y = 0; y < PICTURE_H; y++) {
          for (let x = 0; x < PICTURE_W; x++) {
            const threshold = BAYER[(y & 7) * 8 + (x & 7)] / 64;
            const order = threshold * .65 + (x / PICTURE_W + y / PICTURE_H) / 2 * .35;
            const i = y * PICTURE_W + x, on = order < progress && tones[i] > threshold + 1 / 128;
            dots.data[i * 4] = dots.data[i * 4 + 1] = dots.data[i * 4 + 2] = 255;
            dots.data[i * 4 + 3] = on ? 255 : 0;
          }
        }
        context.putImageData(dots, 0, 0);
        if (progress < 1) job.current.frame = requestAnimationFrame(draw);
      };
      job.current.frame = requestAnimationFrame(draw);
    };
    if (image.complete && image.naturalWidth) start();
    else image.addEventListener("load", start, { once: true });
  };

  const unprint = () => {
    const node = label.current;
    if (!node || node.matches(":hover") || node.matches(":focus-visible")) return;
    cancelAnimationFrame(job.current.frame);
    // Wait out the card's fade so the photo underneath never flashes through.
    job.current.clear = window.setTimeout(() => {
      const sheet = canvas.current;
      if (!sheet) return;
      sheet.getContext("2d")?.clearRect(0, 0, PICTURE_W, PICTURE_H);
      delete sheet.dataset.printing;
    }, 160);
  };

  return <span ref={label} className={s.geo} data-placement={placement} tabIndex={0} aria-describedby={id}
    onPointerEnter={print} onPointerLeave={(event) => { if (event.pointerType !== "touch") unprint(); }}
    onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) print(); }} onBlur={unprint}>
    {city.title}
    <span className={s.geoCard} role="tooltip" id={id}>
      <span className={s.geoPicture}>
        <Image src={city.image} alt="" fill sizes="164px" />
        <canvas ref={canvas} width={PICTURE_W} height={PICTURE_H} aria-hidden="true" />
      </span>
      <span className={s.geoCoordinates}>{city.coordinates}</span>
    </span>
  </span>;
}

/* ───────────────────────── Polaroid board ───────────────────────── */

/**
 * Each print: its file's true pixel size, a spot in the 1481px-wide design frame, and a turn.
 * Spots are measured from the top-left of the text block. `band` prints are measured from its bottom instead, so the
 * lower row always clears the list; `gutter` prints are pinned to the column's left edge, because the 1004px column
 * does not scale with the frame and would otherwise slide under them as the window narrows.
 */
const photographs = [
  { src: "/me.jpg", caption: "somewhere in between", size: [700, 697], at: [22, 2], turn: -2.2, gutter: true },
  { src: "/dallas.jpg", caption: "for the time being", size: [1400, 933], at: [376, 22], turn: 1.6, band: true },
  { src: "/idris-ling.jpg", caption: "the best company", size: [900, 847], at: [1046, 112], turn: -1.4 },
  { src: "/jersey.jpg", caption: "a place called home", size: [835, 900], at: [1204, 12], turn: 2.2 },
  { src: "/hackutd2-drawer.jpg", caption: "lost in the pages", size: [1600, 1066], at: [178, 48], turn: -2.4, band: true },
  { src: "/utdallas.jpg", caption: "the next chapter", size: [900, 875], at: [14, 26], turn: -1.8, band: true },
  { src: "/mumbai.jpg", caption: "Bombay, always", size: [969, 1000], at: [66, 176], turn: 2.4, gutter: true },
  { src: "/sketch-card.jpg", caption: "one more page", size: [900, 744], at: [800, 24], turn: 2.6 },
  { src: "/cooking.jpg", caption: "made with love", size: [1200, 847], at: [1262, 222], turn: -2.4 },
  { src: "/poetry.png", caption: "a thought, on paper", size: [730, 780], at: [866, 180], turn: -2 },
  { src: "/sola-sahas-modal.jpg", caption: "an idea became a trip", size: [1200, 576], at: [566, 54], turn: -1.2, band: true },
  { src: "/cooking1-card.jpg", caption: "worth the detour", size: [900, 648], at: [826, 18], turn: 2.4, band: true },
  { src: "/films-card.jpg", caption: "one more rewatch", size: [900, 600], at: [962, 0], turn: 1.9 },
  { src: "/telora-sola.png", caption: "a room full of builders", size: [1179, 870], at: [1012, 62], turn: -2.8, band: true },
  { src: "/parkguard-modal.jpg", caption: "built with these people", size: [1100, 825], at: [1232, 30], turn: 1.8, band: true },
];
/** Two prints start on top of the stack; everything else stacks in order. */
const HEROES = [2, 10];
/** The design frame, and where the text column's left edge sits in it. */
const DESIGN_WIDTH = 1481, DESIGN_COLUMN = 238.5, WIDE = 1380;

type Spot = { x: number; y: number; w: number; h: number; border: number; strip: number; photo: number; turn: number; slant: number };
type Layout = { wide: boolean; width: number; height: number; shift: number; spots: Spot[] };

/** Height-driven print sizes: a landscape window is 144 units tall, a portrait one 204, each ±10%. */
function measurePrints(scale: number) {
  return photographs.map((photo, index) => {
    const portrait = photo.size[1] > photo.size[0];
    const photoHeight = (portrait ? 204 : 144) * scale * (.9 + seeded(index, 1) * .2);
    const border = 12 * scale, strip = border + 32 * scale;
    return { w: photoHeight * photo.size[0] / photo.size[1] + border * 2, h: photoHeight + border + strip, border, strip, photo: photoHeight };
  });
}

/** Places every print in board coordinates for a board `width` wide beside a text block `textHeight` tall starting at `textLeft`. */
function arrange(width: number, textLeft: number, textHeight: number, shift: number): Layout {
  const slant = (index: number) => (seeded(index, 5) * 2 - 1) * 1.5;
  if (width >= WIDE) {
    const k = width / DESIGN_WIDTH, sizes = measurePrints(k * .86), framed = measurePrints(.86);
    const spots = photographs.map((photo, index) => {
      // A gutter print's right edge keeps its design-frame distance from the column in plain pixels, so it covers the
      // same sliver of text at every width instead of more as prints grow.
      const x = photo.gutter ? Math.max(6, textLeft + photo.at[0] + framed[index].w - DESIGN_COLUMN - sizes[index].w) : photo.at[0] * k;
      return { ...sizes[index], x, y: photo.band ? textHeight + photo.at[1] * k : photo.at[1] * k, turn: photo.turn, slant: slant(index) };
    });
    return { wide: true, width, shift, spots, height: Math.ceil(Math.max(...spots.map((spot) => spot.y + spot.h)) + 56 * k) };
  }
  // The pile: three to a row, overlapping by about a fifth, scaled down only when three will not fit.
  const natural = measurePrints(.86);
  const average = natural.reduce((sum, size) => sum + size.w, 0) / natural.length;
  const sizes = measurePrints(.86 * clamp((width - 12) / (3 * average * .8), .5, 1));
  const pitch = Math.round(sizes.reduce((sum, size) => sum + size.h, 0) / sizes.length * .8);
  const spots = sizes.map((size, index) => {
    const row = Math.floor(index / 3), column = index % 3, first = row * 3, count = Math.min(3, sizes.length - first);
    const last = sizes[first + count - 1], right = width - 12 - last.w;
    const x = column === 0 ? 6 : column === count - 1 ? right : (6 + sizes[first].w + right) / 2 - size.w / 2;
    return {
      ...size,
      x: clamp(x + (seeded(index, 2) * 2 - 1) * 7, 0, width - size.w),
      y: Math.max(0, 8 + row * pitch + (seeded(index, 3) * 2 - 1) * 7),
      turn: (seeded(index, 4) * 2 - 1) * 6, slant: slant(index),
    };
  });
  return { wide: false, width, shift: 0, spots, height: Math.ceil(Math.max(...spots.map((spot) => spot.y + spot.h)) + 24) };
}

type Pair = [number, number];
type Print = {
  el: HTMLElement; spot: Spot; x: number; y: number; z: number;
  lift: number; liftTo: number; weight: number; weightTo: number; lit: number; litTo: number;
  tilt: Pair; spin: Pair; aim: Pair; light: Pair; drift: Pair; lightTo: Pair;
  hover: boolean; held: boolean; shoved: boolean; awake: boolean; release: number;
};

// Tilt spring: k 237.6 with a 7.5/s decay, so it rings at √(237.6 − 7.5²) ≈ 13.47 rad/s and settles with one soft overshoot.
const STIFFNESS = 237.6, DAMPING = 15;
const GLOSS_EASE = "cubic-bezier(.25,.6,.3,1)";

/**
 * The board's motion, kept outside React: pointer handlers write targets, one rAF loop runs only while
 * something is still moving, and each frame writes a transform and a few custom properties per active print.
 */
class Board {
  prints: Print[] = [];
  width = 0;
  height = 0;
  top = 0;
  frame = 0;
  last = 0;
  still = reducedMotion();
  sequence: { over: Print[]; timers: number[] } | null = null;
  drag: { print: Print; dx: number; dy: number } | null = null;
  touch: { print: Print; x: number; y: number; timer: number; held: boolean; moved: boolean; over: Print | null } | null = null;
  private motion = matchMedia("(prefers-reduced-motion: reduce)");
  private onMotion = (event: MediaQueryListEvent) => { this.still = event.matches; };
  // Scrolling has to be refused on touchmove itself, and only a non-passive native listener can do that.
  private onTouchMove = (event: TouchEvent) => { if (this.touch?.held) event.preventDefault(); };

  constructor(private wall: HTMLElement, private list: HTMLElement) {
    this.motion.addEventListener("change", this.onMotion);
    wall.addEventListener("touchmove", this.onTouchMove, { passive: false });
  }

  destroy() {
    this.settle();
    cancelAnimationFrame(this.frame);
    if (this.touch) window.clearTimeout(this.touch.timer);
    this.prints.forEach((print) => window.clearTimeout(print.release));
    this.motion.removeEventListener("change", this.onMotion);
    this.wall.removeEventListener("touchmove", this.onTouchMove);
  }

  sync(layout: Layout) {
    this.settle();
    this.drag = null;
    if (this.touch) window.clearTimeout(this.touch.timer);
    this.touch = null;
    const items = Array.from(this.list.children) as HTMLElement[];
    const count = layout.spots.length;
    this.width = layout.width; this.height = layout.height;
    this.top = Math.max(this.top, count * 2);
    this.prints = layout.spots.map((spot, index) => {
      const previous = this.prints[index];
      window.clearTimeout(previous?.release);
      const hero = HEROES.indexOf(index);
      const print: Print = {
        el: items[index], spot, x: spot.x, y: spot.y, z: previous?.z ?? (hero >= 0 ? count + 1 + hero : index + 1),
        lift: 0, liftTo: 0, weight: 0, weightTo: 0, lit: 0, litTo: 0,
        tilt: [0, 0], spin: [0, 0], aim: [0, 0], light: [50, 50], drift: [0, 0], lightTo: [50, 50],
        hover: false, held: false, shoved: false, awake: false, release: 0,
      };
      print.el.style.translate = "";
      print.el.style.pointerEvents = "";
      delete print.el.dataset.held;
      this.place(print);
      this.paint(print);
      return print;
    });
  }

  place(print: Print) {
    print.el.style.left = `${print.x}px`;
    print.el.style.top = `${print.y}px`;
    print.el.style.zIndex = String(print.z);
  }

  /* Hover: lift, tilt toward the pointer, and raise, shoving aside whatever lies on top first. */

  enter(index: number, event: ReactPointerEvent) {
    const print = this.prints[index];
    if (!print || event.pointerType === "touch" || this.drag) return;
    print.hover = true;
    this.aimAt(print, event.clientX, event.clientY);
    print.liftTo = .55; print.weightTo = 1; print.litTo = 1;
    this.gloss(print);
    this.wake(print);
    this.raise(print);
  }

  leave(index: number, event: ReactPointerEvent) {
    const print = this.prints[index];
    if (!print || event.pointerType === "touch" || this.drag?.print === print) return;
    print.hover = false;
    this.rest(print);
  }

  move(index: number, event: ReactPointerEvent) {
    if (event.pointerType === "touch") { this.touchMove(event); return; }
    const print = this.prints[index];
    if (!print) return;
    if (this.drag?.print === print) {
      const box = this.wall.getBoundingClientRect();
      print.x = clamp(event.clientX - box.left - this.drag.dx, 0, this.width - print.spot.w);
      print.y = clamp(event.clientY - box.top - this.drag.dy, 0, this.height - print.spot.h);
      this.place(print);
    }
    if (print.hover || print.held) { this.aimAt(print, event.clientX, event.clientY); this.wake(print); }
  }

  /** Pointer position on the card, in the card's own (unrotated) frame: tilt target and light position. */
  aimAt(print: Print, clientX: number, clientY: number) {
    const box = this.wall.getBoundingClientRect(), { w, h, turn } = print.spot;
    const dx = clientX - box.left - print.x - w / 2, dy = clientY - box.top - print.y - h / 2;
    const angle = -turn * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    const u = (dx * cos - dy * sin) / w, v = (dx * sin + dy * cos) / h;
    print.aim = [clamp(u * 2, -1.8, 1.8), clamp(v * 2, -1.8, 1.8)];
    print.lightTo = [clamp(u + .5, 0, 1) * 100, clamp(v + .5, 0, 1) * 100];
  }

  rest(print: Print) {
    print.aim = print.shoved ? print.aim : [0, 0];
    print.lightTo = [50, 50];
    print.liftTo = 0; print.litTo = 0;
    print.weightTo = print.shoved ? 1 : 0;
    this.wake(print);
  }

  bounds(print: Print, scale: number) {
    const { w, h, turn } = print.spot, angle = Math.abs(turn * Math.PI / 180);
    const width = (w * Math.cos(angle) + h * Math.sin(angle)) * scale, height = (w * Math.sin(angle) + h * Math.cos(angle)) * scale;
    const x = print.x + w / 2, y = print.y + h / 2;
    return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
  }

  raise(print: Print) {
    this.settle();
    const area = this.bounds(print, 1.06);
    const over = this.still ? [] : this.prints.filter((other) => {
      if (other === print || other.z < print.z) return false;
      const box = this.bounds(other, 1);
      return box.left < area.right && box.right > area.left && box.top < area.bottom && box.bottom > area.top;
    }).sort((a, b) => b.z - a.z);
    if (!over.length) { this.toTop(print); return; }
    const timers: number[] = [];
    const later = (delay: number, run: () => void) => timers.push(window.setTimeout(run, delay));
    over.forEach((other, index) => later(index * 90, () => this.shove(other, area)));
    const up = (over.length - 1) * 90 + 220;
    later(up, () => this.toTop(print));
    [...over].reverse().forEach((other, index) => later(up + 140 + index * 90, () => this.unshove(other)));
    later(up + 140 + (over.length - 1) * 90, () => { this.sequence = null; });
    this.sequence = { over, timers };
  }

  /** Ends a raise in progress: anything still pushed aside slides home now. */
  settle() {
    if (!this.sequence) return;
    this.sequence.timers.forEach((timer) => window.clearTimeout(timer));
    this.sequence.over.forEach((other) => { if (other.shoved) this.unshove(other); });
    this.sequence = null;
  }

  shove(print: Print, area: ReturnType<Board["bounds"]>) {
    const box = this.bounds(print, 1);
    const across = Math.min(area.right, box.right) - Math.max(area.left, box.left);
    const down = Math.min(area.bottom, box.bottom) - Math.max(area.top, box.top);
    if (across <= 0 || down <= 0) return;
    const sideways = across < down;
    const sign = sideways ? Math.sign(box.left + box.right - area.left - area.right) || 1 : Math.sign(box.top + box.bottom - area.top - area.bottom) || 1;
    window.clearTimeout(print.release);
    print.shoved = true;
    print.el.style.translate = sideways ? `${sign * (across + 10)}px 0` : `0 ${sign * (down + 10)}px`;
    print.el.style.pointerEvents = "none";
    // The edge nearest the rising print lifts, so the shoved one leans away from it.
    print.aim = sideways ? [-sign * .6, 0] : [0, -sign * .6];
    print.weightTo = 1;
    this.wake(print);
  }

  unshove(print: Print) {
    print.el.style.translate = "";
    window.clearTimeout(print.release);
    print.release = window.setTimeout(() => {
      print.shoved = false;
      print.el.style.pointerEvents = "";
      if (!print.hover && !print.held) { print.aim = [0, 0]; print.weightTo = 0; }
      this.wake(print);
    }, 240);
  }

  toTop(print: Print) {
    print.z = ++this.top;
    print.el.style.zIndex = String(print.z);
  }

  gloss(print: Print) {
    const sweep = print.el.querySelector<HTMLElement>(`.${s.gloss}`);
    if (!sweep || this.still || !matchMedia("(hover: hover)").matches) return;
    sweep.animate([
      { offset: 0, opacity: 0, backgroundPosition: "130% 0", easing: GLOSS_EASE },
      { offset: .12, opacity: 1, easing: GLOSS_EASE },
      { offset: .85, opacity: 1, easing: GLOSS_EASE },
      { offset: 1, opacity: 0, backgroundPosition: "-130% 0" },
    ], { duration: 1100 });
  }

  /* Drag: picked up at once, follows the pointer, stays where it is dropped. */

  down(index: number, event: ReactPointerEvent) {
    const print = this.prints[index];
    if (!print) return;
    if (event.pointerType === "touch") { this.touchDown(print, event); return; }
    if (event.button !== 0) return;
    event.preventDefault();
    this.settle();
    this.toTop(print);
    const box = this.wall.getBoundingClientRect();
    this.drag = { print, dx: event.clientX - box.left - print.x, dy: event.clientY - box.top - print.y };
    print.el.setPointerCapture(event.pointerId);
    print.held = true;
    print.el.dataset.held = "";
    print.liftTo = 1; print.weightTo = 1; print.litTo = 1;
    this.aimAt(print, event.clientX, event.clientY);
    this.wake(print);
  }

  up(event: ReactPointerEvent, cancelled = false) {
    if (event.pointerType === "touch") { this.touchUp(cancelled); return; }
    const print = this.drag?.print;
    if (!print) return;
    this.drag = null;
    print.held = false;
    delete print.el.dataset.held;
    if (print.hover) { print.liftTo = .55; this.wake(print); } else this.rest(print);
  }

  /* Touch: a tap raises; a long press picks the print up, and sliding the finger then raises each print it crosses. */

  touchDown(print: Print, event: ReactPointerEvent) {
    if (this.touch) window.clearTimeout(this.touch.timer);
    this.touch = { print, x: event.clientX, y: event.clientY, held: false, moved: false, over: null, timer: window.setTimeout(() => this.pickUp(), 320) };
  }

  pickUp() {
    const touch = this.touch;
    if (!touch) return;
    touch.held = true;
    navigator.vibrate?.(8);
    this.settle();
    this.toTop(touch.print);
    touch.print.held = true;
    touch.print.el.dataset.held = "";
    touch.print.liftTo = 1;
    this.wake(touch.print);
  }

  touchMove(event: ReactPointerEvent) {
    const touch = this.touch;
    if (!touch) return;
    if (!touch.held) {
      if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 8) { touch.moved = true; window.clearTimeout(touch.timer); }
      return;
    }
    const top = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-print]");
    const over = top && top !== touch.print.el ? this.prints.find((print) => print.el === top) ?? null : null;
    if (over === touch.over) return;
    if (touch.over) { touch.over.liftTo = 0; this.wake(touch.over); }
    touch.over = over;
    if (over) { this.toTop(over); over.liftTo = .55; this.wake(over); }
  }

  touchUp(cancelled: boolean) {
    const touch = this.touch;
    if (!touch) return;
    window.clearTimeout(touch.timer);
    this.touch = null;
    const { print } = touch;
    if (touch.held) {
      print.held = false;
      delete print.el.dataset.held;
      this.rest(print);
      if (touch.over) { touch.over.liftTo = 0; this.wake(touch.over); }
    } else if (!cancelled && !touch.moved) {
      this.settle();
      this.toTop(print);
      // A brief lift so the tap reads as a touch on paper, not just a re-stack.
      print.liftTo = .4;
      this.wake(print);
      window.setTimeout(() => { if (!print.held) { print.liftTo = 0; this.wake(print); } }, 160);
    }
  }

  touchActive() { return Boolean(this.touch); }

  /* Keyboard: focus raises and lifts; arrow keys nudge. */

  focus(index: number, node: HTMLElement) {
    const print = this.prints[index];
    if (!print || !node.matches(":focus-visible")) return;
    print.liftTo = .55;
    this.wake(print);
    this.raise(print);
  }

  blur(index: number) {
    const print = this.prints[index];
    if (print && !print.hover && !print.held) { print.liftTo = 0; this.wake(print); }
  }

  key(index: number, event: ReactKeyboardEvent) {
    const print = this.prints[index];
    const step = event.shiftKey ? 32 : 8;
    const delta = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, Pair>)[event.key];
    if (!print || !delta) return;
    event.preventDefault();
    print.x = clamp(print.x + delta[0], 0, this.width - print.spot.w);
    print.y = clamp(print.y + delta[1], 0, this.height - print.spot.h);
    this.place(print);
  }

  /* The loop */

  wake(print: Print) {
    if (this.still) {
      // Reduced motion: no lift, tilt or light. Only stacking and position ever change.
      Object.assign(print, { lift: 0, liftTo: 0, weight: 0, weightTo: 0, lit: 0, litTo: 0, tilt: [0, 0], spin: [0, 0], aim: [0, 0] });
      this.paint(print);
      return;
    }
    print.awake = true;
    if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); }
  }

  tick = (now: number) => {
    const dt = clamp((now - this.last) / 1000, 0, .05);
    this.last = now;
    let moving = false;
    for (const print of this.prints) {
      if (!print.awake) continue;
      print.awake = this.step(print, dt);
      this.paint(print);
      moving ||= print.awake;
    }
    this.frame = moving ? requestAnimationFrame(this.tick) : 0;
  };

  step(print: Print, dt: number) {
    const toward = (value: number, target: number) => target + (value - target) * Math.exp(-dt / (target > value ? .18 : .26));
    print.lift = toward(print.lift, print.liftTo);
    print.weight = toward(print.weight, print.weightTo);
    print.lit = toward(print.lit, print.litTo);
    const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
    for (let n = 0; n < steps; n++) {
      for (const axis of [0, 1]) {
        print.spin[axis] += (STIFFNESS * (print.aim[axis] - print.tilt[axis]) - DAMPING * print.spin[axis]) * h;
        print.tilt[axis] += print.spin[axis] * h;
      }
    }
    // Light: a critically damped spring (response .4s on the card, .8s on the way home), solved exactly per frame.
    const omega = 2 * Math.PI / (print.hover || print.held ? .4 : .8), decay = Math.exp(-omega * dt);
    for (const axis of [0, 1]) {
      const offset = print.light[axis] - print.lightTo[axis], carry = (print.drift[axis] + omega * offset) * dt;
      print.drift[axis] = (print.drift[axis] - omega * carry) * decay;
      print.light[axis] = print.lightTo[axis] + (offset + carry) * decay;
    }
    const settled = [print.lift - print.liftTo, print.weight - print.weightTo, print.lit - print.litTo, print.tilt[0] - print.aim[0], print.tilt[1] - print.aim[1], print.spin[0], print.spin[1]].every((gap) => Math.abs(gap) < 1e-3)
      && [print.light[0] - print.lightTo[0], print.light[1] - print.lightTo[1], print.drift[0], print.drift[1]].every((gap) => Math.abs(gap) < .05);
    if (!settled) return true;
    Object.assign(print, { lift: print.liftTo, weight: print.weightTo, lit: print.litTo, tilt: [...print.aim], spin: [0, 0], light: [...print.lightTo], drift: [0, 0] });
    return false;
  }

  paint(print: Print) {
    const { el, lift, weight, tilt, light } = print;
    el.style.transform = `perspective(800px) rotate(${(print.spot.turn * (1 - .5 * lift)).toFixed(3)}deg) rotateX(${(tilt[1] * 10 * weight).toFixed(3)}deg) rotateY(${(-tilt[0] * 10 * weight).toFixed(3)}deg) scale(${(1 + .06 * lift).toFixed(4)})`;
    el.style.setProperty("--l", lift.toFixed(4));
    el.style.setProperty("--mx", `${light[0].toFixed(2)}%`);
    el.style.setProperty("--my", `${light[1].toFixed(2)}%`);
    // The shade gradient runs away from the light.
    el.style.setProperty("--shade", `${(Math.atan2(light[0] - 50, 50 - light[1]) * 180 / Math.PI + 180).toFixed(1)}deg`);
    el.style.setProperty("--shaded", (Math.min(1, Math.hypot(tilt[0], tilt[1])) * print.lit * weight).toFixed(4));
  }
}

/** Shrinks long captions to fit their strip instead of clipping them. */
function fitCaptions(list: HTMLElement) {
  list.querySelectorAll<HTMLElement>(`.${s.caption}`).forEach((caption) => {
    const text = caption.firstElementChild as HTMLElement | null;
    if (!text) return;
    const room = caption.clientWidth - 18;
    caption.style.setProperty("--fit", String(clamp(room / Math.max(1, text.offsetWidth), .3, 1)));
  });
}

/** The personal board: prints around and below the list. Hover lifts a print to the top; drag moves it. */
export function PhotoWall() {
  const wall = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const board = useRef<Board | null>(null);
  const hint = useId();
  const [layout, setLayout] = useState<Layout | null>(null);

  useLayoutEffect(() => {
    const node = wall.current, parent = node?.parentElement;
    if (!node || !parent) return;
    let inputs = "";
    // Offsets rather than bounding boxes: the heading's reveal transform must not move the board.
    const measure = () => {
      const first = parent.firstElementChild as HTMLElement | null, last = node.previousElementSibling as HTMLElement | null;
      if (!first || !last || first === node) return;
      const width = Math.min(node.clientWidth, document.documentElement.clientWidth);
      const natural = node.offsetTop - (parseFloat(node.style.marginTop) || 0);
      const textHeight = last.offsetTop + last.offsetHeight - first.offsetTop;
      const shift = first.offsetTop - natural;
      const textLeft = first.getBoundingClientRect().left - node.getBoundingClientRect().left;
      // The board's own height feeds back into the parent's size; only a real change re-deals the prints.
      const next = `${width} ${textLeft} ${textHeight} ${shift}`;
      if (next === inputs) return;
      inputs = next;
      setLayout(arrange(width, textLeft, textHeight, shift));
    };
    // The column stops growing at 1004px, so the full-bleed board itself is what reports a wider window.
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const node = wall.current, items = list.current;
    if (!node || !items) return;
    const engine = new Board(node, items);
    board.current = engine;
    return () => { engine.destroy(); board.current = null; };
  }, []);

  useLayoutEffect(() => {
    const items = list.current;
    if (!layout || !items) return;
    board.current?.sync(layout);
    fitCaptions(items);
    let live = true;
    void document.fonts?.ready.then(() => { if (live) fitCaptions(items); });
    return () => { live = false; };
  }, [layout]);

  return <div ref={wall} className={s.photoWall} data-bleed="" style={{ height: layout?.height ?? 0, marginTop: layout?.wide ? layout.shift : 0 }}>
    <ul ref={list} className={s.prints} aria-label="Photographs, off the clock" aria-describedby={hint}>
      {layout?.spots.map((spot, index) => {
        const photo = photographs[index];
        return <li key={photo.src} className={s.print} data-print="" tabIndex={0}
          style={{ width: spot.w, height: spot.h, "--border": `${spot.border}px`, "--strip": `${spot.strip}px`, "--photo": `${spot.photo}px`, "--slant": `${spot.slant.toFixed(2)}deg` } as CSSProperties}
          onPointerEnter={(event) => board.current?.enter(index, event)}
          onPointerLeave={(event) => board.current?.leave(index, event)}
          onPointerMove={(event) => board.current?.move(index, event)}
          onPointerDown={(event) => board.current?.down(index, event)}
          onPointerUp={(event) => board.current?.up(event)}
          onPointerCancel={(event) => board.current?.up(event, true)}
          onContextMenu={(event) => { if (board.current?.touchActive()) event.preventDefault(); }}
          onFocus={(event) => board.current?.focus(index, event.currentTarget)}
          onBlur={() => board.current?.blur(index)}
          onKeyDown={(event) => board.current?.key(index, event)}>
          <span className={s.halo} aria-hidden="true" />
          <span className={s.paper}>
            <span className={s.window}><Image src={photo.src} alt={`Photo: ${photo.caption}`} fill sizes="(min-width: 1700px) 360px, 280px" draggable={false} /></span>
            <span className={s.caption} aria-hidden="true"><span>{photo.caption}</span></span>
            <span className={s.sheen} aria-hidden="true" />
            <span className={s.gloss} aria-hidden="true" />
          </span>
        </li>;
      })}
    </ul>
    <p id={hint} hidden>Each print can be dragged. With the keyboard, focus a print and use the arrow keys to move it.</p>
  </div>;
}

/* ───────────────────────── Places map ───────────────────────── */

/** Where the sun is overhead right now (NOAA's low-precision solar position, good to a fraction of a degree). */
function subsolar(time: number) {
  const date = new Date(time);
  const day = (time - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86_400_000;
  const g = 2 * Math.PI / 365 * (day - .5);
  const equation = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const declination = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  return { declination, longitude: -15 * (hours - 12 + equation / 60) * Math.PI / 180 };
}

/** One character per land cell: "1" where the sun is below the horizon. */
function nightMask(time: number) {
  const sun = subsolar(time), toRadians = Math.PI / 180;
  return landCells.map((cell) => {
    const lat = cell.lat * toRadians;
    return Math.sin(lat) * Math.sin(sun.declination) + Math.cos(lat) * Math.cos(sun.declination) * Math.cos(cell.lon * toRadians - sun.longitude) < 0 ? "1" : "0";
  }).join("");
}

const Land = memo(function Land({ night }: { night: string }) {
  return <g className={s.land}>{landCells.map((cell, index) => <rect key={index} x={cell.col + .28} y={cell.row + .28} width=".44" height=".44" data-night={night[index] === "1" ? "" : undefined} />)}</g>;
});

const MERIDIANS = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150];
const HOUR_LONGITUDES = [-180, -90, 0, 90];
const EQUATOR = project(0, 0).y, CANCER = project(23.44, 0).y, CAPRICORN = project(-23.44, 0).y;
// 2 000 km as a share of the map's width at the equator, where a Miller map is true to scale.
const SCALE_BAR = 2000 / (2 * Math.PI * 6378.137) * 100;
const westToEast = [...places].sort((a, b) => a.lon - b.lon);

export function PlacesMap() {
  const root = useRef<HTMLDivElement>(null);
  const swap = useRef(0);
  const [view, setView] = useState<"all" | "now">("all");
  const [markers, setMarkers] = useState<{ view: "all" | "now"; leaving: boolean; round: number }>({ view: "all", leaving: false, round: 0 });
  const [selected, setSelected] = useState(2);
  const [seen, setSeen] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNow(Date.now());
    const first = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 20_000);
    const node = root.current;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setSeen(true); observer.disconnect(); } }, { threshold: .25 });
    if (node) observer.observe(node);
    return () => { window.clearTimeout(first); window.clearInterval(timer); window.clearTimeout(swap.current); observer.disconnect(); };
  }, []);

  const night = useMemo(() => now === null ? "" : nightMask(now), [now]);
  const hours = now === null ? null : HOUR_LONGITUDES.map((lon) => {
    const date = new Date(now);
    const hour = Math.floor((((date.getUTCHours() + date.getUTCMinutes() / 60 + lon / 15) % 24) + 24) % 24);
    return `${String(hour).padStart(2, "0")}:00`;
  });

  const choose = (next: "all" | "now") => {
    if (next === view) return;
    setView(next);
    if (next === "now") setSelected(2);
    // The current markers fold away first; the new set unfolds once they have gone.
    setMarkers((current) => ({ ...current, leaving: true }));
    window.clearTimeout(swap.current);
    swap.current = window.setTimeout(() => setMarkers((current) => ({ view: next, leaving: false, round: current.round + 1 })), 500);
  };

  const visible = (view === "now" ? [places[2]] : places);
  const pinned = westToEast.filter((city) => markers.view === "all" || city.code === "DFW");

  return <div ref={root} className={s.placesMap} data-seen={seen || undefined}>
    <div className={s.mapHeader}>
      <p className={s.mapCaption}>Places that shaped me.</p>
      <div className={s.pills} role="group" aria-label="Places shown">
        <button type="button" aria-pressed={view === "all"} onClick={() => choose("all")}>All places</button>
        <button type="button" aria-pressed={view === "now"} onClick={() => choose("now")}>Now</button>
      </div>
    </div>
    <p className={s.mapNote} aria-live="polite">{places[selected].title} · {places[selected].note}</p>
    <div className={s.mapPlate}>
      <svg viewBox={`0 0 ${GRID.cols} ${GRID.rows}`} role="img" aria-label="Dot map of the world marking Bombay, Jersey City and Dallas, with the land currently in night shaded blue">
        <g className={s.graticule}>
          {MERIDIANS.map((lon) => { const x = (lon + 180) / 360 * GRID.cols; return <line key={lon} x1={x} x2={x} y1="0" y2={GRID.rows} />; })}
          <line x1="0" x2={GRID.cols} y1={CANCER} y2={CANCER} strokeDasharray=".8 .8" />
          <line x1="0" x2={GRID.cols} y1={CAPRICORN} y2={CAPRICORN} strokeDasharray=".8 .8" />
          <line className={s.equator} x1="0" x2={GRID.cols} y1={EQUATOR} y2={EQUATOR} />
        </g>
        <Land night={night} />
      </svg>
      {pinned.map((city, order) => {
        const index = places.indexOf(city), point = project(city.lat, city.lon);
        return <button key={`${markers.round}-${city.code}`} type="button" className={s.marker} data-now={city.code === "DFW" || undefined} data-leaving={markers.leaving || undefined}
          aria-pressed={selected === index} aria-label={`${city.title}: ${city.note}`}
          style={{ left: `${point.x / GRID.cols * 100}%`, top: `${point.y / GRID.rows * 100}%`, "--in": `${Math.floor((city.lon + 180) / 20) * 18}ms`, "--out": `${order * 14}ms` } as CSSProperties}
          onClick={() => setSelected(index)}>
          <span className={s.markerBody} aria-hidden="true">
            {city.code === "DFW" && <><i className={s.pulse} /><i className={s.pulse} /><i className={s.ring} /></>}
            <i className={s.markerDot} />
          </span>
          <span className={s.markerTip} aria-hidden="true">{city.title}</span>
        </button>;
      })}
      <div className={s.hourRule} aria-hidden="true">
        {HOUR_LONGITUDES.map((lon, index) => <span key={lon} style={{ left: `${(lon + 180) / 360 * 100}%` }}>{hours?.[index] ?? "--:00"}</span>)}
      </div>
      <div className={s.scaleBar} aria-hidden="true">
        <svg style={{ width: `${SCALE_BAR}%` }} height="5"><line x1="0" x2="100%" y1="4.5" y2="4.5" /><line x1="0" x2="0" y1="1" y2="5" /><line x1="100%" x2="100%" y1="1" y2="5" /></svg>
        <span>2 000 km at the equator</span>
      </div>
    </div>
    <ul className={s.register}>
      {visible.map((city, order) => {
        const index = places.indexOf(city);
        return <li key={`${view}-${city.code}`} style={{ "--row": `${order * 34}ms` } as CSSProperties}>
          <button type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
            <span className={s.code}>{city.code}</span><span className={s.name}>{city.title}</span><i className={s.leader} aria-hidden="true" /><span className={s.placeNote}>{city.note}</span>
          </button>
        </li>;
      })}
    </ul>
  </div>;
}
