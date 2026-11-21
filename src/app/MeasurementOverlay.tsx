"use client";

import { useEffect, useRef } from "react";
import s from "./drafting.module.css";

type Box = { left: number; top: number; width: number; height: number };
type Mark = { bounds: () => Box | null; start: number; gone: number | null };

const BLUE = "46,111,255";
// Full-strength blue shouts on a white page, so every pass is drawn at a fraction of it.
const INK = .55;
const FADE_IN = 130;
const FADE_OUT = 190;
const TARGETS = 'a,button,input,select,textarea,[role="button"]';
const EXCLUDED = '[data-blueprint],dialog,[data-timeline],[data-agentation-portal],[data-unmeasured],[inert]';

/** Smooth value noise in ±1: hashed lattice values every 7px, eased between with smoothstep. */
function wobble(distance: number, seed: number) {
  const lattice = (index: number) => {
    const h = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453;
    return (h - Math.floor(h)) * 2 - 1;
  };
  const u = distance / 7, k = Math.floor(u), f = u - k;
  const t = f * f * (3 - 2 * f);
  return lattice(k) + (lattice(k + 1) - lattice(k)) * t;
}

/** Union of the client rects of the selected text only, so a selection hugs its lines rather than whole blocks. */
function selectionBounds(range: Range): Box | null {
  const root = range.commonAncestorContainer;
  const texts: Text[] = [];
  if (root.nodeType === Node.TEXT_NODE) texts.push(root as Text);
  else {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) if (range.intersectsNode(node)) texts.push(node as Text);
  }
  const piece = document.createRange();
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const text of texts) {
    const from = text === range.startContainer ? range.startOffset : 0;
    const to = text === range.endContainer ? range.endOffset : text.length;
    if (to <= from || !text.data.slice(from, to).trim()) continue;
    piece.setStart(text, from); piece.setEnd(text, to);
    for (const rect of piece.getClientRects()) {
      if (!rect.width || !rect.height) continue;
      left = Math.min(left, rect.left); top = Math.min(top, rect.top);
      right = Math.max(right, rect.right); bottom = Math.max(bottom, rect.bottom);
    }
  }
  return left < right ? { left, top, width: right - left, height: bottom - top } : null;
}

