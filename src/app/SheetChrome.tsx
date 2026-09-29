"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import s from "./chrome.module.css";

const RULER = 16;

type Palette = { paper: string; edge: string; tick: string; label: string };
const light: Palette = { paper: "rgba(255,255,255,.82)", edge: "rgba(140,146,158,.34)", tick: "rgba(140,146,158,.5)", label: "rgba(120,126,138,.9)" };
// Sections painted in their own colour; the rulers take on that colour as they pass over them.
const zones: { id: string; palette: Palette }[] = [
  { id: "experience", palette: { paper: "rgba(10,12,16,.86)", edge: "rgba(255,255,255,.1)", tick: "rgba(255,255,255,.2)", label: "rgba(170,176,188,.8)" } },
  { id: "contact", palette: { paper: "rgba(63,108,242,.9)", edge: "rgba(255,255,255,.22)", tick: "rgba(255,255,255,.34)", label: "rgba(255,255,255,.72)" } },
];

/** Pixel rulers along the top and left edge. The top ruler counts from the column's left edge; the left ruler counts page pixels. */
export function Rulers() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const wide = matchMedia("(min-width: 761px)");
    let frame = 0;
    let pointer: { x: number; y: number } | null = null;
    const origin = () => document.querySelector("[data-ruler-origin]")?.getBoundingClientRect().left ?? 0;
    const draw = () => {
      frame = 0;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      if (!wide.matches) return;
      const zero = Math.round(origin());
      const font = getComputedStyle(canvas).fontFamily;
      ctx.font = `8px ${font}`;
      ctx.lineWidth = 1;
      ctx.textBaseline = "middle";
      const bands = zones.flatMap(({ id, palette }) => {
        const bounds = document.getElementById(id)?.getBoundingClientRect();
        return bounds && bounds.bottom > 0 && bounds.top < innerHeight ? [{ top: bounds.top, bottom: bounds.bottom, palette }] : [];
      });
      const top = bands.find((band) => band.top <= RULER / 2 && band.bottom > RULER / 2)?.palette ?? light;
      // The left ruler is painted light, then each coloured section is painted over its own stretch.
      const paintLeft = (palette: Palette, from: number, to: number) => {
        ctx.save(); ctx.beginPath(); ctx.rect(0, from, RULER + 1, to - from); ctx.clip();
        ctx.clearRect(0, from, RULER + 1, to - from);
        ctx.fillStyle = palette.paper; ctx.fillRect(0, from, RULER, to - from);
        ctx.strokeStyle = palette.edge; ctx.beginPath(); ctx.moveTo(RULER + .5, from); ctx.lineTo(RULER + .5, to); ctx.stroke();
        ctx.strokeStyle = palette.tick; ctx.fillStyle = palette.label; ctx.beginPath();
        for (let value = Math.floor(scrollY / 10) * 10; value - scrollY < innerHeight; value += 10) {
          const y = value - scrollY + .5;
          if (y < RULER) continue;
          const major = value % 100 === 0;
          ctx.moveTo(RULER, y); ctx.lineTo(RULER - (major ? 9 : value % 50 === 0 ? 6 : 3), y);
          if (major) { ctx.save(); ctx.translate(6.5, y + 3); ctx.rotate(Math.PI / 2); ctx.fillText(String(value), 0, 0); ctx.restore(); }
        }
        ctx.stroke(); ctx.restore();
      };
      paintLeft(light, RULER, innerHeight);
      bands.forEach((band) => paintLeft(band.palette, Math.max(RULER, band.top), Math.min(innerHeight, band.bottom)));

      // Top ruler: minor ticks every 10 px, labels every 100 px from the column origin.
      ctx.fillStyle = top.paper; ctx.fillRect(0, 0, innerWidth, RULER);
      ctx.strokeStyle = top.edge; ctx.beginPath(); ctx.moveTo(0, RULER + .5); ctx.lineTo(innerWidth, RULER + .5); ctx.stroke();
      ctx.strokeStyle = top.tick;
      ctx.fillStyle = top.label;
      ctx.beginPath();
      for (let value = Math.floor((RULER - zero) / 10) * 10; zero + value < innerWidth; value += 10) {
        const x = zero + value + .5;
        if (x < RULER) continue;
        const major = value % 100 === 0;
        ctx.moveTo(x, RULER); ctx.lineTo(x, RULER - (major ? 9 : value % 50 === 0 ? 6 : 3));
        if (major) ctx.fillText(String(value), x + 3, 6.5);
      }
      ctx.stroke();

      if (!pointer) return;
      const readout = (text: string, x: number, y: number, vertical: boolean) => {
        const width = ctx.measureText(text).width + 8;
        ctx.save(); ctx.translate(x, y); if (vertical) ctx.rotate(Math.PI / 2);
        ctx.fillStyle = "#e6edff"; ctx.fillRect(-width / 2, -6.5, width, 13);
        ctx.strokeStyle = "#2e6fff"; ctx.strokeRect(-width / 2 + .5, -6, width - 1, 12);
        ctx.fillStyle = "#2e6fff"; ctx.textAlign = "center"; ctx.fillText(text, 0, .5);
        ctx.restore(); ctx.textAlign = "start";
      };
      ctx.fillStyle = "#2e6fff";
      ctx.fillRect(Math.round(pointer.x) - 8, RULER - 2, 16, 2);
      ctx.fillRect(RULER - 2, Math.round(pointer.y) - 8, 2, 16);
      readout(String(Math.round(pointer.x - zero)), pointer.x, 8, false);
      readout(String(Math.round(pointer.y + scrollY)), 8, pointer.y, true);
    };
    const request = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const move = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer = event.clientX > RULER && event.clientY > RULER ? { x: event.clientX, y: event.clientY } : null;
      request();
    };
    const leave = () => { pointer = null; request(); };
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(innerWidth * ratio); canvas.height = Math.round(innerHeight * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); request();
    };
    resize();
    // Fonts load after first paint; redraw so the numerals use the mono face.
    void document.fonts?.ready.then(request);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    wide.addEventListener("change", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize); window.removeEventListener("scroll", request);
      window.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", leave);
      wide.removeEventListener("change", request);
    };
  }, []);
  return <canvas ref={ref} className={s.rulers} aria-hidden="true" />;
}

