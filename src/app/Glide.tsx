"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type RefObject } from "react";
import g from "./glide.module.css";

type Label = { text: string; x: number; y: number };
type Spot = { x: number; y: number; w: number; h: number };
/** Where the two ends of the drop are, and how fast each is going, in pixels and pixels a second. */
type Ends = { l: number; r: number; vl: number; vr: number };
type Parts = Record<"drop" | "tail" | "shade" | "left" | "middle" | "right" | "from" | "to" | "row" | "near" | "far", HTMLElement>;
type Pose = Record<keyof Parts, string>;

/** The end in front is on a tight spring and the one behind on a slack one, so that it stretches as it sets off: how tight, and how damped. */
const FRONT = [25, .8], BACK = [15.5, .88], TAIL = [13, 1];
/** How far the glass swells on the way, how much what is under it is magnified there, and how much thinner it gets for being stretched. */
const SWELL = .13, LENS = .1, THIN = .2;
/** Frames worked out for each second, and the steps each one is worked out in. */
const RATE = 60, STEPS = 4;
/** The middle reaches this far in under the two ends, so that no line shows where they meet. */
const LAP = 3;
/** What is seen through the glass stops this far inside its two ends. */
const EDGE = 2;
/** How far a finger moves before it is sliding and not pressing. One that only taps is never quite still. */
const SLIDE = 12;
/** The tail is drawn this long, and then drawn out or pushed in. */
const TAIL_LONG = 100;

/**
 * A row of choices with one drop of liquid glass over the chosen one. Whichever child is marked aria-current or
 * aria-pressed="true" has it; when the mark moves, the drop runs after it, and what it passes over is seen through it, blue
 * and a little larger. The glass follows Apple's.
 *
 * A phone has other things to do as a tab changes, so nothing here is worked out while the drop is moving. The whole run is
 * worked out as it sets off, and handed over as plain moves and stretches of a few pictures, which the graphics chip plays
 * by itself. That is why the drop comes in pieces: two round ends that only move, and a middle that is stretched between them.
 *
 * A finger, or a mouse held down, can also slide along the row and choose as it goes, each choice answered like a press.
 */
export default function Glide({ children, className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  const root = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [labels, setLabels] = useState<Label[]>([]);

  useEffect(() => {
    const row = root.current;
    if (!row) return;
    const find = () => {
      const on = row.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]');
      if (!on?.offsetWidth) { setSpot(null); return; }
      const next = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
      setSpot((now) => now && now.x === next.x && now.y === next.y && now.w === next.w && now.h === next.h ? now : next);
      const read = [...row.querySelectorAll<HTMLElement>("a, button")].map((choice) => ({ text: choice.textContent ?? "", x: choice.offsetLeft, y: choice.offsetTop }));
      setLabels((now) => JSON.stringify(now) === JSON.stringify(read) ? now : read);
    };
    // The first look comes from the observer itself, and again whenever a label changes width (a font arriving, a phone turning).
    const sizes = new ResizeObserver(find);
    sizes.observe(row);
    row.querySelectorAll("a, button").forEach((choice) => sizes.observe(choice));
    const marks = new MutationObserver(find);
    marks.observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed"] });
    // The light on the rim comes from wherever the mouse is.
    const shine = ({ pointerType, clientX, clientY }: PointerEvent) => {
      const box = pointerType === "mouse" && row.querySelector('[data-part="middle"]')?.getBoundingClientRect();
      if (box) row.style.setProperty("--light", `${Math.round(Math.atan2(clientY - box.y - box.height / 2, clientX - box.x - box.width / 2) * 180 / Math.PI + 90)}deg`);
    };
    row.addEventListener("pointermove", shine, { passive: true });
    return () => { sizes.disconnect(); marks.disconnect(); row.removeEventListener("pointermove", shine); };
  }, []);

  useEffect(() => {
    const row = root.current;
    if (!row) return;
    let finger = -1, from = 0, on: HTMLElement | undefined, slid = false;
    const under = (x: number) => [...row.querySelectorAll<HTMLElement>("a, button")].find((choice) => { const { left, right } = choice.getBoundingClientRect(); return x >= left && x < right; });
    const down = ({ pointerId, isPrimary, button, clientX }: PointerEvent) => { if (isPrimary && !button) { finger = pointerId; from = clientX; on = under(clientX); slid = false; } };
    const move = ({ pointerId, clientX }: PointerEvent) => {
      if (pointerId !== finger || (!slid && Math.abs(clientX - from) < SLIDE)) return;
      const next = under(clientX);
      if (!next || next === on) return;
      on = next; slid = true;
      next.click();
    };
    const up = ({ pointerId }: PointerEvent) => { if (pointerId === finger) finger = -1; };
    // A short slide can still end as a press on the choice it set out from, which would take it all back.
    const press = (event: MouseEvent) => { if (slid && event.isTrusted && event.detail && row.contains(event.target as Node)) { slid = false; event.preventDefault(); event.stopPropagation(); } };
    const still = (event: Event) => event.preventDefault();          // a link would be picked up and dragged away
    row.addEventListener("pointerdown", down); row.addEventListener("dragstart", still);
    addEventListener("click", press, true); addEventListener("pointermove", move, { passive: true }); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    return () => {
      row.removeEventListener("pointerdown", down); row.removeEventListener("dragstart", still);
      removeEventListener("click", press, true); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
    };
  }, []);

  return <div ref={root} className={`${g.glide} ${className}`} data-glass={spot ? "" : undefined} {...rest}>
    {children}
    {spot && <Drop row={root} spot={spot} labels={labels} />}
  </div>;
}

