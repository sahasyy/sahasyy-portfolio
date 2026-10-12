"use client";

import Image from "next/image";
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from "react";
import { experiences, type Detail, type Experience } from "./portfolio-data";
import t from "./timeline.module.css";

const SPAN = 36;
const STEP_MS = 2600;
const SNAP_RADIUS = 95;
const items = [...experiences].sort((a, b) => a.start - b.start);
const last = items.length - 1;
const years = [2024, 2025, 2026];
const at = (month: number) => month / SPAN * 100;
const july = (year: number) => at((year - 2024) * 12 + 6);
const clamp = (value: number) => Math.min(100, Math.max(0, value));
const members = (...ids: string[]) => ids.map((id) => items.findIndex((item) => item.id === id)).sort((a, b) => a - b);

type GroupIcon = "systems" | "community";
const groups: { name: string; icon: GroupIcon; members: number[] }[] = [
  { name: "Engineering", icon: "systems", members: members("acm", "colossal", "tmobile") },
  { name: "Community", icon: "community", members: members("hackutd", "sola") },
];

const mediaFor = (item: Experience) => [
  { src: item.image, alt: `${item.title}, ${item.role}`, label: item.category as string },
  ...(item.images ?? []).map((image, i) => ({ ...image, label: `Field notes ${i + 1}` })),
];

function GroupGlyph({ name }: { name: GroupIcon }) {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "systems"
      ? <><rect x="2.5" y="2.5" width="11" height="4.5" rx="1.2" /><rect x="2.5" y="9" width="11" height="4.5" rx="1.2" /><path d="M5 4.75h.01M5 11.25h.01" strokeWidth="1.8" /></>
      : <><circle cx="6" cy="5.4" r="2.2" /><path d="M2 13.2a4 4 0 0 1 8 0" /><circle cx="11.4" cy="6.2" r="1.7" /><path d="M10.9 9.5a3.2 3.2 0 0 1 3.6 3.3" /></>}
  </svg>;
}

function Keyframe({ item, hidden }: { item: number; hidden?: boolean }) {
  return <span className={t.key} data-mark="" data-item={item} data-hidden={hidden || undefined} style={{ left: `${at(items[item].start)}%` }}><i /></span>;
}

function Band({ item, lit }: { item: number; lit: boolean }) {
  const { start, end } = items[item];
  return <span className={t.band} data-band="" data-item={item} data-lit={lit || undefined} style={{ left: `${at(start)}%`, width: `${at(end - start)}%` }}>
    <span className={t.bar} />
    <span className={t.key} data-mark="" data-item={item} style={{ left: 0 }}><i /></span>
    <span className={t.key} data-mark="" data-item={item} style={{ left: "100%" }}><i /></span>
  </span>;
}

type AnchorName = "media" | "tabs" | "timeline" | "card";
type NoteSpec = { side: "left" | "right"; anchor: AnchorName; kind: "area" | "point" | "out"; at?: number; title: string; lines: string[]; sketch?: [path: string, opacity: number][] };

