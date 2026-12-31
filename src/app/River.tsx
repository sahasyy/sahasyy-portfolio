"use client";

import { useEffect, useRef, useState } from "react";
import { above, clock, createCanyon, EYE, SPEED, type Canyon, type Moment } from "./canyon-scene";
import s from "./portfolio.module.css";
import { rush } from "./rush";
import { GRID } from "./world-grid";

/*
 * The foot of every tab: flying down a river through a canyon, while a day and a night go by. The scene is in
 * canyon-scene.ts; the walls and the sky are smooth, and the water, the clouds, the stars and the northern lights are in the
 * map's own square dots, on the map's grid. The canyon's walls stand up past the top of their frame, beside the page and
 * behind it. Scrolling it into view flies you down to the water. Pulling on from there flies you on down it. It moves only while it can be seen, and with motion turned
 * down it is one still picture.
 */
const FLOWN = 16, HIGHER = 1.1;                      // how much further on, and how much lower, you are once it has been scrolled into view
const PULLED = 3.2, GONE = 30;                       // how many times faster it goes while somebody pulls to go on (Onward.tsx), and as they fly off
const LULL: Moment = { ...clock(35), violet: false, travelled: 8 * SPEED, time: 8, eye: EYE, shown: 1, page: "" };
const AREA = 2e5;                                    // the walls are drawn with no more pixels than this. Only their edges need the screen's own (canyon-scene.ts)
const smooth = (t: number) => t * t * (3 - 2 * t);

export default function River() {
  const land = useRef<HTMLDivElement>(null), column = useRef<HTMLElement>(null), air = useRef<HTMLElement>(null), [bare, setBare] = useState(false);

  useEffect(() => {
    const box = land.current;
    if (!box) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)"), dark = matchMedia("(prefers-color-scheme: dark)"), odd = Math.random() < .5 ? 0 : 1;
    let sheet: HTMLCanvasElement | null = null, canyon: Canyon | null = null, frame = 0, last = 0, time = 0, ahead = 0, arrived = 0, shown = 0, seen = false, slow = 0, full = 1, less = 1;

    /** How much of it has been scrolled into the window, from none to all there is room for. */
    const come = () => { const { top, height } = box.getBoundingClientRect(); return Math.max(0, Math.min(1, (innerHeight - top) / Math.min(height, innerHeight))); };
    const draw = () => {
      const { hour, night } = clock(time), page = dark.matches ? "#0b0c13" : "#ffffff";
      const now = still.matches ? { ...LULL, page } : { hour, violet: (night & 1) === odd, travelled: time * SPEED + arrived * FLOWN + ahead, time, eye: EYE + (1 - arrived) * HIGHER - .5 * smooth(rush.pull), shown: smooth(shown), page };
      try { if (canyon?.draw(now, full * less) && sheet) sheet.dataset.ready = ""; }
      catch (problem) { if (process.env.NODE_ENV === "development") console.error("Canyon:", problem); end(); setBare(true); }
    };
    const set = () => {
      const { width, height } = box.getBoundingClientRect(), cell = (column.current?.getBoundingClientRect().width ?? 0) / GRID.cols;
      if (!width || !height || !cell || !canyon || !sheet) return;
      const sky = air.current?.offsetHeight ?? 0, over = above(width, height, sky), sharp = Math.min(devicePixelRatio || 1, 3), whole = width * (height + over);
      full = Math.min(1.5, sharp, Math.sqrt(AREA / whole));
      sheet.style.top = `${-over}px`; sheet.style.height = `${height + over}px`;
      // On a very large screen the dots are cut a little less finely than it could show.
      canyon.size(width, height, over, sky, cell, Math.min(sharp, Math.max(1, Math.sqrt(7e6 / whole))));
      draw();
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 10) return;                   // no more than about sixty a second, on a screen that could show twice that
      const step = Math.min(now - last, 100) / 1000; last = now;
      // Where a device cannot keep up, the walls are drawn smaller; there is nothing fine on them to lose.
      slow = slow * .96 + (step > .024 ? .04 : 0);
      if (slow > .5 && less > .5) { less *= .8; slow = 0; }
      time += step; ahead += step * SPEED * (PULLED * rush.pull + GONE * rush.gone ** 2); arrived += (come() - arrived) * (1 - Math.exp(-3.8 * step));
      if (canyon?.ready()) shown = Math.min(1, shown + step / 1.1);
      draw();
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (!canyon) return;
      if (still.matches) { const wait = () => { draw(); if (!sheet?.hasAttribute("data-ready") && canyon) frame = requestAnimationFrame(wait); }; wait(); }
      else if (seen) { last = performance.now(); frame = requestAnimationFrame(tick); }
    };

    // A phone may take the drawing away from a page left in the background. It is started afresh.
    const lost = () => { end(); if (document.hidden) document.addEventListener("visibilitychange", begin, { once: true }); else begin(); };
    const end = () => { cancelAnimationFrame(frame); sheet?.removeEventListener("webglcontextlost", lost); sheet?.remove(); canyon?.dispose(); canyon = sheet = null; };
    const begin = () => {
      sheet = document.createElement("canvas"); canyon = createCanyon(sheet);
      if (!canyon) { sheet = null; setBare(true); return; }
      sheet.addEventListener("webglcontextlost", lost);
      box.append(sheet); set(); run();
    };

    const sizes = new ResizeObserver(set);           // drawn again before the window is next painted, so that it never shows an edge
    const near = new IntersectionObserver((news) => { const entry = news[news.length - 1]; seen = entry.isIntersecting; run(); });
    begin(); sizes.observe(box); if (air.current) sizes.observe(air.current); if (sheet) near.observe(sheet); near.observe(box);
    still.addEventListener("change", run); dark.addEventListener("change", run);
    return () => { end(); sizes.disconnect(); near.disconnect(); document.removeEventListener("visibilitychange", begin); still.removeEventListener("change", run); dark.removeEventListener("change", run); };
  }, []);

  return <footer className={s.foot}>
    <div ref={land} className={s.land} data-bare={bare || undefined} role="img" aria-label="Flying down a river through a canyon, from morning to sunset to the northern lights">
      <i ref={column} className={s.container} />
      <i className={s.whole} />
      <i ref={air} className={s.air} />
    </div>
  </footer>;
}