function Drop({ row, spot, labels }: { row: RefObject<HTMLDivElement | null>; spot: Spot; labels: Label[] }) {
  const { x, y, w, h } = spot, lit = useId();
  /** How much of the glass each end is: all of its curve, in whole pixels. */
  const round = Math.ceil(h / 2);
  /** What was last set off, so that a drop sent on before it has landed goes from where it is, at the speed it has. */
  const run = useRef<{ path: Ends[]; first: Animation | null }>({ path: [], first: null });
  const wide = Math.ceil(labels.reduce((most, label) => Math.max(most, label.x), 0) + 400);

  useLayoutEffect(() => {
    const parts = Object.fromEntries([...row.current?.querySelectorAll<HTMLElement>("[data-part]") ?? []].map((part) => [part.dataset.part, part])) as Parts;
    const { path, first } = run.current, last = path.at(-1), frame = first?.playState === "running" ? Number(first.currentTime) / 1000 * RATE : Infinity;
    const start = path[Math.min(path.length - 1, Math.round(frame))], end = { l: x, r: x + w, vl: 0, vr: 0 };
    const pose = poser(w, round, wide), rest = pose(end), names = Object.keys(parts) as (keyof Parts)[];
    for (const name of names) parts[name].style.transform = rest[name];
    // The same choice, only measured again: it is there already, or on its way.
    if (!start || !last || Math.abs(last.l + last.r - end.l - end.r) < 1) { if (!first) run.current.path = [end]; return; }
    for (const name of names) for (const old of parts[name].getAnimations()) old.cancel();
    run.current = { path: [end], first: null };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { ends, poses } = journey(start, end, pose), options = { duration: (poses.length - 1) / RATE * 1000 };
    const plays = names.map((name) => parts[name].animate(poses.map((at) => ({ transform: at[name] })), options));
    run.current = { path: ends, first: plays[0] };
  }, [row, x, w, h, round, wide]);

  const place = { top: y, height: h, "--round": `${round}px`, "--lap": `${LAP}px`, "--wide": `${w}px` } as CSSProperties;
  return <>
    <svg data-part="tail" className={g.tail} style={place} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <linearGradient id={lit} x2="0" y2="1"><stop /><stop offset=".22" /><stop offset=".78" /><stop offset="1" /></linearGradient>
      <path fill={`url(#${lit})`} d="M0 7C34 10 40 34 72 38C84 39 91 41 94 44Q99 50 94 56C91 59 84 61 72 62C40 66 34 90 0 93Z" />
    </svg>
    <i data-part="drop" className={g.drop} style={place} aria-hidden="true">
      <i data-part="shade" className={g.shade} />
      <i data-part="middle" className={g.middle}><i className={g.glass} /></i>
      <i data-part="left" className={g.left}><i className={g.glass} /></i>
      <i data-part="right" className={g.right}><i className={g.glass} /></i>
      <i data-part="from" className={g.window} style={{ width: wide }}><i data-part="to" className={g.window} style={{ width: wide }}>
        <i data-part="row" className={g.row}>{labels.map(({ text, x: at, y: down }) => <span key={text} style={{ left: at, top: down - y }}>{text}</span>)}</i>
      </i></i>
      <i data-part="near" className={`${g.left} ${g.rim}`}><i className={g.glass} /></i>
      <i data-part="far" className={`${g.right} ${g.rim}`}><i className={g.glass} /></i>
    </i>
  </>;
}