// Pencil asides in the wide margins, each tied to the part of the card it explains.
const notes: NoteSpec[] = [
  { side: "left", anchor: "media", kind: "area", title: "the frame", lines: ["one picture a chapter.", "the tabs flip to", "field notes."],
    sketch: [["M10 8H84V50H10Z", .85], ["M10 42 30 25l13 11 11-8 30 18", .7], ["M61 19a5 5 0 1 0 10 0a5 5 0 1 0-10 0", .6], ["M10 57H84M10 54v6M84 54v6", .4]] },
  { side: "right", anchor: "tabs", kind: "point", title: "field notes", lines: ["most chapters keep", "a few extra pictures."],
    sketch: [["M15 20h22a7 7 0 0 1 0 14H15a7 7 0 0 1 0-14Z", .85], ["M12.4 27a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0", .8], ["M56 20h16a7 7 0 0 1 0 14H56a7 7 0 0 1 0-14Z", .55], ["M91 20h12a7 7 0 0 1 0 14H91a7 7 0 0 1 0-14Z", .4], ["M8 44c12 5 26 5 36 0", .6]] },
  { side: "left", anchor: "timeline", kind: "area", title: "keyframes", lines: ["a diamond is the month", "a chapter began.", "the bar, to its end."],
    sketch: [["M4 44H116", .4], ["M26 23l8 8-8 8-8-8Z", .85], ["M34 30H86M34 32H86", .7], ["M94 23l8 8-8 8-8-8Z", .85], ["M26 48v8M94 48v8", .45]] },
  { side: "right", anchor: "timeline", kind: "point", at: .75, title: "two tracks", lines: ["engineering on top,", "community below."],
    sketch: [["M6 20H114M6 46H114", .45], ["M30 15l5 5-5 5-5-5Z", .8], ["M78 15l5 5-5 5-5-5Z", .8], ["M50 41l5 5-5 5-5-5Z", .8], ["M64 9V58", .55], ["M60 3h8v4l-4 3-4-3Z", .7]] },
  { side: "right", anchor: "card", kind: "out", at: .3, title: "N.B.", lines: ["this drawing is live.", "pull the playhead,", "pick a keyframe."] },
];
const LEADER = "M7 2.5C12 24 52 35 147.5 33.5";
const ARROW = "M142.2 30.3 147.5 33.5 142.3 36.6";

function MarginNote({ note, index }: { note: NoteSpec; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [written, setWritten] = useState(false);
  const mask = `leader${useId().replace(/[^\w-]/g, "")}`;
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setWritten(true);
      observer.disconnect();
    }, { threshold: .6 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const timing = { "--written": `${60 + (note.lines.length + 1) * 75}ms` } as CSSProperties;
  return <>
    <div ref={ref} className={t.note} data-note={index} data-side={note.side} data-kind={note.kind} data-written={written || undefined} style={timing}>
      <p className={t.noteText}>
        {[note.title, ...note.lines].map((line, i) => {
          const Line = i === 0 ? "b" : "span";
          return <Line key={line} className={t.noteLine} style={{ "--i": i } as CSSProperties}>{line}</Line>;
        })}
      </p>
      {note.sketch && <svg className={t.sketch} viewBox="0 0 120 62" fill="none" stroke="currentColor" strokeWidth=".9" strokeLinecap="round" strokeLinejoin="round">
        {note.sketch.map(([path, opacity]) => <path key={path} d={path} opacity={opacity} pathLength={1} />)}
      </svg>}
      <svg className={t.leader} viewBox="0 0 150 38">
        <defs><mask id={mask} maskUnits="userSpaceOnUse" x="-6" y="-6" width="162" height="50"><path className={t.leaderMask} d={LEADER} pathLength={1} /></mask></defs>
        <g mask={`url(#${mask})`}>
          <path className={t.leaderSoft} d={LEADER} transform="translate(.7 .9)" />
          <path className={t.leaderDash} d={LEADER} />
        </g>
        <path className={t.leaderArrow} d={ARROW} pathLength={1} />
      </svg>
    </div>
    {note.kind !== "point" && <span className={t.bracket} data-bracket={index} data-side={note.side} data-kind={note.kind} data-written={written || undefined} style={timing} />}
  </>;
}

function MarginNotes({ media, tabs, timeline, card }: Record<AnchorName, RefObject<HTMLElement | null>>) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const layer = ref.current;
    const root = layer?.parentElement;
    if (!layer || !root) return;
    const anchors = { media, tabs, timeline, card };
    const offsetIn = (node: HTMLElement) => {
      let top = 0;
      for (let current: HTMLElement | null = node; current && current !== root; current = current.offsetParent as HTMLElement | null) top += current.offsetTop;
      return top;
    };
    const place = () => {
      if (!layer.offsetParent) return;
      const placed = notes.flatMap((note, i) => {
        const anchor = anchors[note.anchor].current;
        const element = layer.querySelector<HTMLElement>(`[data-note="${i}"]`);
        if (!anchor || !element) return [];
        const top = offsetIn(anchor);
        return [{ i, note, element, top, height: anchor.offsetHeight, y: top + anchor.offsetHeight * (note.at ?? .5) }];
      });
      // Anchors can sit closer together than the notes are tall; lift the upper note rather than overlap.
      for (const side of ["left", "right"]) {
        let floor = Infinity;
        for (const entry of placed.filter((p) => p.note.side === side).sort((a, b) => b.y - a.y)) {
          entry.y = Math.min(entry.y, floor - 14);
          floor = entry.y - entry.element.offsetHeight;
        }
      }
      for (const { i, element, top, height, y } of placed) {
        element.style.top = `${y}px`;
        const bracket = layer.querySelector<HTMLElement>(`[data-bracket="${i}"]`);
        if (bracket) { bracket.style.top = `${top}px`; bracket.style.height = `${height}px`; }
      }
    };
    const observer = new ResizeObserver(place);
    [root, ...layer.querySelectorAll<HTMLElement>("[data-note]"), ...Object.values(anchors).map((anchor) => anchor.current)].forEach((node) => node && observer.observe(node));
    return () => observer.disconnect();
  }, [media, tabs, timeline, card]);
  return <div ref={ref} className={t.notes} aria-hidden="true">{notes.map((note, i) => <MarginNote key={note.title} note={note} index={i} />)}</div>;
}

