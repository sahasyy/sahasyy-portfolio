"use client";

import { memo, useId, useMemo, type CSSProperties, type ReactNode } from "react";
import s from "./stamp.module.css";

/*
 * The seal under the visitor stub: a banknote-style guilloché built from plain trigonometry, in two inks.
 * Each band is its own layer at its own depth, so as the paper leans the seal opens up like something printed
 * in several passes. Read from the outside in: a crimped edge and a 24-hour dial with the visitor's time marked,
 * a ring of micro-type, a two-ink lace, braided rings, a sunburst, and a spirograph around an "S".
 */

const SIZE = 720, C = SIZE / 2, TAU = Math.PI * 2;
const BLUE = "#2E6FFF", ROSE = "#E8457A";
const MICRO = "Admit one · sahassharma.com · Nagpur → Bombay → Jersey City → Raleigh → Gaithersburg → Chicago → Dallas · keep being curious · ";

const at = (r: number, t: number) => `${(C + r * Math.sin(t)).toFixed(1)} ${(C - r * Math.cos(t)).toFixed(1)}`;

/** A closed curve whose radius follows `radius(t)` once around. */
function loop(radius: (t: number) => number, steps: number) {
  let d = "";
  for (let i = 0; i < steps; i++) d += `${i ? "L" : "M"}${at(radius(i / steps * TAU), i / steps * TAU)}`;
  return `${d}Z`;
}

/** A hypotrochoid (a spirograph): rolling radius `r` inside `R`, pen at `d`, traced for `turns` revolutions. */
function spirograph(R: number, r: number, d: number, turns: number, rotate: number) {
  let path = "";
  const steps = turns * 720;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps * TAU * turns;
    const x = (R - r) * Math.cos(t) + d * Math.cos((R - r) / r * t);
    const y = (R - r) * Math.sin(t) - d * Math.sin((R - r) / r * t);
    const a = Math.atan2(y, x) + rotate, m = Math.hypot(x, y);
    path += `${i ? "L" : "M"}${(C + m * Math.cos(a)).toFixed(1)} ${(C + m * Math.sin(a)).toFixed(1)}`;
  }
  return path;
}

function edge() {
  const crimp = loop((t) => 336 + 2.6 * Math.sin(144 * t), 1440);
  let ticks = "";
  for (let i = 0; i < 288; i++) {
    const t = i / 288 * TAU, inner = i % 12 === 0 ? 297 : i % 3 === 0 ? 306 : 312;
    ticks += `M${at(inner, t)}L${at(318, t)}`;
  }
  return { crimp, ticks };
}

const lace = (strands: number, base: number, swell: number, lobes: number, beat: number, phase: number) =>
  Array.from({ length: strands }, (_, k) => {
    const shift = k / strands * TAU + phase;
    return loop((t) => base + swell * Math.sin(lobes * t + shift) * (.62 + .38 * Math.cos(beat * t + shift)), 1440);
  });

const braid = () => Array.from({ length: 6 }, (_, ring) =>
  loop((t) => 150 + ring * 8 + 6 * (.7 + .3 * Math.cos(5 * t)) * Math.sin(40 * t + (ring % 2 ? Math.PI : 0)), 960));

function sunburst() {
  let d = "";
  for (let i = 0; i < 120; i++) {
    const t = i / 120 * TAU;
    d += i % 2 ? `M${at(114, t)}L${at(128, t)}` : `M${at(108, t)}L${at(134, t)}`;
  }
  return d;
}

function Layer({ depth, spin, delay, className, children }: { depth: number; spin: number; delay: number; className?: string; children: ReactNode }) {
  return <svg className={`${s.layer} ${className ?? ""}`} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ "--d": depth, "--spin": spin, "--delay": `${delay}ms` } as CSSProperties} aria-hidden="true" focusable="false">{children}</svg>;
}