export default function MeasurementOverlay() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const preference = matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
    const font = `400 9.5px ${getComputedStyle(canvas).fontFamily || "monospace"}`;
    let frame = 0;
    let hovered: Element | null = null;
    let hover: Mark | null = null;
    let leaving: Mark[] = [];
    let selection: Mark | null = null;
    let selected: Range | null = null;
    let pointer: { x: number; y: number } | null = null;

    // One pencil stroke: a vertex at least every 4px, pushed off true perpendicular to the line.
    const stroke = (x: number, y: number, endX: number, endY: number, amplitude: number) => {
      const length = Math.hypot(endX - x, endY - y);
      if (!length) return;
      const seed = (((x * .37 + y * .91) % 97) + 97) % 97;
      const nx = -(endY - y) / length, ny = (endX - x) / length;
      const steps = Math.max(1, Math.ceil(length / 4));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const offset = wobble(t * length, seed) * amplitude;
        const px = x + (endX - x) * t + nx * offset, py = y + (endY - y) * t + ny * offset;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
    };
    // Edges run 1.5px past each corner, the way a ruled box crosses itself by hand.
    const box = (x: number, y: number, width: number, height: number) => {
      ctx.beginPath();
      stroke(x - 1.5, y, x + width + 1.5, y, .45);
      stroke(x + width, y - 1.5, x + width, y + height + 1.5, .45);
      stroke(x + width + 1.5, y + height, x - 1.5, y + height, .45);
      stroke(x, y + height + 1.5, x, y - 1.5, .45);
      ctx.stroke();
    };
    const ink = (alpha: number) => `rgba(${BLUE},${alpha})`;

    const render = (mark: Mark, now: number) => {
      const bounds = mark.bounds();
      const fade = Math.min(1, (now - mark.start) / FADE_IN) * (mark.gone === null ? 1 : Math.max(0, 1 - (now - mark.gone) / FADE_OUT));
      if (!bounds || !bounds.width || !bounds.height || fade <= 0) return;
      const x = Math.round(bounds.left) + .5, y = Math.round(bounds.top) + .5;
      const width = Math.round(bounds.width) - 1, height = Math.round(bounds.height) - 1;
      const w = String(Math.round(bounds.width)), h = String(Math.round(bounds.height));
      ctx.strokeStyle = ink(INK * fade); ctx.lineWidth = 1;
      box(x, y, width, height);
      // A second, lighter pass slightly off the first.
      ctx.strokeStyle = ink(INK * .3 * fade); ctx.lineWidth = .6;
      box(x + .5, y - .3, width, height);
      ctx.fillStyle = ink(INK * 1.5 * fade);
      if (width < 44 || height < 28) {
        ctx.fillText(`${w} × ${h}`, x + width / 2, y + height + 16 < innerHeight ? y + height + 12 : y - 12);
        return;
      }
      ctx.strokeStyle = ink(INK * fade); ctx.lineWidth = 1;
      ctx.beginPath();
      [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].forEach(([cx, cy]) => ctx.rect(cx - 1.75, cy - 1.75, 3.5, 3.5));
      ctx.stroke();
      const below = y + height + 18 < innerHeight ? y + height + 11 : y - 11;
      const side = x + width + 18 < innerWidth ? x + width + 11 : x - 11;
      const wGap = ctx.measureText(w).width / 2 + 5, hGap = ctx.measureText(h).width / 2 + 5;
      ctx.strokeStyle = ink(INK * .7 * fade); ctx.lineWidth = .8;
      ctx.beginPath();
      stroke(x, below - 3.5, x, below + 3.5, .3); stroke(x + width, below - 3.5, x + width, below + 3.5, .3);
      stroke(x, below, x + width / 2 - wGap, below, .4); stroke(x + width / 2 + wGap, below, x + width, below, .4);
      stroke(side - 3.5, y, side + 3.5, y, .3); stroke(side - 3.5, y + height, side + 3.5, y + height, .3);
      stroke(side, y, side, y + height / 2 - hGap, .4); stroke(side, y + height / 2 + hGap, side, y + height, .4);
      ctx.stroke();
      ctx.fillText(w, x + width / 2, below);
      ctx.save(); ctx.translate(side, y + height / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(h, 0, 0); ctx.restore();
    };

    const settled = (mark: Mark | null, now: number) => !!mark && mark.gone !== null && now - mark.gone >= FADE_OUT;
    const draw = (now: number) => {
      frame = 0;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      leaving = leaving.filter((mark) => !settled(mark, now));
      if (settled(hover, now)) hover = null;
      if (settled(selection, now)) selection = null;
      const marks = [...leaving, hover, selection].filter((mark): mark is Mark => !!mark);
      ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      marks.forEach((mark) => render(mark, now));
      // The loop only runs while something is fading; a resting mark costs nothing.
      if (marks.some((mark) => mark.gone !== null || now - mark.start < FADE_IN)) frame = requestAnimationFrame(draw);
    };
    const requestDraw = () => { if (!frame) frame = requestAnimationFrame(draw); };
    // Scrolls and resizes only cost a frame when there is a mark on the canvas to keep in place.
    const redraw = () => { if (hover || selection || leaving.length) requestDraw(); };
    const fadeHover = () => {
      if (hover && hover.gone === null) { hover.gone = performance.now(); leaving.push(hover); }
      hover = null; hovered = null;
      requestDraw();
    };
    const leave = () => { pointer = null; fadeHover(); };
    const clear = () => {
      cancelAnimationFrame(frame); frame = 0;
      hover = selection = null; leaving = []; hovered = null; selected = null; pointer = null;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    const updateTarget = () => {
      if (!pointer || !preference.matches) return;
      const target = document.elementFromPoint(pointer.x, pointer.y)?.closest(TARGETS) ?? null;
      const next = target?.closest(EXCLUDED) ? null : target;
      if (next === hovered) return;
      fadeHover();
      if (!next) return;
      hovered = next;
      hover = { bounds: () => next.isConnected ? next.getBoundingClientRect() : null, start: performance.now(), gone: null };
    };
    const move = (event: PointerEvent) => {
      if (!preference.matches) return;
      pointer = { x: event.clientX, y: event.clientY };
      updateTarget();
    };
    const scroll = () => { updateTarget(); redraw(); };
    const select = () => {
      if (!preference.matches) return;
      const current = document.getSelection();
      const range = current?.rangeCount && !current.isCollapsed ? current.getRangeAt(0).cloneRange() : null;
      const bounds = range && selectionBounds(range);
      if (range && bounds) {
        selected = range;
        // One mark for the life of the selection: dragging reshapes it instead of restarting its fade.
        if (!selection || selection.gone !== null) {
          if (selection) leaving.push(selection);
          selection = { bounds: () => selected && selectionBounds(selected), start: performance.now(), gone: null };
        }
      } else if (selection && selection.gone === null) {
        // The range is gone by now, so the fading mark keeps the last place it measured.
        const last = selection.bounds();
        selection.bounds = () => last;
        selection.gone = performance.now();
        selected = null;
      }
      requestDraw();
    };
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(innerWidth * ratio); canvas.height = Math.round(innerHeight * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      redraw();
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("blur", leave);
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("selectionchange", select);
    preference.addEventListener("change", clear);
    return () => {
      clear();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("blur", leave);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("selectionchange", select);
      preference.removeEventListener("change", clear);
    };
  }, []);
  return <canvas ref={ref} className={s.pencilTrail} aria-hidden="true" />;
}
