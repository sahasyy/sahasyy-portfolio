"use client";

import Image from "./PortfolioMedia";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Detail } from "./portfolio-data";
import { interests } from "./portfolio-data";
import s from "./drafting.module.css";

const sections = ["identity", "experience", "projects", "outside", "contact"];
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

export function PageMinimap({ active }: { active: string }) {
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
    <div className={s.mapLabel}>{String(sections.indexOf(active) + 1).padStart(2, "0")} / {active === "outside" ? "Off the clock" : active}</div>
    <iframe ref={ref} src="/?map" title="Miniature page preview" tabIndex={-1} aria-hidden="true" onLoad={measure} />
    <div className={s.mapSeek} role="slider" aria-label="Scroll through page overview" aria-valuemin={1} aria-valuemax={5} aria-valuenow={sections.indexOf(active) + 1} aria-valuetext={active} tabIndex={0}
      onPointerDown={(event) => { dragging.current = true; event.currentTarget.setPointerCapture(event.pointerId); seek(event); }}
      onPointerMove={(event) => { if (dragging.current) seek(event); }}
      onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}
      onKeyDown={(event) => {
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const current = sections.indexOf(active);
          const index = event.key === "Home" ? 0 : event.key === "End" ? 4 : Math.max(0, Math.min(4, current + (event.key === "ArrowDown" ? 1 : -1)));
          document.getElementById(sections[index])?.scrollIntoView();
        }
      }}><div ref={viewport} className={s.mapViewport} /></div>
  </aside></div>;
}

const photographs = [
  { src: "/me.jpg", caption: "somewhere in between", width: 225, turn: -4, detail: -1 },
  { src: "/sketch-card.jpg", caption: "one more page", width: 188, turn: 5, detail: 0 },
  { src: "/cooking.jpg", caption: "made with love", width: 218, turn: -3, detail: 1 },
  { src: "/idris-ling.jpg", caption: "the best company", width: 220, turn: 4, detail: -1 },
  { src: "/jersey.jpg", caption: "a place called home", width: 196, turn: -6, detail: -1 },
  { src: "/cooking1-card.jpg", caption: "worth the detour", width: 178, turn: 3, detail: 1 },
  { src: "/mumbai.jpg", caption: "Bombay, always", width: 215, turn: -3, detail: -1 },
  { src: "/poetry.png", caption: "a thought, on paper", width: 190, turn: 4, detail: 3 },
  { src: "/sola-sahas-modal.jpg", caption: "an idea became a trip", width: 228, turn: -4, detail: -1 },
  { src: "/utdallas.jpg", caption: "the next chapter", width: 194, turn: 5, detail: -1 },
  { src: "/films-card.jpg", caption: "one more rewatch", width: 210, turn: -3, detail: 2 },
  { src: "/parkguard-modal.jpg", caption: "built with these people", width: 238, turn: 2, detail: -1 },
];

function Photo({ photo, index, onOpen, bringToFront }: { photo: typeof photographs[number]; index: number; onOpen: (item: Detail) => void; bringToFront: () => number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const offset = useRef({ x: 0, y: 0 });
  const moved = useRef(false);
  const open = () => onOpen(photo.detail >= 0 ? interests[photo.detail] : {
    id: photo.src, title: photo.caption, subtitle: "Off the clock / A personal photograph", image: photo.src,
    description: photo.caption, paragraphs: [], links: [],
  });

  return <button ref={ref} className={s.polaroid} style={{ "--turn": `${photo.turn}deg`, "--photo-width": `${photo.width}px`, "--column": index % 3, "--row": Math.floor(index / 3), "--index": index, "--tone": `${index * 16}deg` } as CSSProperties}
    aria-label={`View photo: ${photo.caption}. Drag to rearrange.`}
    onPointerDown={(event) => {
      moved.current = false;
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag.current = { x: event.clientX, y: event.clientY, dx: offset.current.x, dy: offset.current.y, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.style.zIndex = `${bringToFront()}`;
      event.currentTarget.dataset.held = "true";
    }}
    onPointerMove={(event) => {
      if (drag.current) {
        const dx = event.clientX - drag.current.x;
        const dy = event.clientY - drag.current.y;
        if (Math.abs(dx) + Math.abs(dy) > 5) moved.current = true;
        const node = event.currentTarget;
        const wall = node.parentElement;
        if (!wall) return;
        offset.current = {
          x: Math.max(12 - node.offsetLeft, Math.min(wall.clientWidth - node.offsetLeft - node.offsetWidth - 12, drag.current.dx + dx)),
          y: Math.max(12 - node.offsetTop, Math.min(wall.clientHeight - node.offsetTop - node.offsetHeight - 12, drag.current.dy + dy)),
        };
        event.currentTarget.style.setProperty("--dx", `${offset.current.x}px`);
        event.currentTarget.style.setProperty("--dy", `${offset.current.y}px`);
      } else if (event.pointerType === "mouse" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const bounds = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width - .5;
        const y = (event.clientY - bounds.top) / bounds.height - .5;
        event.currentTarget.style.setProperty("--rx", `${-y * 10}deg`);
        event.currentTarget.style.setProperty("--ry", `${x * 10}deg`);
      }
    }}
    onPointerUp={(event) => { drag.current = null; delete event.currentTarget.dataset.held; }}
    onPointerCancel={(event) => { drag.current = null; delete event.currentTarget.dataset.held; }}
    onPointerLeave={(event) => { event.currentTarget.style.setProperty("--rx", "0deg"); event.currentTarget.style.setProperty("--ry", "0deg"); }}
    onClick={(event) => { if (!moved.current || event.detail === 0) open(); }}>
    <span className={s.photoImage}><Image src={photo.src} alt="" fill sizes="(max-width: 640px) 42vw, 240px" draggable={false} /><span className={s.photoSheen} /></span><span className={s.scrawl}>{photo.caption}</span>
  </button>;
}

export function PhotoWall({ onOpen }: { onOpen: (item: Detail) => void }) {
  const topLayer = useRef(20);
  return <div className={s.photoWall} aria-label="Pictures, off the clock">{photographs.map((photo, index) => <Photo key={photo.src} photo={photo} index={index} onOpen={onOpen} bringToFront={() => ++topLayer.current} />)}</div>;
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
    <table><caption className={s.srOnly}>Portfolio revisions</caption><thead><tr><th>Rev</th><th>Description</th></tr></thead><tbody><tr><td>P3 ◆</td><td>Drafting sheet, timeline, photographs, keepsake</td></tr><tr><td>P2</td><td>Machine learning, research, and a growing body of work</td></tr><tr><td>P1</td><td>The first portfolio. A place to put things.</td></tr></tbody></table>
    <dl><div><dt>Project</dt><dd>sahassharma.com · a personal portfolio</dd></div><div><dt>Drawn by</dt><dd>Sahas Sharma</dd></div><div><dt>Checked by</dt><dd>whoever reads this far</dd></div><div><dt>Scale</dt><dd>1:1</dd></div><div><dt>Sheet</dt><dd>05 of 05</dd></div><div><dt>Reference</dt><dd><a href="https://imdaryl.com/" target="_blank" rel="noopener noreferrer">imdaryl.com ↗</a></dd></div><div><dt>Issue</dt><dd>P3 / Local study</dd></div></dl>
  </div>;
}
