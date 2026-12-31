"use client";

import { useEffect, useRef, type ReactNode } from "react";
import c from "./lit.module.css";
import { INK } from "./opening-scene";
import { createShader } from "./shader";

/*
 * Things printed in light: whatever is black in here is filled with the opening's own field of blue and orange, still on
 * the move, and the white stays paper. It is there for the name.
 *
 * The light plays on a small canvas underneath, and what goes on top is black on white and blended so that white hides the
 * light and black lets it through (see the styles). So the writing is still ordinary text, as sharp as the screen allows.
 * The light has no fine detail to lose, so it is drawn at a fraction of its size and costs next to nothing.
 */
/** Different on every visit, like the opening. */
const SEED = Math.random() * 60, WAY = Math.random() < .5 ? -1 : 1, START = 20 + Math.random() * 60;
/** Slower than in the opening: there it is the show, here somebody is reading beside it. */
const SPEED = .8;
/** How much faster the light goes when what it is in is pressed. */
const RUSH = 14;
const LONGEST = 96, FRAME = 1000 / 30;
/** How far it is darkened as ink, 1 being not at all, and how close in the orange comes, 1 being only by the edge. */
const DEEP = 1.35, NEAR = .7;

export default function Lit({ children }: { children: ReactNode }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const canvas = document.createElement("canvas"), shader = createShader(canvas, INK);
    if (!shader) return;                                           // the still colours in the styles stand in
    const still = matchMedia("(prefers-reduced-motion: reduce)"), night = matchMedia("(prefers-color-scheme: dark)");
    let frame = 0, last = 0, seen = true, time = START, push = 0, pace = 1;
    shader.set("u_seed", SEED); shader.set("u_way", WAY); shader.set("u_near", NEAR); shader.set("u_deep", DEEP);

    const draw = () => { shader.set("u_time", time); shader.set("u_bright", night.matches ? 1 : 0); shader.draw(); };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME - 4 || document.documentElement.hasAttribute("data-opening")) return;
      // Its own clock, which only runs while it is being drawn: after a pause (scrolled away, another tab) it carries on from
      // where it was, and does not jump to where it would have been.
      const passed = Math.min(now - last, 100) / 1000; last = now;
      push *= Math.exp(-passed / .5); pace += (1 + push - pace) * (1 - Math.exp(-passed / .09));
      time += passed * SPEED * pace; draw();
    };
    const run = () => { cancelAnimationFrame(frame); draw(); if (seen && !still.matches) frame = requestAnimationFrame(tick); };
    const sizes = new ResizeObserver(() => {
      const w = box.offsetWidth, h = box.offsetHeight, scale = LONGEST / Math.max(1, w, h);
      if (!w || !h) return;
      shader.size(Math.max(4, Math.round(w * scale)), Math.max(4, Math.round(h * scale))); draw();
    });
    const sight = new IntersectionObserver((news) => { const entry = news[news.length - 1]; seen = entry.isIntersecting; run(); });
    const lost = () => canvas.remove();
    const pressed = () => { push = RUSH; };                        // it runs on for a moment, and settles

    box.append(canvas); box.parentElement?.addEventListener("click", pressed); sizes.observe(box); sight.observe(box);
    canvas.addEventListener("webglcontextlost", lost); still.addEventListener("change", run); night.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(frame); box.parentElement?.removeEventListener("click", pressed); sizes.disconnect(); sight.disconnect(); still.removeEventListener("change", run); night.removeEventListener("change", run);
      canvas.removeEventListener("webglcontextlost", lost); shader.dispose(); canvas.remove();
    };
  }, []);

  return <span ref={root} className={c.lit}><span className={c.ink}>{children}</span></span>;
}