/**
 * Where every piece goes for the drop to reach from `l` to `r`. `tall` is how much taller it stands than at rest, `lens` how
 * much what is under it is magnified, and `tail` how far it trails behind, to the right if that is more than nothing.
 */
function poser(w: number, round: number, wide: number) {
  const px = (value: number) => `${value.toFixed(2)}px`, middle = w - 2 * round + 2 * LAP;
  return ({ l, r }: Ends, { tall = 1, lens = 1, tail = 0 } = {}): Pose => {
    // The two ends never pass each other, however hard the drop is squeezed.
    const right = Math.max(r, l + 2 * round), across = right - l, from = l + EDGE, to = right - EDGE - wide;
    return {
      drop: `scaleY(${tall.toFixed(4)})`,
      tail: `translateX(${px(tail > 0 ? right - round : l + round)}) scaleX(${(tail ? (tail + Math.sign(tail) * round) / TAIL_LONG : .001).toFixed(4)})`,
      shade: `translateX(${px(l)}) scaleX(${(across / w).toFixed(4)})`,
      left: `translateX(${px(l)})`,
      middle: `translateX(${px(l + round - LAP)}) scaleX(${((across - 2 * round + 2 * LAP) / middle).toFixed(4)})`,
      right: `translateX(${px(right - round)})`,
      // The rim of either end once more, over the words.
      near: `translateX(${px(l)})`,
      far: `translateX(${px(right - round)})`,
      // What shows through the glass is a second row of labels, cut off at one end by the first of these and at the other by the
      // second, and moved back by as much as those two have moved it. It is magnified from the middle of the drop.
      from: `translateX(${px(from)})`,
      to: `translateX(${px(to - from)})`,
      row: `translateX(${px((l + right) / 2 * (1 - lens) - to)}) scale(${lens.toFixed(4)})`,
    };
  };
}

/** The whole run from one place to another, worked out ahead, a frame at a time. */
function journey(from: Ends, to: Ends, pose: ReturnType<typeof poser>) {
  const step = 1 / RATE / STEPS, way = Math.sign(to.l + to.r - from.l - from.r) || 1, ends: Ends[] = [from], poses: Pose[] = [];
  const [ahead, behind] = way > 0 ? ["r", "l"] as const : ["l", "r"] as const, far = to.l + to.r - from.l - from.r, first = from.r - from.l, last = to.r - to.l;
  let l = from.l, r = from.r, vl = from.vl, vr = from.vr, end = behind === "l" ? l : r, speed = 0;
  poses.push(pose(from));
  for (let frame = 1; frame < RATE * 1.2; frame++) {
    for (let i = 0; i < STEPS; i++) {
      const pull = (at: number, going: number, aim: number, [tight, damp]: number[]) => tight * tight * (aim - at) - 2 * damp * tight * going;
      vl += pull(l, vl, to.l, ahead === "l" ? FRONT : BACK) * step; vr += pull(r, vr, to.r, ahead === "r" ? FRONT : BACK) * step;
      l += vl * step; r += vr * step;
      speed += pull(end, speed, to[behind], TAIL) * step; end += speed * step;
    }
    const done = Math.max(0, Math.min(1, (l + r - from.l - from.r) / far)), lift = Math.sin(Math.PI * done), stretch = (r - l) / (first + (last - first) * done) - 1;
    const back = Math.max(0, (behind === "l" ? l - end : end - r) - 3);
    if (Math.max(Math.abs(l - to.l), Math.abs(r - to.r), back) < .12 && Math.max(Math.abs(vl), Math.abs(vr)) < 5) break;
    ends.push({ l, r, vl, vr });
    poses.push(pose({ l, r, vl, vr }, { tall: 1 + SWELL * lift - THIN * Math.max(-.3, Math.min(.6, stretch)), lens: 1 + LENS * lift, tail: behind === "r" ? back : -back }));
  }
  ends.push(to); poses.push(pose(to));
  return { ends, poses };
}
