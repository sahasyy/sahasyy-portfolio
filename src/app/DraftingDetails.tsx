"use client";

import Image from "./PortfolioMedia";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Detail } from "./portfolio-data";
import { interests } from "./portfolio-data";
import s from "./drafting.module.css";

const places = [
  { title: "Bombay", code: "BOM", lat: 19.076, lon: 72.878, note: "Where it began", image: "/mumbai.jpg", coordinates: "19°04′34″ N 72°52′40″ E" },
  { title: "Jersey City", code: "JYC", lat: 40.728, lon: -74.078, note: "Where I grew up", image: "/jersey.jpg", coordinates: "40°43′41″ N 74°04′41″ W" },
  { title: "Dallas", code: "DFW", lat: 32.777, lon: -96.797, note: "Where I am now", image: "/dallas.jpg", coordinates: "32°46′37″ N 96°47′49″ W" },
];

export function GeoLabel({ place }: { place: number }) {
  const city = places[place];
  return <span className={s.geo} tabIndex={0}>{city.title}<span className={s.geoTooltip} role="tooltip"><span className={s.geoImage}><Image src={city.image} alt="" fill sizes="164px" /></span><span>{city.coordinates}</span></span></span>;
}

const lifeMilestones: Record<number, string> = {
  2003: "Born in Nagpur",
  2024: "ACM Research. The first research team.",
  2025: "HackUTD, Sola, and a lot of building.",
  2026: "Machine learning at Colossal and T-Mobile.",
};

export function LifeStrip() {
  const [year, setYear] = useState(2026);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setYear(new Date().getFullYear()), 0);
    return () => clearTimeout(timer);
  }, []);
  const caption = selected === null ? "" : `${selected} · ${lifeMilestones[selected] ?? (selected > year ? "Still to be written." : selected === year ? "This chapter, right now." : "A year along the way.")}`;
  return <div className={s.life} aria-label="The years, starting in 2003">
    <div className={s.lifeStrip} onPointerLeave={() => setSelected(null)}>
      {Array.from({ length: 60 }, (_, index) => {
        const value = 2003 + index;
        return <button key={value} className={`${s.lifeCell} ${value < year ? s.lived : ""} ${value === year ? s.living : ""} ${lifeMilestones[value] ? s.milestone : ""}`} tabIndex={value === (selected ?? year) ? 0 : -1} aria-label={`${value}${lifeMilestones[value] ? `: ${lifeMilestones[value]}` : value > year ? ": Still to be written" : ""}`} onFocus={() => setSelected(value)} onBlur={() => setSelected(null)} onPointerEnter={() => setSelected(value)} onClick={() => setSelected(value)} onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? 59 : Math.max(0, Math.min(59, index + (event.key === "ArrowRight" ? 1 : -1)));
          event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
        }} />;
      })}
      <span className={`${s.lifeTip} ${selected !== null ? s.lifeTipOpen : ""}`} style={{ "--tip-at": `${Math.max(12, Math.min(88, ((selected ?? 2003) - 2003) / 59 * 100))}%` } as CSSProperties} role="status">{caption}</span>
    </div>
  </div>;
}

