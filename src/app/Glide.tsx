"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type RefObject } from "react";
import { buzz } from "./answer";
import { grind, MIDDLE, SUN, type Piece } from "./glass";
import g from "./glide.module.css";
import { bandOf, girth, journey, KEY, poser, pull, RATE, SLICES, still, type Aim, type Glass, type Label, type Pose } from "./glide-run";

/** The row as it stands: its choices, and how far down in it they are and how tall. */
type Row = { labels: Label[]; top: number; high: number };

/** How far a finger moves before it is sliding and not pressing. One that only taps is never quite still. */
const SLIDE = 10;
/** The colors of a word come apart by up to this much at the ends of the glass, in pixels. */
const SPLIT = .8;

const choices = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>("a, button")];
const chosen = (all: HTMLElement[]) => all.findIndex((choice) => choice.hasAttribute("aria-current") || choice.getAttribute("aria-pressed") === "true");

/**
 * A row of choices with a piece of liquid glass on the chosen one. Whichever child is marked aria-current or
 * aria-pressed="true" has it. It follows Apple's: at rest it lies flat, clear, with the word in it as sharp as any other. Pressed,
 * it is lifted off the page and is a lens; it goes to what was pressed, bending the words it passes over, and is set down there.
 * And it can be taken hold of and slid along the row, under the finger all the while. What it is over when it is let go is chosen.
 *
 * A phone has other things to do as a tab changes, so nothing is worked out while the glass runs by itself: the whole run is
 * worked out as it sets off, and handed over as plain moves and stretches of a few pictures, which the graphics chip plays. That
 * is why the glass comes in pieces: two round ends that only move, and a middle that is stretched between them. It is why the
 * words are bent in slices too, each a narrow window on to a row of its own. A filter could do it in one, but it would be worked
 * out anew for every frame, and Safari does not draw it. Only under a finger is it moved a frame at a time, and then nothing
 * else is going on.
 */
