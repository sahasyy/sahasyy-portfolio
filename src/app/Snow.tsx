"use client";

import { useEffect, useRef } from "react";
import s from "./snow.module.css";

/*
 * Snow, set in type: full stops, plus signs and asterisks falling slowly behind the page. It is meant to be noticed
 * second, so it stays close to the white of the paper and fainter still behind the words. Most of it is blue, and one flake in five orange. The near flakes are larger,
 * a little darker and quicker than the far ones, and each sways on its own. In front of the mountains (Range.tsx) it comes
 * out of the haze: on their dots it would be lost, so there it is close to full strength, with an edge of white round it.
 * Every flake is a small picture made once, so a frame is only a handful of copies. With motion turned down there is no
 * snow at all.
 */
type Flake = { x: number; y: number; near: number; mark: number; warm: boolean; phase: number };
const MARKS = [".", "+", "*"], INKS = ["#3b45e0", "#ff7a2e"];
const AREA = 13000;                                 // one flake for this much page, in square px
const COLUMN = 880;
const PACE = 1000 / 30;                             // it moves a pixel at most between frames, so thirty a second is smooth
const smooth = (low: number, high: number, value: number) => { const t = Math.max(0, Math.min(1, (value - low) / (high - low))); return t * t * (3 - 2 * t); };

export default function Snow() {
  const sheet = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const land = document.querySelector("[data-range]");
    const canvas = sheet.current, pen = canvas?.getContext("2d");
    if (!canvas || !pen) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0, height = 0, ratio = 1, frame = 0, last = 0, shown = 0;
    let flakes: Flake[] = [], stamps: HTMLCanvasElement[] = [];

    const flake = (y: number): Flake => { const near = Math.random() ** 1.4; return { x: Math.random() * width, y, near, mark: near > .66 ? 2 : near > .3 ? 1 : 0, warm: Math.random() < .2, phase: Math.random() * 6.28 }; };
    const measure = () => {
      const before = width;
      width = innerWidth; height = innerHeight; ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      stamps = [false, true].flatMap((edged) => INKS.flatMap((colour) => MARKS.map((mark) => {
        const stamp = document.createElement("canvas"), ink = stamp.getContext("2d")!;
        stamp.width = stamp.height = 24 * ratio;
        ink.scale(ratio, ratio); ink.fillStyle = colour; ink.textAlign = "center"; ink.textBaseline = "middle";
        ink.font = "400 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        if (edged) { ink.strokeStyle = "#fff"; ink.lineWidth = 5; ink.lineJoin = "round"; ink.strokeText(mark, 12, 12); }
        ink.fillText(mark, 12, 12);
        return stamp;
      })));
      const count = Math.round(width * height / AREA);
      // A phone's bars slide away as it scrolls and change only the height: the snow that is falling carries on.
      if (before !== width) flakes = [];
      while (flakes.length < count) flakes.push(flake(Math.random() * height));
      flakes.length = count;
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < PACE - 4 || document.documentElement.hasAttribute("data-opening")) return;
      const step = Math.min(now - last, 100) / 1000; last = now;
      shown = Math.min(1, shown + step / 2);
      pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, width, height);
      const margin = (width - COLUMN) / 2, box = land?.getBoundingClientRect(), foot = box && box.top < height ? box : null;
      for (const it of flakes) {
        it.y += (12 + 22 * it.near) * step;
        if (it.y > height + 14) Object.assign(it, flake(-14));
        const x = it.x + Math.sin(now / 1000 * (.25 + .2 * it.near) + it.phase) * (8 + 14 * it.near), size = 13 + 9 * it.near;
        const words = margin > 60 ? smooth(margin - 60, margin + 20, Math.min(x, width - x)) : 1;
        const over = foot ? smooth(foot.top + foot.height * .08, foot.top + foot.height * .34, it.y) : 0, haze = (.13 + .15 * it.near) * (it.warm ? 1.3 : 1) * (1 - .5 * words);
        pen.globalAlpha = shown * (haze + (.5 + .35 * it.near - haze) * over);
        pen.drawImage(stamps[it.mark + (it.warm ? MARKS.length : 0) + (over ? MARKS.length * INKS.length : 0)], x - size / 2, it.y - size / 2, size, size);
      }
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (still.matches) { canvas.width = 0; return; }
      measure(); last = performance.now(); frame = requestAnimationFrame(tick);
    };
    run();
    addEventListener("resize", run); still.addEventListener("change", run);
    return () => { cancelAnimationFrame(frame); removeEventListener("resize", run); still.removeEventListener("change", run); };
  }, []);

  return <canvas ref={sheet} className={s.snow} aria-hidden="true" />;
}