export function PageMinimap({ active, sheets, src }: { active: string; sheets: { id: string; name: string; icon: string }[]; src: string }) {
  const sections = sheets.map((sheet) => sheet.id);
  const currentSheet = sheets.find((sheet) => sheet.id === active) ?? sheets[0];
  const dock = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLIFrameElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [height, setHeight] = useState(500);
  const [miniWidth, setMiniWidth] = useState(88);
  const frameObserver = useRef<ResizeObserver | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function reveal() {
    clearTimeout(hideTimer.current);
    if (dock.current) dock.current.dataset.live = "true";
    hideTimer.current = setTimeout(() => { if (dock.current) delete dock.current.dataset.live; }, 1800);
  }

  useEffect(() => {
    const media = matchMedia("(min-width: 1100px) and (pointer: fine)");
    let timer = 0;
    const update = () => {
      clearTimeout(timer);
      if (!media.matches) { setEnabled(false); return; }
      if (document.querySelector('[data-intro="ready"]')) timer = window.setTimeout(() => setEnabled(true), 1000);
    };
    timer = window.setTimeout(update, 0);
    window.addEventListener("portfolio:intro-ready", update);
    media.addEventListener("change", update);
    return () => { clearTimeout(timer); clearTimeout(hideTimer.current); window.removeEventListener("portfolio:intro-ready", update); media.removeEventListener("change", update); frameObserver.current?.disconnect(); };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const full = document.documentElement.scrollHeight;
        viewport.current?.style.setProperty("top", `${window.scrollY / full * 100}%`);
        viewport.current?.style.setProperty("height", `${window.innerHeight / full * 100}%`);
      });
    };
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("scroll", reveal, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("scroll", update); window.removeEventListener("scroll", reveal); window.removeEventListener("resize", update); };
  }, [enabled]);

  function measure() {
    const frame = ref.current;
    const doc = frame?.contentDocument;
    if (!frame || !doc) return;
    frameObserver.current?.disconnect();
    const resize = () => {
      const docHeight = doc.querySelector("main")?.parentElement?.scrollHeight ?? doc.documentElement.scrollHeight;
      const scale = Math.min(88 / 1440, window.innerHeight * .8 / docHeight);
      frame.style.transform = `scale(${scale})`;
      frame.style.height = `${docHeight}px`;
      setMiniWidth(1440 * scale);
      setHeight(docHeight * scale);
      setReady(true);
    };
    frameObserver.current = new ResizeObserver(resize);
    frameObserver.current.observe(doc.body);
    resize();
  }

  function seek(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const amount = (event.clientY - bounds.top) / bounds.height;
    window.scrollTo({ top: Math.max(0, amount * document.documentElement.scrollHeight - innerHeight / 2), behavior: "instant" });
  }

  if (!enabled) return null;
  return <div ref={dock} className={s.minimapDock} onPointerEnter={reveal} onFocus={reveal}><aside className={`${s.minimap} ${ready ? s.mapReady : ""}`} style={{ width: miniWidth, height }} aria-label="Page overview">
    <div className={s.mapLabel}><span aria-hidden="true">{currentSheet.icon}</span>{currentSheet.name}</div>
    <iframe ref={ref} src={src} title="Miniature page preview" tabIndex={-1} aria-hidden="true" onLoad={measure} />
    <div className={s.mapSeek} role="slider" aria-label="Scroll through page overview" aria-valuemin={1} aria-valuemax={sections.length} aria-valuenow={sections.indexOf(active) + 1} aria-valuetext={currentSheet.name} tabIndex={0}
      onPointerDown={(event) => { dragging.current = true; event.currentTarget.setPointerCapture(event.pointerId); seek(event); }}
      onPointerMove={(event) => { if (dragging.current) seek(event); }}
      onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}
      onKeyDown={(event) => {
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const current = sections.indexOf(active);
          const index = event.key === "Home" ? 0 : event.key === "End" ? sections.length - 1 : Math.max(0, Math.min(sections.length - 1, current + (event.key === "ArrowDown" ? 1 : -1)));
          document.getElementById(sections[index])?.scrollIntoView();
        }
      }}><div ref={viewport} className={s.mapViewport} /></div>
  </aside></div>;
}

// x is measured from the column's left edge (negative reaches into the margin), y from the top of the section.
// Photos without a desk position join the pile below the list.
const photographs = [
  { src: "/me.jpg", caption: "somewhere in between", ratio: 1, width: 172, turn: -3, desk: { x: 640, y: 96 }, detail: -1 },
  { src: "/dallas.jpg", caption: "for the time being", ratio: .667, width: 222, turn: 3, desk: { x: 792, y: 52 }, detail: -1 },
  { src: "/idris-ling.jpg", caption: "the best company", ratio: .94, width: 166, turn: -2, desk: { x: 968, y: 124 }, detail: -1 },
  { src: "/jersey.jpg", caption: "a place called home", ratio: 1.08, width: 152, turn: 4, desk: { x: 676, y: 318 }, detail: -1 },
  { src: "/hackutd2-drawer.jpg", caption: "lost in the pages", ratio: .667, width: 232, turn: -2, desk: { x: 824, y: 296 }, detail: -1 },
  { src: "/utdallas.jpg", caption: "the next chapter", ratio: .97, width: 150, turn: 3, desk: { x: 1012, y: 350 }, detail: -1 },
  { src: "/mumbai.jpg", caption: "Bombay, always", ratio: 1.03, width: 152, turn: -4, desk: { x: -186, y: 206 }, detail: -1 },
  { src: "/sketch-card.jpg", caption: "one more page", ratio: .83, width: 162, turn: 3, desk: { x: -178, y: 430 }, detail: 0 },
  { src: "/cooking.jpg", caption: "made with love", ratio: .71, width: 212, turn: -3, desk: { x: -150, y: 636 }, detail: 1 },
  { src: "/poetry.png", caption: "a thought, on paper", ratio: 1.07, width: 152, turn: 5, desk: { x: 58, y: 586 }, detail: 3 },
  { src: "/sola-sahas-modal.jpg", caption: "an idea became a trip", ratio: .48, width: 244, turn: -2, desk: { x: 184, y: 668 }, detail: -1 },
  { src: "/cooking1-card.jpg", caption: "worth the detour", ratio: .72, width: 192, turn: 3, desk: { x: 404, y: 596 }, detail: 1 },
  { src: "/films-card.jpg", caption: "one more rewatch", ratio: .67, width: 204, turn: -4, desk: { x: 566, y: 706 }, detail: 2 },
  { src: "/telora-sola.png", caption: "a room full of builders", ratio: .74, width: 202, turn: 2, desk: { x: 746, y: 612 }, detail: -1 },
  { src: "/parkguard-modal.jpg", caption: "built with these people", ratio: .75, width: 192, turn: -3, desk: { x: 928, y: 700 }, detail: -1 },
];
type Photograph = typeof photographs[number];
type Spot = { left: number; top: number; width: number };

