"use client";

import { useEffect, useRef } from "react";
import s from "./drafting.module.css";

type Mark = { bounds: () => DOMRect | null; start: number; gone: number | null; color: string };

export default function MeasurementOverlay() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const preference = matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    let hovered: Element | null = null;
    let hover: Mark | null = null;
    let selection: Mark | null = null;
    let pointer: { x: number; y: number } | null = null;
    const color = (element: Element | null) => element?.closest("#contact") ? "255,255,255" : element?.closest("#experience") ? "91,140,255" : "46,111,255";
    const line = (x: number, y: number, endX: number, endY: number) => {
      const length = Math.hypot(endX - x, endY - y);
      const steps = Math.max(2, Math.ceil(length / 5));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const jitter = Math.sin(t * length * .25 + x * .37 + y * .91) * .24;
        const px = x + (endX - x) * t - (endY - y) / (length || 1) * jitter;
        const py = y + (endY - y) * t + (endX - x) / (length || 1) * jitter;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    };
    const renderMark = (mark: Mark, now: number) => {
      const bounds = mark.bounds();
      const alpha = Math.min(1, (now - mark.start) / 130) * (mark.gone === null ? 1 : Math.max(0, 1 - (now - mark.gone) / 190));
      if (!bounds?.width || alpha <= 0) return;
      const x = Math.round(bounds.left) + .5, y = Math.round(bounds.top) + .5;
      const width = Math.round(bounds.width) - 1, height = Math.round(bounds.height) - 1;
      ctx.strokeStyle = `rgba(${mark.color},${alpha * .6})`;
      ctx.fillStyle = `rgba(${mark.color},${alpha * .9})`;
      ctx.lineWidth = 1;
      ctx.font = `9.5px ${getComputedStyle(canvas).fontFamily}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.beginPath();
      line(x, y, x + width, y); line(x + width, y, x + width, y + height);
      line(x + width, y + height, x, y + height); line(x, y + height, x, y);
      ctx.stroke();
      const below = y + height + 18 < innerHeight ? y + height + 11 : y - 11;
      if (width < 44 || height < 28) {
        ctx.fillText(`${Math.round(bounds.width)} × ${Math.round(bounds.height)}`, x + width / 2, below);
        return;
      }
      [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].forEach(([cx, cy]) => ctx.strokeRect(cx - 1.75, cy - 1.75, 3.5, 3.5));
      const side = x + width + 18 < innerWidth ? x + width + 11 : x - 11;
      const w = String(Math.round(bounds.width)), h = String(Math.round(bounds.height));
      const wg = ctx.measureText(w).width / 2 + 5, hg = ctx.measureText(h).width / 2 + 5;
      ctx.beginPath();
      line(x, below - 3.5, x, below + 3.5); line(x + width, below - 3.5, x + width, below + 3.5);
      line(x, below, x + width / 2 - wg, below); line(x + width / 2 + wg, below, x + width, below);
      line(side - 3.5, y, side + 3.5, y); line(side - 3.5, y + height, side + 3.5, y + height);
      line(side, y, side, y + height / 2 - hg); line(side, y + height / 2 + hg, side, y + height);
      ctx.stroke();
      ctx.fillText(w, x + width / 2, below);
      ctx.save(); ctx.translate(side, y + height / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(h, 0, 0); ctx.restore();
    };
    const draw = (now: number) => {
      frame = 0;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      if (hover?.gone !== null && hover && now - hover.gone >= 190) hover = null;
      if (selection?.gone !== null && selection && now - selection.gone >= 190) selection = null;
      [hover, selection].forEach((mark) => { if (mark) renderMark(mark, now); });
      // Once the fade settles, no animation loop runs until another interaction.
      if ([hover, selection].some((mark) => mark && (mark.gone !== null || now - mark.start < 130))) frame = requestAnimationFrame(draw);
    };
    const requestDraw = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const clear = () => { cancelAnimationFrame(frame); frame = 0; hover = selection = null; hovered = null; pointer = null; ctx.clearRect(0, 0, innerWidth, innerHeight); };
    const updateTarget = () => {
      if (!pointer || !preference.matches) return;
      const under = document.elementFromPoint(pointer.x, pointer.y);
      const target = under?.closest('a,button,input,select,textarea,[role="button"]') ?? null;
      const next = target?.closest('[data-blueprint],dialog,[aria-label="Page overview"],[aria-label^="Experience timeline"]') ? null : target;
      if (next === hovered) return;
      hovered = next;
      if (next) hover = { bounds: () => next.isConnected ? next.getBoundingClientRect() : null, start: performance.now(), gone: null, color: color(next) };
      else if (hover && hover.gone === null) hover.gone = performance.now();
      requestDraw();
    };
    const move = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== "mouse" || !preference.matches) return;
      pointer = { x: event.clientX, y: event.clientY }; updateTarget();
    };
    const scroll = () => { updateTarget(); requestDraw(); };
    const select = () => {
      if (!preference.matches) return;
      const selected = document.getSelection();
      if (selected?.rangeCount && !selected.isCollapsed) {
        const range = selected.getRangeAt(0).cloneRange();
        selection = { bounds: () => range.getBoundingClientRect(), start: performance.now(), gone: null, color: color(selected.anchorNode?.parentElement ?? null) };
      } else if (selection && selection.gone === null) selection.gone = performance.now();
      requestDraw();
    };
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(innerWidth * ratio); canvas.height = Math.round(innerHeight * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); requestDraw();
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("blur", clear);
    document.documentElement.addEventListener("pointerleave", clear);
    document.addEventListener("selectionchange", select);
    preference.addEventListener("change", clear);
    return () => {
      clear(); window.removeEventListener("resize", resize); window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll); window.removeEventListener("blur", clear);
      document.documentElement.removeEventListener("pointerleave", clear); document.removeEventListener("selectionchange", select);
      preference.removeEventListener("change", clear);
    };
  }, []);
  return <canvas ref={ref} className={s.pencilTrail} aria-hidden="true" />;
}