export default function Glide({ children, className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  const root = useRef<HTMLDivElement>(null);
  const [row, setRow] = useState<Row | null>(null);
  const [on, setOn] = useState(-1);

  useEffect(() => {
    const site = root.current;
    if (!site) return;
    const find = () => {
      const all = choices(site), now = chosen(all), first = all[0];
      if (now < 0 || !first.offsetWidth) { setRow(null); return; }
      const next: Row = { top: first.offsetTop, high: first.offsetHeight, labels: all.map((choice) => ({ text: choice.textContent ?? "", x: choice.offsetLeft + parseFloat(getComputedStyle(choice).paddingLeft), from: choice.offsetLeft, to: choice.offsetLeft + choice.offsetWidth })) };
      setRow((was) => JSON.stringify(was) === JSON.stringify(next) ? was : next); setOn(now);
    };
    // The first look comes from the observer itself, and again whenever a label changes width (a font arriving, a phone turning).
    const sizes = new ResizeObserver(find);
    sizes.observe(site);
    for (const choice of choices(site)) sizes.observe(choice);
    const marks = new MutationObserver(find);
    marks.observe(site, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed"] });
    return () => { sizes.disconnect(); marks.disconnect(); };
  }, []);

  return <div ref={root} className={`${g.glide} ${className}`} data-glass={row ? "" : undefined} {...rest}>
    {children}
    {row && <Drop root={root} row={row} on={Math.min(on, row.labels.length - 1)} />}
  </div>;
}

/**
 * What moves the glass. `sit` puts it down on a choice at once, `go` runs it there, `press` runs it there and keeps it lifted, and
 * `follow` has it follow a finger.
 */
function drive(site: HTMLElement, { labels, high }: Row, wide: number) {
  const parts = Object.fromEntries([...site.querySelectorAll<HTMLElement>("[data-part]")].map((part) => [part.dataset.part, part])) as Record<string, HTMLElement>;
  const pose = poser(labels, high, wide, MIDDLE), calm = matchMedia("(prefers-reduced-motion: reduce)");
  let path: Glass[] = [], plays: Animation[] = [], held: { glass: Glass; aim: Aim } | null = null, frame = 0, last = 0;
  const place = (choice: number) => ({ l: labels[choice].from, r: labels[choice].to });
  const set = (at: Pose) => { for (const [name, { transform, opacity }] of Object.entries(at)) { parts[name].style.transform = transform; if (opacity !== undefined) parts[name].style.opacity = `${opacity}`; } };
  // The graphics chip has gone on playing also while the page was busy, and the page's own clock has not.
  const now = (): Glass => {
    if (held) return held.glass;
    const [play] = plays, past = play?.playState === "running" ? (performance.now() - Number(play.startTime ?? performance.now())) / 1000 * RATE : Infinity;
    return path[Math.min(path.length - 1, Math.max(0, Math.round(past)))];
  };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; held = null; delete site.dataset.held; for (const play of plays) play.cancel(); plays = []; };
  const run = (to: { l: number; r: number }, up: number) => {
    const end = path.at(-1);
    if (!held && end && end.l === to.l && end.r === to.r && end.up === up) return;                   // it is there, or on its way
    const next = journey(now(), to, up), poses = next.filter((_, frame) => frame % KEY === 0).map(pose);
    stop(); path = next; set(poses.at(-1)!);
    plays = Object.keys(poses[0]).map((name) => parts[name].animate(poses.map((at) => ({ ...at[name] })), { duration: (next.length - 1) / RATE * 1000 }));
  };
  const step = (time: number) => {
    frame = 0;
    if (!held) return;
    pull(held.glass, held.aim, Math.min(.034, Math.max(.001, (time - last) / 1000))); last = time;
    set(pose(held.glass));
    if (!still(held.glass, held.aim)) frame = requestAnimationFrame(step);
  };
  const sit = (choice: number) => { stop(); path = [{ ...place(choice), up: 0, vl: 0, vr: 0, vup: 0 }]; set(pose(path[0])); };
  return {
    now, stop, sit,
    go: (choice: number) => { if (calm.matches) sit(choice); else run(place(choice), 0); },
    press: (choice: number) => { if (!calm.matches) run(place(choice), 1); },
    follow: (aim: Aim) => {
      if (calm.matches) return;
      if (!held) { const glass = { ...now() }; stop(); held = { glass, aim }; site.dataset.held = ""; }
      held.aim = aim;
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    },
  };
}

function Drop({ root, row, on }: { root: RefObject<HTMLDivElement | null>; row: Row; on: number }) {
  const { labels, top, high } = row, round = Math.ceil(high / 2), band = bandOf(labels);
  const wide = Math.ceil(labels.reduce((most, label) => Math.max(most, label.to), 0) * 1.02);
  const home = useRef(on), glass = useRef<ReturnType<typeof drive> | null>(null);

  // Measured, or measured again: it is put where it belongs.
  useLayoutEffect(() => {
    const site = root.current;
    if (!site) return;
    const drop = glass.current = drive(site, row, wide), { labels } = row;
    drop.sit(home.current);

    // A finger, or the mouse. The glass answers as it comes down, and not only once it has gone up again.
    const middle = (choice: number) => (labels[choice].from + labels[choice].to) / 2, most = labels.length - 1;
    let finger = -1, from = 0, over = 0, shift = 0, slid = false, late = 0;
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const at = event.clientX - site.getBoundingClientRect().left, choice = labels.findIndex((label) => at >= label.from && at < label.to);
      slid = false;
      if (choice < 0) return;
      clearTimeout(late); finger = event.pointerId; from = event.clientX; over = choice; shift = middle(choice) - at;
      drop.press(choice);
    };
    const move = ({ pointerId, clientX }: PointerEvent) => {
      if (pointerId !== finger || (!slid && Math.abs(clientX - from) < SLIDE)) return;
      slid = true;
      // Past either end of the row it gives a little, and no more.
      const to = clientX - site.getBoundingClientRect().left + shift, kept = Math.max(middle(0), Math.min(middle(most), to)), at = kept + 8 * Math.tanh((to - kept) / 60), half = girth(labels, at) / 2;
      const next = labels.reduce((best, _, choice) => Math.abs(middle(choice) - at) < Math.abs(middle(best) - at) ? choice : best, 0);
      if (next !== over) { over = next; buzz("tap"); }
      drop.follow({ l: at - half, r: at + half, up: 1 });
    };
    // Let go of, it stays lifted over what it is on until that has been chosen, and is then set down on it (below). If it never is, it goes home.
    const back = () => { clearTimeout(late); late = window.setTimeout(() => drop.go(home.current), 700); };
    const up = ({ pointerId }: PointerEvent) => {
      if (pointerId !== finger) return;
      finger = -1;
      if (over === home.current) { drop.go(over); return; }
      if (slid) { drop.follow({ l: labels[over].from, r: labels[over].to, up: 1 }); choices(site)[over].click(); }
      back();
    };
    const cancel = ({ pointerId }: PointerEvent) => { if (pointerId === finger) { finger = -1; drop.go(home.current); } };
    // A slide can still end as a press on what it is let go over, which would choose twice.
    const press = (event: MouseEvent) => { if (slid && event.isTrusted && event.detail && site.contains(event.target as Node)) { slid = false; event.preventDefault(); event.stopPropagation(); } };
    const drag = (event: Event) => event.preventDefault();           // a link would be picked up and dragged away
    const menu = (event: Event) => { if (finger >= 0) event.preventDefault(); };                    // and one that is held down would open a menu
    site.addEventListener("pointerdown", down); site.addEventListener("dragstart", drag); site.addEventListener("contextmenu", menu);
    addEventListener("click", press, true); addEventListener("pointermove", move, { passive: true }); addEventListener("pointerup", up); addEventListener("pointercancel", cancel);
    return () => {
      drop.stop(); clearTimeout(late);
      site.removeEventListener("pointerdown", down); site.removeEventListener("dragstart", drag); site.removeEventListener("contextmenu", menu);
      removeEventListener("click", press, true); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", cancel);
    };
  }, [root, row, wide]);

  // Another one is chosen, however that came about.
  useLayoutEffect(() => { home.current = on; glass.current?.go(on); }, [on]);

  // The glass itself. The light on it comes from wherever the mouse is.
  useLayoutEffect(() => {
    const site = root.current;
    if (!site) return;
    const pieces: Piece[] = [...site.querySelectorAll<HTMLCanvasElement>("canvas")].map((canvas) => ({ canvas, side: Number(canvas.dataset.side) as Piece["side"], rim: canvas.dataset.rim !== undefined }));
    const dark = matchMedia("(prefers-color-scheme: dark)");
    let light = SUN, sun = SUN, frame = 0;
    const paint = () => grind(pieces, high, dark.matches, light);
    const turn = () => {
      frame = 0;
      const off = Math.atan2(Math.sin(sun - light), Math.cos(sun - light));                          // the shorter way round
      light += Math.abs(off) < .02 ? off : off * .16;
      paint();
      if (light !== sun && Math.abs(off) >= .02) frame = requestAnimationFrame(turn);
    };
    const shine = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = site.getBoundingClientRect(), { l, r } = glass.current?.now() ?? { l: 0, r: 0 };
      sun = event.type === "pointerleave" ? SUN : Math.atan2(event.clientY - box.top - top - high / 2, event.clientX - box.left - (l + r) / 2);
      frame ||= requestAnimationFrame(turn);
    };
    paint();
    dark.addEventListener("change", paint); addEventListener("resize", paint);
    site.addEventListener("pointermove", shine, { passive: true }); site.addEventListener("pointerleave", shine);
    return () => { cancelAnimationFrame(frame); dark.removeEventListener("change", paint); removeEventListener("resize", paint); site.removeEventListener("pointermove", shine); site.removeEventListener("pointerleave", shine); };
  }, [root, high, top]);

  // They are not in the page's text, where a search would find them all.
  const words = (name: string, split = 0) => <i data-part={name} className={g.row} style={{ width: wide, "--split": `${split.toFixed(2)}px` } as CSSProperties}>
    {labels.map((label) => <span key={label.text} data-text={label.text} style={{ left: label.x }} />)}
  </i>;
  const slices = SLICES.map((at, i) => ({ at: at * band, wide: ((SLICES[i + 1] ?? 1) - at) * band + .5, split: SPLIT * (1 - at) ** 1.6 }));

  return <i className={g.drop} style={{ top, height: high, "--round": `${round}px`, "--base": `${MIDDLE}px` } as CSSProperties} aria-hidden="true">
    <i data-part="shade" className={g.shade} /><i data-part="lift" className={`${g.shade} ${g.lift}`} />
    <canvas data-part="middle" data-side="0" className={g.middle} />
    <i data-part="left" className={g.end}><canvas data-side="-1" className={g.left} /></i>
    <i data-part="right" className={g.end}><canvas data-side="1" className={g.right} /></i>
    <i data-part="from" className={g.window} style={{ width: wide }}><i data-part="to" className={g.window} style={{ width: wide }}>{words("row")}</i></i>
    <i data-part="near" className={g.end}>
      {slices.map((slice, i) => <i key={i} className={g.slice} style={{ left: slice.at, width: slice.wide }}>{words(`near${i}`, slice.split)}</i>)}
      <canvas data-side="-1" data-rim="" className={g.left} />
    </i>
    <i data-part="far" className={g.end}>
      {slices.map((slice, i) => <i key={i} className={g.slice} style={{ left: -slice.at - slice.wide, width: slice.wide }}>{words(`far${i}`, -slice.split)}</i>)}
      <canvas data-side="1" data-rim="" className={g.right} />
    </i>
  </i>;
}