const FRAME = 9, FOOT = 38;
const cardHeight = (photo: Photograph, width: number) => FRAME + (width - FRAME * 2) * photo.ratio + FOOT;
// Small, stable offsets so the compact piles look dropped rather than gridded.
const jitter = (index: number, spread: number) => Math.sin(index * 12.9898) * spread;

/** Places every photograph in section coordinates for the current width. */
function arrange(sectionWidth: number, columnLeft: number, columnWidth: number, listBottom: number): Spot[] {
  if (sectionWidth >= 1100) {
    const scale = Math.min(1, sectionWidth / 1440 + .08);
    return photographs.map((photo) => {
      const width = Math.round(photo.width * scale);
      // Keep clear of the minimap docked at the right edge.
      const left = Math.max(10, Math.min(sectionWidth - width - 150, columnLeft + photo.desk.x * (columnWidth / 1004)));
      return { left, top: photo.desk.y, width };
    });
  }
  const columns = sectionWidth < 640 ? 2 : sectionWidth < 900 ? 3 : 4;
  const width = Math.min(sectionWidth < 640 ? 158 : 184, (sectionWidth - 20) / columns + 26);
  const step = (sectionWidth - width - 20) / (columns - 1);
  const rowHeight = width * (sectionWidth < 640 ? .86 : .78);
  return photographs.map((photo, index) => {
    const row = Math.floor(index / columns), column = index % columns;
    return {
      left: Math.max(6, Math.min(sectionWidth - width - 6, 10 + column * step + jitter(index, 10))),
      top: listBottom + 34 + row * rowHeight + (column % 2) * rowHeight * .28 + jitter(index + 3, 12),
      width,
    };
  });
}