/** A slim scrollbar that surfaces while the page moves and can be dragged. The native one is hidden in globals.css. */
export function Scrollbar() {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; scroll: number } | null>(null);
  useEffect(() => {
    let frame = 0;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const update = (reveal: boolean) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bar = track.current, handle = thumb.current;
        if (!bar || !handle) return;
        const page = document.documentElement.scrollHeight, view = innerHeight, room = bar.clientHeight;
        const size = Math.max(36, room * view / page);
        handle.style.height = `${size}px`;
        handle.style.transform = `translateY(${(room - size) * scrollY / Math.max(1, page - view)}px)`;
        if (!reveal) return;
        bar.dataset.visible = "";
        clearTimeout(idle);
        idle = setTimeout(() => { if (!drag.current) delete bar.dataset.visible; }, 1100);
      });
    };
    const scroll = () => update(true);
    const resize = () => update(false);
    const observer = new ResizeObserver(resize);
    observer.observe(document.body);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", resize);
    update(false);
    return () => { cancelAnimationFrame(frame); clearTimeout(idle); observer.disconnect(); window.removeEventListener("scroll", scroll); window.removeEventListener("resize", resize); };
  }, []);

  const scrollFor = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !track.current || !thumb.current) return;
    const room = track.current.clientHeight - thumb.current.offsetHeight;
    const page = document.documentElement.scrollHeight - innerHeight;
    window.scrollTo({ top: drag.current.scroll + (event.clientY - drag.current.start) / Math.max(1, room) * page, behavior: "instant" });
  };
  return <div ref={track} className={s.scrollbar} aria-hidden="true">
    <div ref={thumb} className={s.thumb}
      onPointerDown={(event) => { drag.current = { start: event.clientY, scroll: scrollY }; event.currentTarget.setPointerCapture(event.pointerId); track.current!.dataset.dragging = ""; }}
      onPointerMove={scrollFor}
      onPointerUp={() => { drag.current = null; delete track.current?.dataset.dragging; }}
      onPointerCancel={() => { drag.current = null; delete track.current?.dataset.dragging; }} />
  </div>;
}

/** A faint graphite line that follows the mouse and fades within half a second. */
export function CursorTrail() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const preference = matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    const life = 480;
    let points: { x: number; y: number; t: number; tone: string }[] = [];
    let frame = 0;
    const tone = (x: number, y: number) => document.elementFromPoint(x, y)?.closest("#experience, #contact") ? "255,255,255" : "70,76,88";
    const draw = (now: number) => {
      frame = 0;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      points = points.filter((point) => now - point.t < life);
      ctx.lineCap = "round";
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const fade = 1 - (now - b.t) / life;
        ctx.strokeStyle = `rgba(${b.tone},${(fade * .38).toFixed(3)})`;
        ctx.lineWidth = .6 + fade * .9;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      if (points.length) frame = requestAnimationFrame(draw);
    };
    let lastTone = { at: 0, value: "70,76,88" };
    const move = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== "mouse" || !preference.matches) return;
      const now = performance.now();
      // Sampling the element under the pointer is not free, so refresh the ink colour a few times a second.
      if (now - lastTone.at > 120) lastTone = { at: now, value: tone(event.clientX, event.clientY) };
      const last = points[points.length - 1];
      if (last && Math.hypot(last.x - event.clientX, last.y - event.clientY) < 2) return;
      points.push({ x: event.clientX, y: event.clientY, t: now, tone: lastTone.value });
      if (points.length > 90) points.shift();
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const clear = () => { points = []; };
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(innerWidth * ratio); canvas.height = Math.round(innerHeight * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", clear, { passive: true });
    document.documentElement.addEventListener("pointerleave", clear);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize); window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", clear); document.documentElement.removeEventListener("pointerleave", clear);
    };
  }, []);
  return <canvas ref={ref} className={s.trail} aria-hidden="true" />;
}

/**
 * Graphite filters for drafting lines. Noise nudges each stroke about a pixel off true,
 * and the same noise wears holes in it, so vector rules read as pencil on paper.
 */
export function PencilFilters() {
  return <svg className={s.filters} aria-hidden="true" focusable="false">
    <defs>
      <filter id="pencil" x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="11" result="tooth" />
        <feDisplacementMap in="SourceGraphic" in2="tooth" scale="1.6" xChannelSelector="R" yChannelSelector="B" result="wobble" />
        <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.6 .1" result="grain" />
        <feComposite in="wobble" in2="grain" operator="in" />
      </filter>
      <filter id="pencil-heavy" x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="2" seed="11" result="tooth" />
        <feDisplacementMap in="SourceGraphic" in2="tooth" scale="2.4" xChannelSelector="R" yChannelSelector="B" result="wobble" />
        <feColorMatrix in="tooth" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.9 .04" result="grain" />
        <feComposite in="wobble" in2="grain" operator="in" />
      </filter>
    </defs>
  </svg>;
}