/** `hour` is the visitor's local time of day (0–24); the dial marks it with a small rose pointer. */
export default memo(function Stamp({ hour }: { hour: number }) {
  const ring = useId();
  const art = useMemo(() => ({
    edge: edge(),
    rose: lace(24, 226, 24, 18, 3, 0),
    blue: lace(12, 226, 20, -12, 4, Math.PI / 12),
    braid: braid(),
    burst: sunburst(),
    coreBlue: spirograph(84, 31.5, 58, 3, 0),
    coreRose: spirograph(84, 31.5, 58, 3, Math.PI / 16),
  }), []);
  const pointer = hour / 24 * 360;

  return <div className={s.stamp} aria-hidden="true">
    <Layer depth={12} spin={4} delay={0}>
      <g fill="none" stroke={BLUE}>
        <circle className={s.draw} pathLength={1} cx={C} cy={C} r="344" strokeWidth=".8" />
        <path className={s.draw} pathLength={1} d={art.edge.crimp} strokeWidth=".7" />
        <circle className={s.draw} pathLength={1} cx={C} cy={C} r="326" strokeWidth=".6" />
        <path className={s.ink} d={art.edge.ticks} strokeWidth=".8" />
      </g>
      <g className={s.ink} fill={BLUE} fontSize="9" textAnchor="middle">
        {Array.from({ length: 12 }, (_, i) => <text key={i} x={C} y={C - 284} transform={`rotate(${i * 30} ${C} ${C})`}>{String(i * 2).padStart(2, "0")}</text>)}
      </g>
      <g className={s.pointer} style={{ transform: `rotate(${pointer}deg)` }}>
        <path d={`M${C} ${C - 320}l-4.5 -9h9Z`} fill={ROSE} />
        <path d={`M${C} ${C - 296}V${C - 330}`} stroke={ROSE} strokeWidth="1" />
      </g>
    </Layer>
    <Layer depth={18} spin={-7} delay={160} className={s.turning}>
      <g fill="none" stroke={BLUE} strokeWidth=".6">
        <circle className={s.draw} pathLength={1} cx={C} cy={C} r="280" />
        <circle className={s.draw} pathLength={1} cx={C} cy={C} r="256" />
      </g>
      <path id={ring} d={`M${C} ${C - 268}a268 268 0 1 1 -.01 0`} fill="none" />
      <text className={s.micro} fill={BLUE} fontSize="7">
        <textPath href={`#${ring}`} textLength={(TAU * 268 * .996).toFixed(1)} lengthAdjust="spacing">{MICRO.repeat(2).toUpperCase()}</textPath>
      </text>
    </Layer>
    <Layer depth={26} spin={-9} delay={320}>
      <g fill="none" strokeWidth=".55">
        {art.rose.map((d, i) => <path key={`r${i}`} className={s.draw} pathLength={1} d={d} stroke={ROSE} opacity=".55" />)}
        {art.blue.map((d, i) => <path key={`b${i}`} className={s.draw} pathLength={1} d={d} stroke={BLUE} opacity=".6" />)}
      </g>
    </Layer>
    <Layer depth={34} spin={12} delay={480}>
      <g fill="none" stroke={BLUE} strokeWidth=".7">
        {art.braid.map((d, i) => <path key={i} className={s.draw} pathLength={1} d={d} />)}
      </g>
    </Layer>
    <Layer depth={40} spin={0} delay={620}>
      <g fill="none" stroke={BLUE}>
        <circle className={s.draw} pathLength={1} cx={C} cy={C} r="136" strokeWidth=".6" />
        <path className={s.ink} d={art.burst} strokeWidth=".7" opacity=".7" />
        <circle className={s.draw} pathLength={1} cx={C} cy={C} r="104" strokeWidth=".6" />
      </g>
    </Layer>
    <Layer depth={48} spin={-16} delay={760}>
      <g fill="none" strokeWidth=".7">
        <path className={s.draw} pathLength={1} d={art.coreBlue} stroke={BLUE} />
        <path className={s.draw} pathLength={1} d={art.coreRose} stroke={ROSE} opacity=".7" />
      </g>
      <circle className={s.draw} pathLength={1} cx={C} cy={C} r="36" fill="none" stroke={BLUE} strokeWidth=".8" />
      <g className={s.ink} fill={BLUE} textAnchor="middle">
        <text className={s.monogram} x={C} y={C + 13} fontSize="40">S</text>
        <text className={s.est} x={C} y={C + 27} fontSize="6">EST · 2003</text>
      </g>
    </Layer>
  </div>;
});
