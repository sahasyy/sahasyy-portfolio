"use client";

import Image from "next/image";
import { ThinkingOrb } from "thinking-orbs";
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { DOT, GRID, landAt, landCells, project, unproject } from "./world-grid";
import { Tick } from "./Feel";
import Glide from "./Glide";
import s from "./drafting.module.css";

export type Code = "NAG" | "BOM" | "JYC" | "RDU" | "GAI" | "CHI" | "DFW";
type Place = { title: string; code: Code; lat: number; lon: number; note: string; image?: string; coordinates: string };

/** Every place I've lived, in the order I first got there. Places without a photo print a locator map instead. */
const places: readonly Place[] = [
  { title: "Nagpur", code: "NAG", lat: 21.146, lon: 79.088, note: "Where I was born", coordinates: "21°08′45″ N 79°05′18″ E" },
  { title: "Bombay", code: "BOM", lat: 19.076, lon: 72.878, note: "Home between moves", image: "/mumbai.jpg", coordinates: "19°04′34″ N 72°52′40″ E" },
  { title: "Jersey City", code: "JYC", lat: 40.728, lon: -74.078, note: "First stop in the US", image: "/jersey.jpg", coordinates: "40°43′41″ N 74°04′41″ W" },
  { title: "Raleigh", code: "RDU", lat: 35.78, lon: -78.638, note: "North Carolina years", coordinates: "35°46′47″ N 78°38′18″ W" },
  { title: "Gaithersburg", code: "GAI", lat: 39.143, lon: -77.201, note: "Maryland years", coordinates: "39°08′36″ N 77°12′05″ W" },
  { title: "Chicago", code: "CHI", lat: 41.878, lon: -87.63, note: "Illinois years", image: "/city-chicago.png", coordinates: "41°52′41″ N 87°37′47″ W" },
  { title: "Dallas", code: "DFW", lat: 32.777, lon: -96.797, note: "Where I am now", image: "/dallas.jpg", coordinates: "32°46′37″ N 96°47′49″ W" },
];
const byCode = (code: Code) => places.find((city) => city.code === code)!;
/** The whole route, every move in order. The returns to India were to Bombay. */
const JOURNEY: Code[] = ["NAG", "BOM", "JYC", "BOM", "RDU", "BOM", "GAI", "CHI", "BOM", "DFW"];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = () => matchMedia("(hover: hover)").matches;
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
  // Scale the whole image over the card rather than cutting a source rectangle: a srcset image reports its natural
  // size in CSS pixels, but a source rectangle is read in the file's own pixels, which would crop the wrong corner.
  const { naturalWidth: width, naturalHeight: height } = image;
  const scale = Math.max(PICTURE_W / width, PICTURE_H / height);
  context.drawImage(image, (PICTURE_W - width * scale) / 2, (PICTURE_H - height * scale) / 2, width * scale, height * scale);
  const pixels = context.getImageData(0, 0, PICTURE_W, PICTURE_H).data;
  const values = new Float32Array(PICTURE_W * PICTURE_H);
  for (let i = 0; i < values.length; i++) values[i] = (pixels[i * 4] * .2126 + pixels[i * 4 + 1] * .7152 + pixels[i * 4 + 2] * .0722) / 255;
  // City photos are mostly mid-tones; stretching the 3rd–97th percentile keeps a 1-bit print from going flat.
  const sorted = Float32Array.from(values).sort();
  const low = sorted[Math.floor(sorted.length * .03)], high = sorted[Math.floor(sorted.length * .97)];
  for (let i = 0; i < values.length; i++) values[i] = clamp((values[i] - low) / Math.max(.05, high - low), 0, 1);
  return values;
}

const smooth = (edge0: number, edge1: number, value: number) => { const t = clamp((value - edge0) / (edge1 - edge0), 0, 1); return t * t * (3 - 2 * t); };

/** For a place without a photo: a locator cut from the map's own land data, centred on the place, coast drawn brighter. */
function locator(city: Place) {
  const centre = project(city.lat, city.lon), scale = 7; // px per grid cell
  const values = new Float32Array(PICTURE_W * PICTURE_H);
  for (let y = 0; y < PICTURE_H; y++) {
    for (let x = 0; x < PICTURE_W; x++) {
      const dx = x + .5 - PICTURE_W / 2, dy = y + .5 - PICTURE_H / 2;
      const land = landAt(centre.x + dx / scale, centre.y + dy / scale), shore = smooth(.3, .7, land);
      const distance = Math.hypot(dx, dy);
      const mark = distance < 3.2 ? 1 : Math.abs(distance - 11) < .8 ? .85 : 0;
      values[y * PICTURE_W + x] = Math.max(mark, .05 + shore * .36 + (1 - Math.abs(2 * shore - 1)) * .34);
    }
  }
  return values;
}