function Photo({ photo, index, spot, onOpen, raise }: { photo: Photograph; index: number; spot: Spot; onOpen: (item: Detail) => void; raise: () => number }) {
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; lastX: number; lastT: number } | null>(null);
  const offset = useRef({ x: 0, y: 0 });
  const moved = useRef(false);
  const open = () => onOpen(photo.detail >= 0 ? interests[photo.detail] : {
    id: photo.src, title: photo.caption, subtitle: "Off the clock / A personal photograph", image: photo.src,
    description: photo.caption, paragraphs: [], links: [],
  });
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const aim = (node: HTMLElement, clientX: number, clientY: number, strength: number) => {
    const bounds = node.getBoundingClientRect();
    const x = Math.max(-.5, Math.min(.5, (clientX - bounds.left) / bounds.width - .5));
    const y = Math.max(-.5, Math.min(.5, (clientY - bounds.top) / bounds.height - .5));
    node.style.setProperty("--rx", `${(-y * strength).toFixed(2)}deg`);
    node.style.setProperty("--ry", `${(x * strength).toFixed(2)}deg`);
    node.style.setProperty("--mx", `${((x + .5) * 100).toFixed(1)}%`);
    node.style.setProperty("--my", `${((y + .5) * 100).toFixed(1)}%`);
  };

  return <button className={s.polaroid} data-photo=""
    style={{ left: spot.left, top: spot.top, width: spot.width, height: cardHeight(photo, spot.width), zIndex: index + 1, "--turn": `${photo.turn}deg`, "--order": index, "--tone": `${index * 16}deg` } as CSSProperties}
    aria-label={`View photo: ${photo.caption}. Drag to rearrange.`}
    onPointerEnter={(event) => {
      if (event.pointerType !== "mouse") return;
      event.currentTarget.style.zIndex = `${raise()}`;
      event.currentTarget.dataset.lifted = "";
    }}
    onPointerDown={(event) => {
      moved.current = false;
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag.current = { x: event.clientX, y: event.clientY, dx: offset.current.x, dy: offset.current.y, lastX: event.clientX, lastT: performance.now() };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.style.zIndex = `${raise()}`;
      event.currentTarget.dataset.held = "";
    }}
    onPointerMove={(event) => {
      const node = event.currentTarget;
      if (event.pointerType !== "mouse" || still()) return;
      if (!drag.current) { aim(node, event.clientX, event.clientY, 12); return; }
      const dx = event.clientX - drag.current.x, dy = event.clientY - drag.current.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved.current = true;
      const wall = node.parentElement;
      if (!wall) return;
      offset.current = {
        x: Math.max(6 - spot.left, Math.min(wall.clientWidth - spot.left - node.offsetWidth - 6, drag.current.dx + dx)),
        y: Math.max(-spot.top, Math.min(wall.clientHeight - spot.top - node.offsetHeight, drag.current.dy + dy)),
      };
      // Swing with the throw: horizontal speed leans the paper, like it is held by the top edge.
      const now = performance.now();
      const speed = (event.clientX - drag.current.lastX) / Math.max(8, now - drag.current.lastT);
      drag.current.lastX = event.clientX; drag.current.lastT = now;
      node.style.setProperty("--swing", `${Math.max(-9, Math.min(9, speed * 7)).toFixed(2)}deg`);
      node.style.setProperty("--dx", `${offset.current.x}px`);
      node.style.setProperty("--dy", `${offset.current.y}px`);
      aim(node, event.clientX, event.clientY, 16);
    }}
    onPointerUp={(event) => { drag.current = null; delete event.currentTarget.dataset.held; event.currentTarget.style.setProperty("--swing", "0deg"); }}
    onPointerCancel={(event) => { drag.current = null; delete event.currentTarget.dataset.held; event.currentTarget.style.setProperty("--swing", "0deg"); }}
    onPointerLeave={(event) => {
      if (drag.current) return;
      delete event.currentTarget.dataset.lifted;
      ["--rx", "--ry"].forEach((name) => event.currentTarget.style.setProperty(name, "0deg"));
    }}
    onClick={(event) => { if (!moved.current || event.detail === 0) open(); }}>
    <span className={s.photoImage}><Image src={photo.src} alt="" fill sizes="(max-width: 640px) 160px, 244px" draggable={false} /></span>
    <span className={s.photoLight} />
    <span className={s.scrawl}>{photo.caption}</span>
  </button>;
}

/** The personal board: overlapping prints around and below the list. Hover lifts a print to the top; drag moves it. */
export function PhotoWall({ onOpen }: { onOpen: (item: Detail) => void }) {
  const wall = useRef<HTMLDivElement>(null);
  const topLayer = useRef(photographs.length + 1);
  const [layout, setLayout] = useState<{ spots: Spot[]; offset: number; height: number } | null>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const node = wall.current;
    const section = node?.closest("section");
    const list = section?.querySelector("ul");
    if (!node || !section || !list) return;
    // Measured directly rather than on an animation frame: background tabs pause frames, and the board must not wait on them.
    const measure = () => {
      const box = section.getBoundingClientRect();
      const column = list.parentElement!.getBoundingClientRect();
      const offset = node.getBoundingClientRect().top - box.top;
      const listBottom = list.getBoundingClientRect().bottom - box.top;
      const spots = arrange(box.width, column.left - box.left, column.width, listBottom);
      const bottom = Math.max(...spots.map((spot, index) => spot.top + cardHeight(photographs[index], spot.width)));
      setLayout({ spots, offset, height: Math.max(0, bottom - offset + 24) });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    measure();
    const reveal = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setSettled(true); reveal.disconnect(); } }, { rootMargin: "0px 0px -15% 0px" });
    reveal.observe(section);
    return () => { observer.disconnect(); reveal.disconnect(); };
  }, []);

  return <div ref={wall} className={s.photoWall} data-settled={settled || undefined} style={{ height: layout?.height ?? 900 }} aria-label="Pictures, off the clock">
    {layout && photographs.map((photo, index) => <Photo key={photo.src} photo={photo} index={index} onOpen={onOpen} raise={() => ++topLayer.current}
      spot={{ ...layout.spots[index], top: layout.spots[index].top - layout.offset }} />)}
  </div>;
}