export default function ExperienceTimeline({ onOpen }: { onOpen: (detail: Detail) => void }) {
  const [index, setIndex] = useState(0);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const cardRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const tabsRowRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLSpanElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLSpanElement>(null);
  const trailRef = useRef<HTMLSpanElement>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);
  const scrubberRef = useRef<HTMLDivElement>(null);
  const nearRef = useRef<HTMLElement | null>(null);

  const indexRef = useRef(0);
  const interacted = useRef(false);
  const inView = useRef(false);
  const drag = useRef<{ touch: boolean; moved: boolean; x: number } | null>(null);
  const motion = useRef({ head: at(items[0].start), tail: at(items[0].start), target: at(items[0].start), dragging: false, frame: 0, reduce: false });

  const item = items[index];
  const media = mediaFor(item);

  const go = useCallback((next: number, byUser = true) => {
    indexRef.current = next;
    setIndex(next);
    setMediaIndex(0);
    if (byUser) { interacted.current = true; setPlaying(false); }
  }, []);
  const step = useCallback((direction: number) => go((indexRef.current + direction + items.length) % items.length), [go]);
  const pause = () => { interacted.current = true; setPlaying(false); };
  const togglePlay = () => {
    interacted.current = true;
    if (playing) { setPlaying(false); return; }
    if (indexRef.current === last) go(0, false);
    setPlaying(true);
  };

  const paint = useCallback(() => {
    const { head, tail } = motion.current;
    const headNode = headRef.current, trail = trailRef.current;
    if (!headNode || !trail) return;
    const gap = Math.abs(head - tail);
    headNode.style.transform = `translateX(${head}%)`;
    trail.style.transform = `translateX(${Math.min(head, tail)}%) scaleX(${gap / 100})`;
    trail.dataset.dir = head >= tail ? "right" : "left";
    trail.toggleAttribute("data-on", gap > .2);
  }, []);

  const glide = useCallback((target: number) => {
    const m = motion.current;
    m.target = target;
    if (m.reduce) { m.head = m.tail = target; paint(); return; }
    if (m.frame) return;
    let previous = 0;
    const tick = (now: number) => {
      // Rates are per 60Hz frame; scale them so 120Hz screens glide at the same pace.
      const frames = previous ? Math.min(4, (now - previous) / (1000 / 60)) : 1;
      const rate = (perFrame: number) => 1 - (1 - perFrame) ** frames;
      previous = now;
      m.head += (m.target - m.head) * rate(m.dragging ? .62 : .075);
      m.tail += (m.head - m.tail) * rate(.045);
      const settled = Math.abs(m.target - m.head) < .02 && Math.abs(m.head - m.tail) < .2;
      if (settled) m.head = m.tail = m.target;
      paint();
      m.frame = settled ? 0 : requestAnimationFrame(tick);
    };
    m.frame = requestAnimationFrame(tick);
  }, [paint]);

  useEffect(() => {
    const m = motion.current;
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { m.reduce = query.matches; };
    sync();
    query.addEventListener("change", sync);
    return () => { query.removeEventListener("change", sync); cancelAnimationFrame(m.frame); m.frame = 0; };
  }, []);

  useEffect(() => {
    if (!motion.current.dragging) glide(at(items[index].start));
  }, [index, glide]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      const next = Math.min(indexRef.current + 1, last);
      go(next, false);
      if (next === last) setPlaying(false);
    }, STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index, go]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    let armed = true;
    let ratio = 0;
    const autostart = () => {
      if (!armed || ratio < .4 || document.hidden) return;
      armed = false;
      if (!interacted.current && !motion.current.reduce) setPlaying(true);
    };
    const observer = new IntersectionObserver(([entry]) => {
      ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
      inView.current = ratio >= .2;
      autostart();
    }, { threshold: [0, .2, .4, .6] });
    observer.observe(card);
    const visibility = () => { if (document.hidden) setPlaying(false); else autostart(); };
    document.addEventListener("visibilitychange", visibility);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", visibility); };
  }, []);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!inView.current || document.querySelector("dialog[open]")) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false']), dialog, [role='dialog']")) return;
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [step]);

  useLayoutEffect(() => {
    const tabs = tabsRef.current, outline = outlineRef.current;
    if (!tabs || !outline) return;
    const place = () => {
      const active = tabs.querySelector<HTMLElement>("[aria-pressed='true']");
      if (!active) return;
      outline.style.transform = `translateX(${active.offsetLeft}px)`;
      outline.style.width = `${active.offsetWidth}px`;
      outline.style.top = `${active.offsetTop}px`;
      outline.style.height = `${active.offsetHeight}px`;
    };
    place();
    // The first placement lands without travelling; only later moves slide.
    const frame = requestAnimationFrame(() => outline.setAttribute("data-ready", ""));
    const observer = new ResizeObserver(place);
    observer.observe(tabs);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [index, mediaIndex]);

  const nearest = (x: number, y: number) => {
    const timeline = timelineRef.current;
    let best: { item: number; x: number; mark: HTMLElement | null } | null = null;
    let bestDistance = SNAP_RADIUS;
    if (!timeline) return best;
    for (const mark of timeline.querySelectorAll<HTMLElement>("[data-mark]")) {
      if (mark.hasAttribute("data-hidden")) continue;
      const box = mark.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const distance = Math.hypot(x - cx, 2.2 * (y - (box.top + box.height / 2)));
      if (distance < bestDistance) { bestDistance = distance; best = { item: Number(mark.dataset.item), x: cx, mark }; }
    }
    for (const band of timeline.querySelectorAll<HTMLElement>("[data-band]")) {
      const box = band.getBoundingClientRect();
      if (x < box.left || x > box.right) continue;
      const distance = 6 * 2.2 * Math.abs(y - box.top);
      if (distance < bestDistance) { bestDistance = distance; best = { item: Number(band.dataset.item), x, mark: null }; }
    }
    return best;
  };

  const setNear = (mark: HTMLElement | null) => {
    if (nearRef.current === mark) return;
    nearRef.current?.removeAttribute("data-near");
    mark?.setAttribute("data-near", "");
    nearRef.current = mark;
  };
  const unhover = () => { setNear(null); ghostRef.current?.removeAttribute("data-on"); };
  const hover = (event: PointerEvent<HTMLDivElement>) => {
    const ghost = ghostRef.current, box = layerRef.current?.getBoundingClientRect();
    if (!ghost || !box) return;
    const overLabel = event.target instanceof Element && event.target.closest("[data-label]");
    const hit = overLabel || event.clientX < box.left - 12 || event.clientX > box.right + 12 ? null : nearest(event.clientX, event.clientY);
    setNear(hit?.mark ?? null);
    if (!hit) { ghost.removeAttribute("data-on"); return; }
    const position = `translateX(${clamp((hit.x - box.left) / box.width * 100)}%)`;
    if (ghost.hasAttribute("data-on")) { ghost.style.transform = position; return; }
    ghost.style.transition = "none";
    ghost.style.transform = position;
    ghost.getBoundingClientRect();
    ghost.style.transition = "";
    ghost.setAttribute("data-on", "");
  };

  const scrub = (x: number, y: number) => {
    const box = layerRef.current?.getBoundingClientRect();
    if (!box) return;
    pause();
    glide(clamp((x - box.left) / box.width * 100));
    const hit = nearest(x, y);
    if (hit && hit.item !== indexRef.current) go(hit.item);
  };
  const startScrub = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest("[data-label]")) return;
    const box = layerRef.current?.getBoundingClientRect();
    if (!box || event.clientX < box.left - 12 || event.clientX > box.right + 12) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.setAttribute("data-scrubbing", "");
    motion.current.dragging = true;
    unhover();
    // A finger may be starting a page scroll, so touch waits for movement (or a tap) before choosing.
    drag.current = { touch: event.pointerType !== "mouse", moved: false, x: event.clientX };
    if (!drag.current.touch) scrub(event.clientX, event.clientY);
  };
  const moveScrub = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (gesture) {
      if (gesture.touch && !gesture.moved && Math.abs(event.clientX - gesture.x) < 6) return;
      gesture.moved = true;
      scrub(event.clientX, event.clientY);
      return;
    }
    if (event.pointerType === "mouse") hover(event);
  };
  const endScrub = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture) return;
    if (event.type === "pointerup" && gesture.touch && !gesture.moved) scrub(event.clientX, event.clientY);
    drag.current = null;
    motion.current.dragging = false;
    event.currentTarget.removeAttribute("data-scrubbing");
    glide(at(items[indexRef.current].start));
  };

  const scrubPhone = (event: PointerEvent<HTMLDivElement>) => {
    const scrubber = scrubberRef.current;
    if (!scrubber) return;
    const box = scrubber.getBoundingClientRect();
    const position = clamp((event.clientX - box.left) / box.width * 100);
    scrubber.style.setProperty("--drag", `${position}%`);
    const closest = items.reduce((best, entry, i) => Math.abs(at(entry.start) - position) < Math.abs(at(items[best].start) - position) ? i : best, 0);
    if (closest !== indexRef.current) go(closest);
  };
  const endPhoneScrub = (event: PointerEvent<HTMLDivElement>) => { scrubberRef.current?.removeAttribute("data-dragging"); event.currentTarget.releasePointerCapture?.(event.pointerId); };

  const openProject = (className: string) => <button type="button" className={`${t.open} ${className}`} onClick={() => onOpen(item)} aria-label={`Open project, ${item.title}`}>Open project <span aria-hidden="true">→</span></button>;

  return <div className={t.root} data-timeline="">
    <MarginNotes media={mediaRef} tabs={tabsRowRef} timeline={timelineRef} card={cardRef} />
    <div ref={cardRef} className={t.card} data-reveal="" style={{ "--reveal-delay": "360ms" } as CSSProperties}>
      <div ref={mediaRef} className={t.media}>
        {items.map((entry, i) => mediaFor(entry).map((picture, j) => (j === 0 || i === index) &&
          <Image key={picture.src} src={picture.src} alt={i === index && j === mediaIndex ? picture.alt : ""} fill sizes="(max-width: 760px) 100vw, 1004px" data-active={i === index && j === mediaIndex ? "" : undefined} />))}
      </div>

      <div className={t.props} aria-live={playing ? "off" : "polite"}>
        <div className={t.propsRow}><h3 className={t.title}>{item.title}</h3><span className={t.date}>{item.dates}</span></div>
        <p className={t.desc}>{item.description}</p>
        {openProject(t.openPhone)}
      </div>

      <div ref={tabsRowRef} className={t.tabsRow}>
        <div ref={tabsRef} className={t.tabs} role="group" aria-label={`Pictures from ${item.title}`}>
          <span ref={outlineRef} className={t.outline} aria-hidden="true" />
          {media.map((picture, i) => <button key={`${item.id}-${i}`} type="button" className={t.tab} aria-pressed={i === mediaIndex} onClick={() => { pause(); setMediaIndex(i); }}>{picture.label}</button>)}
        </div>
        {openProject(t.openWide)}
      </div>

      <div className={t.transport}>
        <button type="button" className={t.button} onClick={togglePlay} aria-label={playing ? "Pause the changelog" : "Play the changelog"}>
          <span key={playing ? "pause" : "play"} className={t.glyph} aria-hidden="true">{playing ? "❚❚" : "▶︎"}</span>
        </button>
        <button type="button" className={t.button} onClick={() => step(-1)} aria-label="Previous chapter"><span aria-hidden="true">←</span></button>
        <button type="button" className={t.button} onClick={() => step(1)} aria-label="Next chapter"><span aria-hidden="true">→</span></button>
        <span className={t.counter}>
          <span className={t.counterDates}>{`${item.dates}  ·  `}</span>
          {String(index + 1).split("").map((digit, i) => <span key={`${index}-${i}`} className={t.digit} style={{ animationDelay: `${i * 40}ms` }}>{digit}</span>)}
          {` of ${items.length}`}
        </span>
      </div>

      <input className={t.range} type="range" min={0} max={last} step={1} value={index} aria-label="Changelog timeline"
        aria-valuetext={`${item.title}, ${item.dates}, ${index + 1} of ${items.length}`} onChange={(event) => go(Number(event.currentTarget.value))} />

      <div ref={scrubberRef} className={t.scrubber} aria-hidden="true">
        <span className={t.scrubFill} style={{ transform: `scaleX(${item.start / SPAN})` }} />
        {years.map((year) => <span key={year} className={t.scrubYear} style={{ left: `${july(year)}%` }}>{year}</span>)}
        <span className={t.scrubDot} style={{ "--at": `${at(item.start)}%` } as CSSProperties}><i /></span>
        <div className={t.scrubBand}
          onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); scrubberRef.current?.setAttribute("data-dragging", ""); pause(); scrubPhone(event); }}
          onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) scrubPhone(event); }}
          onPointerUp={endPhoneScrub} onPointerCancel={endPhoneScrub} />
      </div>

      <div ref={timelineRef} className={t.timeline} onPointerDown={startScrub} onPointerMove={moveScrub} onPointerUp={endScrub} onPointerCancel={endScrub} onLostPointerCapture={endScrub} onPointerLeave={unhover}>
        <div className={t.ruler} aria-hidden="true">
          <div className={t.rulerTrack}>
            {years.map((year) => <span key={year} className={t.year} style={{ left: `${july(year)}%` }}>{year}</span>)}
            <i className={t.ticks} />
          </div>
        </div>
        <div className={t.rows}>
          {groups.map((group) => {
            const open = !!expanded[group.name];
            const hot = group.members.includes(index);
            return <Fragment key={group.name}>
              <div className={t.row} data-hot={hot || undefined}>
                <button type="button" className={`${t.label} ${t.groupLabel}`} data-label="" aria-expanded={open}
                  onClick={() => { pause(); setExpanded((state) => ({ ...state, [group.name]: !state[group.name] })); }}>
                  <span className={t.twisty} aria-hidden="true"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 2.75 7.75 6 4.5 9.25" /></svg></span>
                  <span className={t.icon}><GroupGlyph name={group.icon} /></span>
                  {group.name}
                </button>
                <div className={t.track} aria-hidden="true">
                  {group.members.map((member) => <Keyframe key={member} item={member} hidden={member === index} />)}
                  {hot && <Band item={index} lit />}
                </div>
              </div>
              {open && group.members.map((member, n) => <div key={items[member].id} className={t.row} data-child="" data-hot={hot || undefined}>
                <button type="button" className={`${t.label} ${t.childLabel}`} data-label="" data-last={n === group.members.length - 1 || undefined} aria-pressed={member === index} onClick={() => go(member)}>
                  <span className={t.rail} aria-hidden="true" />{items[member].title}
                </button>
                <div className={t.track} aria-hidden="true"><Band item={member} lit={member === index} /></div>
              </div>)}
            </Fragment>;
          })}
        </div>
        <i className={t.divider} aria-hidden="true" />
        <div ref={layerRef} className={t.layer} aria-hidden="true">
          <span ref={trailRef} className={t.trail} />
          <span ref={ghostRef} className={t.ghost}><i /><b /></span>
          <span ref={headRef} className={t.head}><i /><b /></span>
        </div>
      </div>
    </div>
    <p className={t.nb}><b>N.B.</b> this drawing is live. pull the playhead, pick a keyframe, follow a thread.</p>
  </div>;
}