export function GeoLabel({ place, placement = "above" }: { place: Code; placement?: "above" | "below" }) {
  const city = byCode(place);
  const id = useId();
  const label = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const job = useRef({ frame: 0, clear: 0, tones: null as Float32Array | null });
  const shut = useRef<(() => void) | null>(null);

  useEffect(() => {
    const current = job.current;
    return () => { shut.current?.(); cancelAnimationFrame(current.frame); window.clearTimeout(current.clear); };
  }, []);

  /** Prints the photo (or the locator) into the card as white 1px dots: ordered (Bayer) dither, revealed along a diagonal. */
  const print = () => {
    const sheet = canvas.current, image = city.image ? label.current?.querySelector("img") : null;
    // A photo already shows under the canvas, so reduced motion simply skips the print; a locator prints at once.
    if (!sheet || (city.image && (!image || reducedMotion()))) return;
    window.clearTimeout(job.current.clear);
    cancelAnimationFrame(job.current.frame);
    const start = () => {
      const context = sheet.getContext("2d");
      job.current.tones ??= image ? luminance(image) : locator(city);
      const tones = job.current.tones;
      if (!context || !tones) return;
      const dots = context.createImageData(PICTURE_W, PICTURE_H);
      sheet.dataset.printing = "";
      const begun = performance.now(), instant = reducedMotion();
      const draw = (now: number) => {
        const progress = instant ? 1 : Math.min(1, (now - begun) / 520);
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
      if (instant) draw(begun);
      else job.current.frame = requestAnimationFrame(draw);
    };
    if (!image || (image.complete && image.naturalWidth)) start();
    else image.addEventListener("load", start, { once: true });
  };

  /** Near a screen edge the card slides inwards to stay whole; its pencil tick stays on the word. */
  const fit = () => {
    const node = label.current, card = node?.querySelector<HTMLElement>(`.${s.geoCard}`);
    if (!node || !card) return;
    // Worked out from the word: the card itself may still be on its way to where it was moved the last time.
    const word = node.getBoundingClientRect(), half = card.offsetWidth / 2, middle = word.left + word.width / 2, width = document.documentElement.clientWidth, margin = 8;
    const nudge = Math.max(margin - (middle - half), Math.min(0, width - margin - (middle + half)));
    card.style.setProperty("--nudge", `${Math.round(nudge)}px`);
  };

  const unprint = () => {
    const node = label.current;
    if (!node || node.matches("[data-open], :focus-visible") || (canHover() && node.matches(":hover"))) return;
    cancelAnimationFrame(job.current.frame);
    // Wait out the card's fade so the photo underneath never flashes through.
    job.current.clear = window.setTimeout(() => {
      const sheet = canvas.current;
      if (!sheet) return;
      sheet.getContext("2d")?.clearRect(0, 0, PICTURE_W, PICTURE_H);
      delete sheet.dataset.printing;
    }, 160);
  };

  /** With a finger there is no pointing at a word without pressing it: a press opens its card, and the next one, there or anywhere else, shuts it. */
  const press = () => {
    const node = label.current;
    if (!node || canHover()) return;
    if (node.hasAttribute("data-open")) { shut.current?.(); return; }
    const away = ({ target }: PointerEvent) => { if (!node.contains(target as Node)) shut.current?.(); };
    shut.current = () => { shut.current = null; removeEventListener("pointerdown", away, true); delete node.dataset.open; unprint(); };
    node.dataset.open = ""; fit(); print();
    addEventListener("pointerdown", away, true);
  };

  return <span ref={label} className={s.geo} data-placement={placement} data-tap="quiet" tabIndex={0} aria-describedby={id} onClick={press}
    onPointerEnter={(event) => { if (event.pointerType !== "touch") { fit(); print(); } }} onPointerLeave={(event) => { if (event.pointerType !== "touch") unprint(); }}
    onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) { fit(); print(); } }} onBlur={unprint}>
    {city.title}
    <span className={s.geoCard} role="tooltip" id={id}>
      <span className={s.geoPicture}>
        {city.image && <Image src={city.image} alt="" fill sizes="164px" />}
        <canvas ref={canvas} width={PICTURE_W} height={PICTURE_H} aria-hidden="true" />
      </span>
      <span className={s.geoCoordinates}>{city.coordinates}</span>
    </span>
    <Tick />
  </span>;
}

/* ───────────────────────── Polaroid board ───────────────────────── */

/** Each print: its file's true pixel size, its caption, and a turn. */
const photographs = [
  { src: "/mumbai.jpg", caption: "Bombay, little me", alt: "Sahas as a child on a street in Bombay", turn: -5, cut: "stamp", mark: "BOM" },
  { src: "/dallas.jpg", caption: "for the time being", alt: "Sahas in Dallas, under a red neon sign", turn: 3, cut: "film" },
  { src: "/idris-ling.jpg", caption: "Idris + Ling", alt: "Idris and Ling, two dogs asleep nose to nose", turn: -3, cut: "tape" },
  { src: "/sketch-card.jpg", caption: "tiger in pencil", alt: "My tiger drawing with the pencil still on the page", turn: 5, cut: "sketch" },
  { src: "/hackutd2-drawer.jpg", caption: "Lost in the Pages", alt: "With friends at HackUTD, in front of the Lost in the Pages sign", turn: 4, cut: "tape" },
  { src: "/cooking1-card.jpg", caption: "worth the detour", alt: "A close-up of a meal at the table", turn: -4, cut: "stamp", mark: "10/10" },
  { src: "/jersey.jpg", caption: "Jersey City", alt: "A childhood snapshot of me in Jersey City", turn: 5, cut: "plain" },
  { src: "/utdallas.jpg", caption: "my tie matched!", alt: "My orange tie, first-place trophy and orange fingerspelling research poster at UT Dallas", turn: -3, cut: "tape" },
  { src: "/poetry.png", caption: "Nocturne", alt: "A page from my poem Nocturne", turn: -4, cut: "plain" },
  { src: "/sola-sahas-modal.jpg", caption: "Sola, off campus", alt: "Sahas outside a cabin on the Sola trip", turn: 3, cut: "film" },
  { src: "/cooking.jpg", caption: "tabletop grill", alt: "The grill in the middle of a shared meal", turn: -4, cut: "plain" },
  { src: "/parkguard-modal.jpg", caption: "ParkGuard crew", alt: "Our ParkGuard team at the hackathon", turn: 4, cut: "stamp", mark: "SMU" },
];
const HEROES = [2, 7];

