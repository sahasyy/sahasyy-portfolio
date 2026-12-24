"use client";

import { useEffect, useRef, type ReactNode } from "react";
import c from "./lit.module.css";
import { INK } from "./opening-scene";
import { createShader } from "./shader";

/*
 * Things printed in light: whatever is black in here is filled with the opening's own field of blue and orange, still on
 * the move, and the white stays paper. It is there for what is drawn in dots, the name and the headshot.
 *
 * The light plays on a small canvas underneath, and what goes on top is black on white and blended so that white hides the
 * light and black lets it through (see the styles). So the writing is still ordinary text, as sharp as the screen allows.
 * The light has no fine detail to lose, so it is drawn at a fraction of its size and costs next to nothing.
 */
/** One light for the whole visit, so that every place it shows is a window on to the same thing. */
const SEED = Math.random() * 60, WAY = Math.random() < .5 ? -1 : 1, START = 20 + Math.random() * 60;
/** Slower than in the opening: there it is the show, here somebody is reading beside it. */
const SPEED = .8;
const LONGEST = 96, FRAME = 1000 / 30;

/** `deep`: how far it is darkened as ink, 1 being not at all. `near`: how close in the orange comes, 1 being only by
 * the edge. `brisk`: how much of the purple and pink between the two is left out, from 0 to 1. */
export default function Lit({ children, className = "", deep = 1.35, near = .7, brisk = 0 }: { children: ReactNode; className?: string; deep?: number; near?: number; brisk?: number }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const canvas = document.createElement("canvas"), shader = createShader(canvas, INK);
    if (!shader) return;                                           // the still colours in the styles stand in
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, last = 0, seen = true;
    shader.set("u_seed", SEED); shader.set("u_way", WAY); shader.set("u_near", near); shader.set("u_deep", deep); shader.set("u_brisk", brisk);

    const draw = () => { shader.set("u_time", START + (still.matches ? 0 : performance.now() / 1000 * SPEED)); shader.draw(); };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME - 4) return;
      last = now; draw();
    };
    const run = () => { cancelAnimationFrame(frame); draw(); if (seen && !still.matches) frame = requestAnimationFrame(tick); };
    const sizes = new ResizeObserver(() => {
      const w = box.offsetWidth, h = box.offsetHeight, scale = LONGEST / Math.max(1, w, h);
      if (!w || !h) return;
      shader.size(Math.max(4, Math.round(w * scale)), Math.max(4, Math.round(h * scale))); draw();
    });
    const sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); });
    const lost = () => canvas.remove();

    box.append(canvas); sizes.observe(box); sight.observe(box);
    canvas.addEventListener("webglcontextlost", lost); still.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(frame); sizes.disconnect(); sight.disconnect(); still.removeEventListener("change", run);
      canvas.removeEventListener("webglcontextlost", lost); shader.dispose(); canvas.remove();
    };
  }, [deep, near, brisk]);

  return <span ref={root} className={`${c.lit} ${className}`}><span className={c.ink}>{children}</span></span>;
}