export function PlacesMap() {
  const [currentOnly, setCurrentOnly] = useState(false);
  const [selected, setSelected] = useState(2);
  const shown = currentOnly ? [places[2]] : places;
  return <div className={s.placesMap}>
    <div className={s.mapCaption}><span>Fig 0.3 · Places that shaped me.</span><div><button aria-pressed={!currentOnly} onClick={() => setCurrentOnly(false)}>All places</button><button aria-pressed={currentOnly} onClick={() => { setCurrentOnly(true); setSelected(2); }}>Now</button></div></div>
    <p className={s.mapNote}>◇ {places[selected].title} · {places[selected].note}</p>
    <div className={s.mapDrawing}>
      <svg viewBox="0 0 720 360" role="img" aria-label="Map marking Bombay, Jersey City, and Dallas">
        <defs><pattern id="map-graticule" width="90" height="90" patternUnits="userSpaceOnUse"><path d="M90 0H0V90" fill="none" stroke="white" strokeOpacity=".18" /></pattern></defs>
        <rect width="720" height="360" fill="url(#map-graticule)" />
        <image href="/world-dots.svg" width="720" height="360" opacity=".64" />
        <path d="M166 108Q215 -10 506 143" fill="none" stroke="white" strokeDasharray="2 5" strokeOpacity={currentOnly ? 0 : .5} />
        {shown.map((city) => {
          const x = (city.lon + 180) * 2;
          const y = (90 - city.lat) * 2;
          return <g key={city.code} transform={`translate(${x},${y})`}><rect x="-7" y="-7" width="14" height="14" fill="none" stroke={city.code === "DFW" ? "#a9ffc9" : "white"} /><rect x="-2" y="-2" width="4" height="4" fill="white" /></g>;
        })}
        <g fill="white" opacity=".6" fontFamily="monospace" fontSize="9"><text x="5" y="352">180° W</text><text x="355" y="352">0°</text><text x="678" y="352">180° E</text></g>
      </svg>
      {shown.map((city) => <button key={city.code} className={s.mapPin} style={{ left: `${(city.lon + 180) / 3.6}%`, top: `${(90 - city.lat) / 1.8}%` }} aria-label={`Show ${city.title}`} aria-pressed={places[selected].code === city.code} onClick={() => setSelected(places.indexOf(city))}><span>{city.title}</span></button>)}
    </div>
    <div className={s.placeRegister}>{shown.map((city) => <button key={city.code} aria-pressed={places[selected].code === city.code} onClick={() => setSelected(places.indexOf(city))}><span>{city.code}</span>{city.title}<span>{city.note}</span></button>)}</div>
    <p className={s.mapFootnote}>Personal geography, not visitor tracking.</p>
  </div>;
}

export function RevisionBlock() {
  return <div className={s.revisionBlock}>
    <table><caption className={s.srOnly}>Portfolio revisions</caption><thead><tr><th>Rev</th><th>Description</th></tr></thead><tbody>
      <tr><td>P4 ◆</td><td>Work sheets, margin notes, a stub with your number on it</td></tr>
      <tr><td>P3</td><td>Drafting sheet, timeline, photographs, keepsake</td></tr>
      <tr><td>P2</td><td>Machine learning, research, and a growing body of work</td></tr>
      <tr><td>P1</td><td>The first portfolio. A place to put things.</td></tr>
    </tbody></table>
    <dl>
      <div><dt>Project</dt><dd>sahassharma.com · a drafting sheet</dd></div>
      <div><dt>Drawn by</dt><dd>Sahas Sharma</dd></div><div><dt>Checked by</dt><dd>whoever reads this far</dd></div>
      <div><dt>Scale</dt><dd>1:1</dd></div><div><dt>Sheet</dt><dd>05 of 05</dd></div>
      <div><dt>Drawn on</dt><dd>11 Oct 2026</dd></div><div><dt>Issue</dt><dd>P4</dd></div>
      <div className={s.revisionReference}><dt>After</dt><dd><a href="https://imdaryl.com/" target="_blank" rel="noopener noreferrer">imdaryl.com ↗</a></dd></div>
    </dl>
  </div>;
}