type Spot = { x: number; y: number; w: number; h: number; border: number; strip: number; photo: number; turn: number; slant: number };
type Layout = { width: number; height: number; spots: Spot[] };

/** Keep a whole subject visible in each slot. Let only the outside corners of prints overlap. */
function arrange(width: number): Layout {
  const across = width >= 780 ? 4 : width >= 530 ? 3 : 2;
  const pitch = width / across;
  const row = pitch * 1.02;
  const spots = photographs.map(({ turn, cut }, i) => {
    const strip = Math.max(27, pitch * .17), border = pitch * .055;
    const w = pitch * (cut === "film" ? 1.04 : .92 + seeded(i, 1) * .08);
    const photo = pitch * (cut === "film" ? .66 : .78 + seeded(i, 2) * .08);
    const h = photo + border + strip;
    return {
      w, h, photo, border, strip, turn, slant: (seeded(i, 5) - .5) * 3,
      x: clamp(i % across * pitch + (pitch - w) / 2, 0, width - w),
      y: 16 + Math.floor(i / across) * row + (row - h) / 2 + (seeded(i, 3) - .5) * pitch * .09,
    };
  });
  return { width, spots, height: Math.ceil(Math.max(...spots.map(spot => spot.y + spot.h)) + 15) };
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
    const node = wall.current;
    if (!node) return;
    const measure = () => {
      const width = node.clientWidth;
      if (width) setLayout(prev => prev?.width === width ? prev : arrange(width));
    };
    const observer = new ResizeObserver(measure);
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

  return <div ref={wall} className={s.photoWall} data-reveal="" style={{ height: layout?.height }}>
    <ul ref={list} className={s.prints} aria-label="Photographs, off the clock" aria-describedby={hint}>
      {layout?.spots.map((spot, index) => {
        const photo = photographs[index];
        return <li key={photo.src} className={s.print} data-print={photo.cut} tabIndex={0}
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
            <span className={s.window}><Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 530px) 45vw, 240px" draggable={false} /></span>
            <span className={s.caption} aria-hidden="true"><span>{photo.caption}</span></span>
            <span className={s.sheen} aria-hidden="true" />
            <span className={s.gloss} aria-hidden="true" />
          </span>
          {photo.mark && <span className={s.postmark} aria-hidden="true">{photo.mark}</span>}
          {photo.cut === "sketch" && <svg className={s.scribble} viewBox="0 0 60 48" aria-hidden="true">
            <path d="M5 19 21 6 20 29 45 5 40 31 55 16M6 42Q20 33 54 38" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>}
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

/**
 * One character per dot: "n" by night, "d" by day, and "1" to "4" for the light in between, by how far the sun has come up.
 * These are the most it can be below or above the horizon for each, in degrees.
 */
const LIGHTS: readonly (readonly [string, number])[] = ([["n", -8], ["1", -4.5], ["2", -1.5], ["3", 1.5], ["4", 5]] as const).map(([name, most]) => [name, Math.sin(most * Math.PI / 180)]);
function skies(time: number, dots: readonly { lat: number; lon: number }[] = landCells) {
  const sun = subsolar(time), toRadians = Math.PI / 180;
  return dots.map((cell) => {
    const lat = cell.lat * toRadians;
    const height = Math.sin(lat) * Math.sin(sun.declination) + Math.cos(lat) * Math.cos(sun.declination) * Math.cos(cell.lon * toRadians - sun.longitude);
    return LIGHTS.find(([, most]) => height < most)?.[0] ?? "d";
  }).join("");
}

/** The land: thousands of dots, but one shape for each of the few lights there are, which is far less for a phone to keep than an element to a dot. */
const Land = memo(function Land({ dots, sky, size }: { dots: readonly { x: number; y: number }[]; sky: string; size: number }) {
  const lights = new Map<string, string>(), side = +size.toFixed(4);
  dots.forEach((dot, index) => { const light = sky[index] ?? "d"; lights.set(light, `${lights.get(light) ?? ""}M${+(dot.x - size / 2).toFixed(3)} ${+(dot.y - size / 2).toFixed(3)}h${side}v${side}h-${side}z`); });
  return <g className={s.land} data-land="">{[...lights].map(([light, d]) => <path key={light} data-sky={light} d={d} />)}</g>;
});
const WORLD = landCells.map((cell) => ({ x: cell.col + .5, y: cell.row + .5 }));

const MERIDIANS = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150];
const EQUATOR = project(0, 0).y, CANCER = project(23.44, 0).y, CAPRICORN = project(-23.44, 0).y;
const spot = (code: Code) => { const city = byCode(code); return project(city.lat, city.lon); };

/*
 * Every move as a flight arc. Short hops bow gently; the seven crossings between India and the US nest, each a little
 * higher than the last, so they read as one fan of trips rather than a single line drawn over itself.
 */
const LEGS = (() => {
  let crossings = 0;
  return JOURNEY.slice(1).map((to, index) => {
    const from = JOURNEY[index], a = spot(from), b = spot(to);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const bow = length > 20 ? 13 + crossings++ * 3.1 : length * .5;
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2 - bow;
    return {
      id: `${index}-${from}-${to}`, to,
      d: `M${a.x.toFixed(2)} ${a.y.toFixed(2)}Q${cx.toFixed(2)} ${cy.toFixed(2)} ${b.x.toFixed(2)} ${b.y.toFixed(2)}`,
      seconds: clamp(length / 16, 1.3, 4.2),
      // Linger at each stop; at Dallas, rest before the journey starts over from Nagpur.
      hold: index === JOURNEY.length - 2 ? 3.4 : .8,
    };
  });
})();
const CYCLE = LEGS.reduce((sum, leg) => sum + leg.seconds + leg.hold, 0);

/*
 * The eastern US and central India are too tight to read at world scale, so each gets a detail view, the way a
 * drawing calls out a crowded corner: a chain-line circle on the map, a leader, and an enlargement set in open sea.
 * The enlargement re-samples the land finer, so its dots keep the main map's pitch on screen.
 */
const DETAILS = [
  // Detail A leans a little west so Dallas's ring clears the rim.
  { letter: "A", codes: ["JYC", "RDU", "GAI", "CHI", "DFW"] as Code[], lens: { x: 15, y: 39.5, r: 14 }, scale: 2.5, lean: -.35 },
  { letter: "B", codes: ["NAG", "BOM"] as Code[], lens: { x: 92, y: 45, r: 8 }, scale: 3, lean: 0 },
].map((detail) => {
  const points = detail.codes.map(spot);
  const xs = points.map((point) => point.x), ys = points.map((point) => point.y);
  const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2 + detail.lean, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const reach = detail.lens.r / detail.scale, pitch = 1 / detail.scale, steps = Math.ceil(reach / pitch);
  const dots: { x: number; y: number; lat: number; lon: number }[] = [];
  for (let j = -steps; j <= steps; j++) {
    for (let i = -steps; i <= steps; i++) {
      const x = centre.x + i * pitch, y = centre.y + j * pitch;
      if (Math.hypot(i, j) * pitch < reach + pitch && landAt(x, y) > .5) dots.push({ x, y, ...unproject(x, y) });
    }
  }
  const angle = Math.atan2(detail.lens.y - centre.y, detail.lens.x - centre.x);
  const leader = { x1: centre.x + Math.cos(angle) * reach, y1: centre.y + Math.sin(angle) * reach, x2: detail.lens.x - Math.cos(angle) * detail.lens.r, y2: detail.lens.y - Math.sin(angle) * detail.lens.r };
  const meridians = MERIDIANS.map((lon) => (lon + 180) / 360 * GRID.cols).filter((x) => Math.abs(x - centre.x) < reach);
  const parallels = [EQUATOR, CANCER, CAPRICORN].filter((y) => Math.abs(y - centre.y) < reach);
  return { ...detail, centre, reach, dots, leader, meridians, parallels, view: `translate(${detail.lens.x} ${detail.lens.y}) scale(${detail.scale}) translate(${-centre.x} ${-centre.y})` };
});
const detailOf = (code: Code) => DETAILS.find((detail) => detail.codes.includes(code))!;
/** Where a place's marker sits: inside its detail view, not on the crowded world map. */
const markerSpot = (code: Code) => {
  const { centre, lens, scale } = detailOf(code), point = spot(code);
  return { x: lens.x + (point.x - centre.x) * scale, y: lens.y + (point.y - centre.y) * scale };
};
/** The routes, the leg being flown traced in behind the plane, and the plane. `k` is the drawing's magnification. */
function Flight({ k, active, flying }: { k: number; active: number; flying: boolean }) {
  return <>
    {LEGS.map((leg, index) => <path key={leg.id} className={s.route} d={leg.d} data-leg={k === 1 ? index : undefined} data-active={(flying && index === active) || undefined}
      style={k === 1 ? undefined : { strokeWidth: .42 / k, strokeDasharray: `.01 ${(1.16 / k).toFixed(3)}` }} />)}
    {flying && <>
      <path className={s.trace} d={LEGS[active].d} pathLength={1} data-trace="" style={{ strokeWidth: .3 / k }} />
      <g className={s.plane} data-plane=""><circle r={1.6 / k} opacity=".16" /><circle r={.62 / k} /></g>
    </>}
  </>;
}

/** Every piece of land there is, in the order they are drawn: the world, then each detail view, and how to get from a dot of it to its place on the drawing. */
const LANDS: { dots: readonly { x: number; y: number }[]; size: number; at: (dot: { x: number; y: number }) => { x: number; y: number } }[] = [
  { dots: WORLD, size: DOT, at: (dot) => dot },
  ...DETAILS.map(({ dots, lens, centre, scale }) => ({ dots, size: DOT / scale, at: (dot: { x: number; y: number }) => ({ x: lens.x + (dot.x - centre.x) * scale, y: lens.y + (dot.y - centre.y) * scale }) })),
];
/** From the land's own colour to full ink. To orange it goes the way the sunrise does, by purple and rose, as blue and orange mixed are brown. */
const DAWN = [[176, 138, 224], [240, 146, 156], [255, 122, 46]], BLUE = [[59, 69, 224]], LIGHT = [[223, 229, 255]];
const blend = (own: number[], way: number[][], share: number) => {
  const stops = [own, ...way], at = share * way.length, from = Math.min(way.length - 1, Math.floor(at));
  return `rgb(${stops[from].map((part, i) => Math.round(part + (stops[from + 1][i] - part) * (at - from))).join(" ")})`;
};
/**
 * A ring going out through the land from where it was pressed, as if it were water: each dot swells and takes on ink as the
 * ring reaches it, less the further out it is, and is itself again. Orange from a place, blue from anywhere else; on a dark page
 * that blue would put the dots out, so there they light up instead.
 *
 * The dots it reaches are laid over the land one by one for as long as it takes, each seen only while it is its turn.
 */
function ripple(plate: Element, x: number, y: number, place: boolean, skies: readonly string[]) {
  if (reducedMotion()) return;
  const reach = place ? 14 : 10, way = place ? DAWN : matchMedia("(prefers-color-scheme: dark)").matches ? LIGHT : BLUE;
  plate.querySelectorAll("[data-land]").forEach((land, which) => {
    if (land.closest("[data-hidden]")) return;
    const { dots, size, at } = LANDS[which], ring = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const own = new Map([...land.querySelectorAll<SVGPathElement>(":scope > path")].map((path) => [path.dataset.sky, getComputedStyle(path).fill.match(/[\d.]+/g)!.map(Number).slice(0, 3)]));
    let last = 0;
    dots.forEach((dot, index) => {
      const { x: cx, y: cy } = at(dot), far = Math.hypot(cx - x, cy - y), left = 1 - far / reach, ink = own.get(skies[which][index] ?? "d");
      if (left <= 0 || !ink) return;
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect"), still = { opacity: 1, scale: 1, fill: `rgb(${ink.join(" ")})` };
      for (const [name, value] of Object.entries({ x: dot.x - size / 2, y: dot.y - size / 2, width: size, height: size, opacity: 0 })) rect.setAttribute(name, String(value));
      // Mixed by hand and not with color-mix(), which Chrome paints black while a fill is moving.
      rect.animate([still, { offset: .35, opacity: 1, scale: 1 + .75 * left ** .6, fill: blend(ink, way, left ** .5) }, still], { duration: 380, delay: far * 42, easing: "ease-in-out" });
      ring.append(rect); last = Math.max(last, far * 42 + 380);
    });
    land.append(ring); window.setTimeout(() => ring.remove(), last + 60);
  });
}

/*
 * Three ways to read the map. Places is the plain one: the three cities most of the story happened in. Journey is
 * every move in order, with a plane retracing it. Visitors is who has found their way here, by country and city.
 */
type View = "places" | "journey" | "visitors";
type Range = "all" | "day";
type Presence = { available: boolean; you?: { city: string | null; country: string | null; cell: string | null } };
type Tally = {
  available: boolean; range: Range; total: number; nations: number; places: number;
  countries: { code: string; count: number }[]; cities: { city: string; country: string; count: number }[]; cells: { x: number; y: number; count: number }[];
};
const VIEWS: { id: View; label: string; caption: string }[] = [
  { id: "places", label: "Places", caption: "Places that shaped me" },
  { id: "journey", label: "Journey", caption: "Every move, in order" },
  { id: "visitors", label: "Visitors", caption: "Who has been here" },
];
const HOMES: { code: Code; note: string }[] = [{ code: "BOM", note: "Where I'm from" }, { code: "JYC", note: "Where I grew up" }, { code: "DFW", note: "Where I am now" }];
const westToEast = [...places].sort((a, b) => a.lon - b.lon);

const regionNames = (() => { try { return new Intl.DisplayNames(["en"], { type: "region" }); } catch { return null; } })();
const countryName = (code: string | null) => { if (!code) return ""; try { return regionNames?.of(code) ?? code; } catch { return code; } };
const read = (key: string) => { try { return sessionStorage.getItem(key); } catch { return null; } };
const keep = (key: string) => { try { sessionStorage.setItem(key, "1"); } catch { /* counted again next load */ } };

type Pin = { key: string; code?: Code; title: string; label: string; x: number; y: number; now?: boolean };

export function PlacesMap() {
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const swap = useRef(0);
  const clock = useRef(0);
  const clipId = useId();
  const [view, setView] = useState<View>("places");
  const [markers, setMarkers] = useState<{ view: View; leaving: boolean; round: number }>({ view: "places", leaving: false, round: 0 });
  const [selected, setSelected] = useState<Code>("DFW");
  const [pointing, setPointing] = useState<Code | null>(null);
  const [seen, setSeen] = useState(false);
  const [inView, setInView] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [flying, setFlying] = useState(false);
  const [active, setActive] = useState(0);
  const [presence, setPresence] = useState<Presence>({ available: false });
  const [range, setRange] = useState<Range>("all");
  const [tallies, setTallies] = useState<Partial<Record<Range, Tally>>>({});
  const [panelHeight, setPanelHeight] = useState<number | null>(null);

  useEffect(() => {
    // Night moves by one dot in about eleven minutes, and setting all the dots anew holds the page up for a moment, which
    // shows in whatever is moving. So it is done seldom, and only while the map can be seen.
    const often = 5 * 60_000;
    let at = Date.now(), near = true;
    const update = () => { at = Date.now(); setNow(at); };
    const first = window.setTimeout(() => { update(); setFlying(!reducedMotion()); }, 0);
    const timer = window.setInterval(() => { if (near) update(); }, often);
    const node = root.current;
    const observer = new IntersectionObserver((news) => {
      const entry = news[news.length - 1];                         // several can come at once, and only the last still holds
      setInView(near = entry.isIntersecting);
      if (near && Date.now() - at > often) update();
      if (entry.isIntersecting && entry.intersectionRatio >= .25) setSeen(true);
    }, { threshold: [0, .25] });
    if (node) observer.observe(node);
    return () => { window.clearTimeout(first); window.clearInterval(timer); window.clearTimeout(swap.current); observer.disconnect(); };
  }, []);

  // Count this visit once per session; a Global Privacy Control or Do Not Track signal is honoured by not counting.
  useEffect(() => {
    const controller = new AbortController();
    const signal = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true || navigator.doNotTrack === "1";
    const count = !signal && !read("sahas:visit");
    fetch("/api/visitors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count }), signal: controller.signal })
      .then((response) => response.json() as Promise<Presence>)
      .then((answer) => { if (count && answer.available) keep("sahas:visit"); setPresence(answer); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // The tallies load once the map has been seen, so the Visitors view opens already filled in.
  useEffect(() => {
    if (!seen || !presence.available || (view !== "visitors" && range !== "all") || tallies[range]) return;
    const controller = new AbortController();
    fetch(`/api/visitors?range=${range}`, { signal: controller.signal })
      .then((response) => response.json() as Promise<Tally>)
      .then((answer) => { if (answer.available) setTallies((current) => ({ ...current, [range]: answer })); })
      .catch(() => {});
    return () => controller.abort();
  }, [seen, presence.available, view, range, tallies]);

  // One plane retraces the whole journey, leg by leg, pausing at each stop. It only runs while the map is on screen,
  // and picks up where it left off. Every copy of the plane (the map and both detail views) moves together.
  const running = flying && seen && inView && markers.view === "journey";
  useEffect(() => {
    const node = root.current;
    if (!running || !node) return;
    const legs = [...node.querySelectorAll<SVGPathElement>("[data-leg]")];
    const planes = node.querySelectorAll("[data-plane]");
    const traces = node.querySelectorAll<SVGPathElement>("[data-trace]");
    const lengths = legs.map((leg) => leg.getTotalLength());
    let frame = 0, last = performance.now(), current = -1;
    const tick = (time: number) => {
      clock.current += Math.min(64, time - last) / 1000;
      last = time;
      let t = clock.current % CYCLE, index = 0;
      while (t > LEGS[index].seconds + LEGS[index].hold) { t -= LEGS[index].seconds + LEGS[index].hold; index++; }
      const progress = Math.min(1, t / LEGS[index].seconds), eased = .5 - Math.cos(progress * Math.PI) / 2;
      const point = legs[index].getPointAtLength(lengths[index] * eased);
      planes.forEach((plane) => plane.setAttribute("transform", `translate(${point.x.toFixed(3)} ${point.y.toFixed(3)})`));
      // The trace swaps to the new leg on React's next render, so hold it empty until the plane has actually left.
      traces.forEach((trace) => { trace.style.strokeDasharray = index === current ? `${eased.toFixed(4)} 2` : "0 2"; });
      if (index !== current) { current = index; setActive(index); }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  // The list under the map changes length with the view; its box eases to the new height instead of jumping.
  useLayoutEffect(() => {
    const node = panel.current?.firstElementChild;
    if (!node) return;
    const observer = new ResizeObserver(() => setPanelHeight(Math.ceil(node.getBoundingClientRect().height)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const sky = useMemo(() => now === null ? "" : skies(now), [now]);
  const lensSkies = useMemo(() => DETAILS.map((detail) => now === null ? "" : skies(now, detail.dots)), [now]);

  const choose = (next: View) => {
    if (next === view) return;
    setView(next);
    // The current markers fold away first; the new set unfolds once they have gone.
    setMarkers((current) => ({ ...current, leaving: true }));
    window.clearTimeout(swap.current);
    swap.current = window.setTimeout(() => setMarkers((current) => ({ view: next, leaving: false, round: current.round + 1 })), 500);
  };

  const tally = tallies[range] ?? (view === "visitors" ? tallies.all : undefined);
  const you = presence.you?.cell ? presence.you.cell.split(",").map(Number) : null;
  const pins: Pin[] = markers.view === "places"
    ? HOMES.map(({ code, note }) => { const city = byCode(code), point = spot(code); return { key: code, code, title: city.title, label: `${city.title}: ${note}`, x: point.x, y: point.y, now: code === "DFW" }; })
    : markers.view === "journey"
      ? westToEast.map((city) => { const point = markerSpot(city.code); return { key: city.code, code: city.code, title: city.title, label: `${city.title}: ${city.note}`, x: point.x, y: point.y, now: city.code === "DFW" }; })
      : you ? [{ key: "you", title: presence.you?.city ? `You, ${presence.you.city}` : "You", label: `You are here${presence.you?.city ? `: ${presence.you.city}` : ""}`, x: you[0] + .5, y: you[1] + .5, now: true }] : [];
  const heading = running ? LEGS[active].to : null;
  // Present-or-absent attributes: React would print `false` as the text "false", which still matches [data-hidden].
  const offJourney = markers.view === "journey" ? undefined : "";
  const peak = Math.max(1, ...(tally?.cells.map((cell) => cell.count) ?? [1]));
  const caption = VIEWS.find((item) => item.id === view)!.caption;
  const label = view === "visitors"
    ? `Dot map of the world marking the cities visitors have come from${tally ? `: ${tally.total.toLocaleString("en-US")} visits from ${tally.nations} countries` : ""}.`
    : view === "journey"
      ? "Dot map of the world tracing every move from Nagpur, through Bombay, Jersey City, Raleigh, Gaithersburg and Chicago, to Dallas, with enlarged views of the eastern United States and central India. Land in daylight is light blue, land in night is dark blue, and the line of sunrise and sunset between them is orange."
      : "Dot map of the world marking Bombay, Jersey City and Dallas. Land in daylight is light blue, land in night is dark blue, and the line of sunrise and sunset between them is orange.";

  /** Presses anywhere on the plate: a marker says where it is, and the rest goes by the pointer. */
  const plate = useRef<HTMLDivElement>(null);
  /** What was meant. Markers can stand closer together than a fingertip is wide, so of those it is the one nearest the press. */
  const aimed = ({ target, clientX, clientY }: ReactMouseEvent<HTMLElement>) => {
    const hit = (target as Element).closest<HTMLElement>("[data-x]");
    if (!hit || !plate.current?.contains(hit) || !(clientX || clientY)) return hit?.dataset;
    const far = (marker: Element) => { const box = marker.getBoundingClientRect(); return Math.hypot(box.x + box.width / 2 - clientX, box.y + box.height / 2 - clientY); };
    return [...plate.current.querySelectorAll<HTMLElement>("button[data-x]:not([data-leaving])")].reduce((best, marker) => far(marker) < far(best) ? marker : best, hit).dataset;
  };
  const spread = (event: ReactMouseEvent<HTMLElement>) => {
    const sheet = plate.current, at = aimed(event);
    if (!sheet) return;
    const box = sheet.getBoundingClientRect();
    ripple(sheet, (at ? Number(at.x) : (event.clientX - box.left) / box.width) * GRID.cols, (at ? Number(at.y) : (event.clientY - box.top) / box.height) * GRID.rows, Boolean(at), [sky, ...lensSkies]);
  };
  const across = ({ x, y }: { x: number; y: number }) => ({ "data-tap": "pick", "data-x": (x / GRID.cols).toFixed(4), "data-y": (y / GRID.rows).toFixed(4) });

  const row = (city: Place, note: string) => <li key={`${view}-${city.code}`}>
    <button type="button" aria-pressed={selected === city.code} data-here={city.code === heading || undefined} {...across(view === "journey" ? markerSpot(city.code) : spot(city.code))} onClick={(event) => { setSelected(city.code); spread(event); }}
      onPointerEnter={() => setPointing(city.code)} onPointerLeave={() => setPointing(null)} onFocus={() => setPointing(city.code)} onBlur={() => setPointing(null)}>
      <span className={s.code}>{city.code}</span><span className={s.name}>{city.title}</span><i className={s.leader} aria-hidden="true" /><span className={s.placeNote}>{note}</span><Tick />
    </button>
  </li>;
  const ranked = (rows: { key: string; name: string; count: number }[], title: string) => {
    const most = Math.max(1, ...rows.map((item) => item.count));
    return <div className={s.ranking}>
      <p className={s.rankingTitle}>{title}</p>
      <ol>{rows.map((item, order) => <li key={item.key} style={{ "--row": `${order * 34}ms`, "--share": item.count / most } as CSSProperties}>
        <span className={s.code}>{String(order + 1).padStart(2, "0")}</span><span className={s.name}>{item.name}</span><i className={s.leader} aria-hidden="true" />
        <i className={s.bar} aria-hidden="true" /><span className={s.count}>{item.count.toLocaleString("en-US")}</span>
      </li>)}</ol>
    </div>;
  };

  return <div ref={root} className={s.placesMap} data-seen={seen || undefined} data-away={!inView || undefined} data-view={markers.view} data-unmeasured="">
    <div className={s.mapHeader}>
      <h2 className={s.mapCaption} aria-live="polite"><span key={caption}>{caption}</span></h2>
      <Glide role="group" aria-label="Map view">
        {VIEWS.filter((item) => item.id !== "visitors" || presence.available).map((item) =>
          <button key={item.id} type="button" aria-pressed={view === item.id} onClick={() => choose(item.id)}>{item.label}<Tick /></button>)}
      </Glide>
    </div>
    <div ref={plate} className={s.mapPlate} data-tap="quiet" onClick={spread}>
      <Tick />
      <svg viewBox={`0 0 ${GRID.cols} ${GRID.rows}`} role="img" aria-label={label}>
        <defs>{DETAILS.map((detail) => <clipPath key={detail.letter} id={`${clipId}-${detail.letter}`}><circle cx={detail.lens.x} cy={detail.lens.y} r={detail.lens.r} /></clipPath>)}</defs>
        <Land dots={WORLD} sky={sky} size={DOT} />
        <g className={s.visits} data-hidden={markers.view !== "visitors" || undefined} aria-hidden="true">
          {tally?.cells.map((cell, index) => <rect key={`${cell.x},${cell.y}`} x={cell.x + .08} y={cell.y + .08} width=".84" height=".84"
            style={{ "--heat": (.3 + .7 * Math.log1p(cell.count) / Math.log1p(peak)).toFixed(3), "--in": `${(index % 48) * 14}ms` } as CSSProperties} />)}
        </g>
        <g className={s.routes} data-hidden={offJourney} aria-hidden="true"><Flight k={1} active={active} flying={flying} /></g>
        <g className={s.stops} data-hidden={offJourney} aria-hidden="true">{places.map((city) => { const point = spot(city.code); return <rect key={city.code} x={point.x - .3} y={point.y - .3} width=".6" height=".6" />; })}</g>
        <g className={s.details} data-hidden={offJourney} aria-hidden="true">
          {DETAILS.map((detail) => <g key={detail.letter} className={s.detail}>
            <circle className={s.callout} cx={detail.centre.x} cy={detail.centre.y} r={detail.reach} />
            <line className={s.calloutLeader} {...detail.leader} />
            <circle className={s.lensPaper} cx={detail.lens.x} cy={detail.lens.y} r={detail.lens.r} />
            <g clipPath={`url(#${clipId}-${detail.letter})`}>
              <g transform={detail.view}>
                <g className={s.lensGrid} style={{ strokeWidth: .12 / detail.scale }}>
                  {detail.meridians.map((x) => <line key={x} x1={x} x2={x} y1={detail.centre.y - detail.reach} y2={detail.centre.y + detail.reach} />)}
                  {detail.parallels.map((y) => <line key={y} x1={detail.centre.x - detail.reach} x2={detail.centre.x + detail.reach} y1={y} y2={y} strokeDasharray={`${.8 / detail.scale} ${.8 / detail.scale}`} />)}
                </g>
                <Land dots={detail.dots} sky={lensSkies[DETAILS.indexOf(detail)]} size={DOT / detail.scale} />
                <g className={s.routes}><Flight k={detail.scale} active={active} flying={flying} /></g>
              </g>
            </g>
            <circle className={s.lensRim} cx={detail.lens.x} cy={detail.lens.y} r={detail.lens.r} pathLength={1} />
          </g>)}
        </g>
      </svg>
      {pins.map((pin, order) => {
        const style = { left: `${pin.x / GRID.cols * 100}%`, top: `${pin.y / GRID.rows * 100}%`, "--in": `${Math.floor(pin.x / GRID.cols * 18) * 18}ms`, "--out": `${order * 14}ms` } as CSSProperties;
        const body = <>
          <span className={s.markerBody} aria-hidden="true">
            {pin.now && <><i className={s.pulse} /><i className={s.pulse} /><i className={s.ring} /></>}
            <i className={s.markerDot} />
          </span>
          <span className={s.markerTip} aria-hidden="true">{pin.title}</span>
        </>;
        const code = pin.code;
        return code
          ? <button key={`${markers.round}-${pin.key}`} type="button" className={s.marker} style={style} data-now={pin.now || undefined} data-leaving={markers.leaving || undefined}
            data-here={code === heading || undefined} data-pointing={code === pointing || undefined} aria-pressed={selected === code} aria-label={pin.label} data-code={code} {...across(pin)} onClick={(event) => setSelected((aimed(event)?.code as Code | undefined) ?? code)}>{body}<Tick /></button>
          : <span key={`${markers.round}-${pin.key}`} className={s.marker} style={style} data-now="" data-leaving={markers.leaving || undefined} role="img" aria-label={pin.label}>{body}</span>;
      })}
    </div>
    <div ref={panel} className={s.mapPanel} style={{ height: panelHeight ?? undefined }}>
      <div>
        {view === "places" && <ul className={s.register}>{HOMES.map(({ code, note }) => row(byCode(code), note))}</ul>}
        {view === "journey" && <ul className={s.register}>{places.map((city) => row(city, city.note))}</ul>}
        {view === "visitors" && <div className={s.visitors} data-loading={!tallies[range] || undefined}>
          <div className={s.visitorsHead}>
            {!tallies[range] && <ThinkingOrb state="searching" size={20} aria-label="Counting visits" />}
            <Glide role="group" aria-label="Time range">
              <button type="button" aria-pressed={range === "all"} onClick={() => setRange("all")}>All time<Tick /></button>
              <button type="button" aria-pressed={range === "day"} onClick={() => setRange("day")}>24 h<Tick /></button>
            </Glide>
          </div>
          {tally && (tally.total > 0
            ? <div className={s.rankings}>
              {ranked(tally.countries.map((item) => ({ key: item.code, name: countryName(item.code), count: item.count })), "Countries")}
              {ranked(tally.cities.map((item) => ({ key: `${item.city}|${item.country}`, name: `${item.city}${item.country ? `, ${item.country}` : ""}`, count: item.count })), "Cities")}
            </div>
            : <p className={s.nobody}>{range === "day" ? "Nobody in the last 24 hours. Yet." : "Nobody counted yet. You could be the first."}</p>)}
        </div>}
      </div>
    </div>
  </div>;
}
