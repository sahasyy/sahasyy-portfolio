"use client";

import Link from "next/link";
import Image, { MiniatureContext } from "./PortfolioMedia";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type PointerEvent } from "react";
import { disciplineNames, experiences, interests, projects, type Detail, type Discipline, type Experience, type Project } from "./portfolio-data";
import s from "./portfolio.module.css";
import { GeoLabel, LifeStrip, PageMinimap, PhotoWall, PlacesMap, RevisionBlock } from "./DraftingDetails";
import BlueprintIntro from "./BlueprintIntro";
import MeasurementOverlay from "./MeasurementOverlay";
import { PencilFilters, Rulers, Scrollbar } from "./SheetChrome";

type IconName = "arrow" | "mail" | "close" | "play" | "pause" | "left" | "right" | "ticket" | "github" | "linkedin" | "resume" | "back";

export function Icon({ name = "arrow", size = 16 }: { name?: IconName; size?: number }) {
  const paths = {
    arrow: <><path d="M5 11h12M12 6l5 5-5 5" /></>,
    mail: <><rect x="3" y="5" width="16" height="12" rx="1" /><path d="m3 6 8 6 8-6" /></>,
    close: <path d="m5 5 12 12M17 5 5 17" />,
    play: <path d="m7 4 11 7-11 7Z" />,
    pause: <><path d="M8 5v12M14 5v12" /></>,
    left: <><path d="M17 11H5m5-5-5 5 5 5" /></>,
    right: <><path d="M5 11h12m-5-5 5 5-5 5" /></>,
    ticket: <><path d="M3 5h16v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4Z" /><path d="M14 5v12" strokeDasharray="2 2" /></>,
    github: <path d="M8.3 18.4c-3.6 1.1-3.6-1.8-5-2.2m10 4.1v-2.8a2.4 2.4 0 0 0-.7-1.9c2.3-.3 4.7-1.1 4.7-5a3.9 3.9 0 0 0-1.1-2.7 3.6 3.6 0 0 0-.1-2.7s-.9-.3-2.9 1.1a10 10 0 0 0-5.2 0C6 4.9 5.1 5.2 5.1 5.2A3.6 3.6 0 0 0 5 7.9a3.9 3.9 0 0 0-1.1 2.7c0 3.9 2.4 4.7 4.7 5a2.4 2.4 0 0 0-.7 1.9v2.8" />,
    linkedin: <><rect x="3.5" y="3.5" width="15" height="15" rx="2" /><path d="M7.5 10v5M7.5 7.3v.01M10.8 15v-5M10.8 12.4a2.3 2.3 0 0 1 4.4-1v3.6" /></>,
    resume: <><path d="M6 3.5h7l3.5 3.5v11.5H6Z" /><path d="M13 3.5V7h3.5M8.5 11h5.5M8.5 14h5.5" /></>,
    back: <><path d="M17 11H5m5-5-5 5 5 5" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function DisciplineIcon({ name }: { name: Discipline }) {
  const paths: Record<Discipline, ReactNode> = {
    ml: <><circle cx="5" cy="6" r="1.8" /><circle cx="5" cy="16" r="1.8" /><circle cx="17" cy="11" r="1.8" /><path d="M6.7 6.8l8.6 3.4M6.7 15.2l8.6-3.4M5 7.8v6.4" /></>,
    research: <><circle cx="9.5" cy="9.5" r="5" /><path d="m13.2 13.2 5 5" /></>,
    systems: <><rect x="4" y="4" width="14" height="5.5" rx="1" /><rect x="4" y="12.5" width="14" height="5.5" rx="1" /><path d="M7 6.75h.01M7 15.25h.01" strokeWidth="2" /></>,
    community: <><circle cx="8" cy="8" r="2.6" /><circle cx="15" cy="9" r="2.1" /><path d="M3.5 17.5a4.5 4.5 0 0 1 9 0M13 13.3a3.8 3.8 0 0 1 5.5 3.4" /></>,
    product: <><path d="M11 3.5 18 7v8l-7 3.5L4 15V7Z" /><path d="M4 7l7 3.5L18 7M11 10.5v8" /></>,
    leadership: <><path d="M5.5 19V3.5" /><path d="M5.5 4.5h11l-2.4 3.6 2.4 3.6h-11" /></>,
  };
  return <svg width="12" height="12" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const categoryIcon: Record<Experience["category"], Discipline> = { Engineering: "systems", Research: "research", Community: "community", Building: "product" };

function ExternalLink({ href, children, className, plot }: { href: string; children: ReactNode; className?: string; plot?: string }) {
  return <a className={className} data-plot={plot} href={href} target="_blank" rel="noopener noreferrer">{children}<Icon /></a>;
}

function SheetHeading({ number, label, title, kicker, children }: { number: string; label: string; title: string; kicker?: string; children?: ReactNode }) {
  return <header className={s.sheetHeading}>
    <div className={s.sheetLabel}><span aria-hidden="true">◇</span> Sheet {number} · {label}</div>
    <div className={s.ruleLabel} data-reveal=""><span>{kicker ?? label}</span></div>
    <h2 data-reveal="" style={{ "--reveal-delay": "60ms" } as CSSProperties}>{title}</h2>
    {children && <p data-reveal="" style={{ "--reveal-delay": "120ms" } as CSSProperties}>{children}</p>}
  </header>;
}

type Weather = { temperature: number; sky: "clear" | "cloudy" | "fog" | "rain" | "snow" | "storm"; day: boolean };

function WeatherIcon({ sky, day }: Weather) {
  const cloud = <path d="M6.5 16h8.2a3.3 3.3 0 0 0 .3-6.6 4.6 4.6 0 0 0-8.8 1.3A2.7 2.7 0 0 0 6.5 16Z" />;
  const shapes = {
    clear: day ? <><circle cx="11" cy="11" r="3.4" /><path d="M11 3.5v2M11 16.5v2M3.5 11h2M16.5 11h2M5.7 5.7l1.4 1.4M14.9 14.9l1.4 1.4M5.7 16.3l1.4-1.4M14.9 7.1l1.4-1.4" /></> : <path d="M15.8 13.6A6 6 0 0 1 8.4 6.2a6 6 0 1 0 7.4 7.4Z" />,
    cloudy: day ? <><path d="M8.2 7.2a3 3 0 0 1 5.3-.4" /><path d="M6.5 7.6 5.4 6.5M8.8 4.4V3" />{cloud}</> : <><path d="M13.6 5.2a3 3 0 0 1-3.4 2.6" />{cloud}</>,
    fog: <><path d="M4 8h14M6 11.5h12M4 15h11" /></>,
    rain: <>{cloud}<path d="M8 18.5l-.7 1.5M11.5 18.5l-.7 1.5M15 18.5l-.7 1.5" /></>,
    snow: <>{cloud}<path d="M8 19h.01M11.5 20h.01M15 19h.01" strokeWidth="2" /></>,
    storm: <>{cloud}<path d="m11.5 16-1.6 3h2.6l-1.4 2.6" /></>,
  };
  return <svg width="13" height="13" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[sky]}</svg>;
}

function DallasClock() {
  const [time, setTime] = useState<string | null>(null);
  const [weather, setWeather] = useState<Weather | null>(null);
  useEffect(() => {
    const update = () => setTime(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Chicago", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()));
    const first = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(interval); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    // The first reading always loads; later refreshes skip tabs nobody is looking at.
    const load = async (refresh = false) => {
      if (refresh && document.hidden) return;
      try {
        const response = await fetch("/api/weather", { signal: controller.signal });
        if (response.ok) setWeather(await response.json());
      } catch { /* Weather is decoration; the clock stands on its own. */ }
    };
    void load();
    const interval = window.setInterval(() => load(true), 15 * 60_000);
    return () => { controller.abort(); window.clearInterval(interval); };
  }, []);
  const conditions = weather && `${weather.sky === "clear" ? (weather.day ? "Clear" : "Clear night") : weather.sky[0].toUpperCase() + weather.sky.slice(1)}, ${weather.temperature}°F in Dallas`;
  return <span className={s.clock} data-plot="note">
    <svg className={s.clockPin} width="12" height="12" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true"><path d="M11 20s6-5.6 6-10.4a6 6 0 0 0-12 0C5 14.4 11 20 11 20Z" /><circle cx="11" cy="9.6" r="2" /></svg>
    <span><span className={s.clockCity}><GeoLabel place={2} />, </span><span className={s.clockTime}>{time ?? "--:--"}</span></span>
    {weather && <span className={s.weather} title={conditions ?? undefined}><WeatherIcon {...weather} /><span className={s.srOnly}>{conditions}</span><span aria-hidden="true">{weather.temperature}°F</span></span>}
  </span>;
}

function Cover({ project }: { project: Project }) {
  return <div className={`${s.cover} ${s[project.cover]}`} aria-hidden="true">
    {project.cover === "neuro" && <>
      <div className={s.coverTop}>NeuroVision <span>EEG / 01</span></div>
      <svg className={s.waveform} viewBox="0 0 500 180" fill="none">
        {Array.from({ length: 5 }, (_, row) => <path key={row} d={Array.from({ length: 140 }, (_, i) => `${i ? "L" : "M"}${(i * 3.6).toFixed(2)},${(26 + row * 31 + Math.sin(i * .6 + row) * 8 + Math.sin(i * .18) * Math.sin(i * 1.1) * 14).toFixed(2)}`).join(" ")} stroke="currentColor" strokeWidth="1.15" />)}
      </svg>
      <div className={s.coverBottom}>Finding meaning in the signal.<span>CNN + GNN</span></div>
    </>}
    {project.cover === "docu" && <Image src="/doculabubu-banner-modal.jpg" alt="" fill sizes="(max-width: 640px) 100vw, 50vw" />}
    {project.cover === "catchup" && <>
      <span className={s.coverTop}>CatchUp <span>Made for students</span></span>
      <div className={s.catchupCards}><span>your next<br /><strong>class.</strong></span><span>your next<br /><strong>lab.</strong></span><span>your next<br /><strong>people.</strong></span></div>
      <span className={s.coverBottom}>A little direction goes a long way.<Icon /></span>
    </>}
    {project.cover === "echo" && <>
      <span className={s.coverTop}>Earth2Echo<span>Sound from space</span></span>
      <div className={s.echoOrb}>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
      <span className={s.coverBottom}>The universe, in a different frequency.<span>♪</span></span>
    </>}
    {project.cover === "secure" && <>
      <span className={s.coverTop}>SecureCheck<span>Trust, verified.</span></span>
      <div className={s.secureCheck}><svg viewBox="0 0 100 110"><path d="M50 6 89 22v31c0 25-20 41-39 51C31 94 11 78 11 53V22Z" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m31 53 14 14 27-29" fill="none" stroke="currentColor" strokeWidth="5" /></svg><span>A second look.<br />A safer decision.</span></div>
      <span className={s.coverBottom}>Fraud detection / TensorFlow<span>01 / Security</span></span>
    </>}
    {project.cover === "fox" && <Image src="/fox-banner.png" alt="" fill sizes="(max-width: 640px) 100vw, 50vw" />}
    {project.cover === "park" && <>
      <div className={s.parkingGrid}><span /><span /><span /><span /></div>
      <span className={s.parkLabel}>ParkGuard</span><span className={s.detectionBox}>Accessible parking <span>✓</span></span>
      <span className={s.coverBottom}>Access is not optional.<span>YOLOv11</span></span>
    </>}
    {project.cover === "fingers" && <><Image src="/fingerspell.jpg" alt="" fill sizes="(max-width: 640px) 100vw, 50vw" /><span className={s.fingersLabel}>Fingertip<br />Fluency.</span></>}
  </div>;
}

/** Fig 0.1: nine 16:9 cells, one piece of work each. Covers move gently while the reel is on screen. */
function WorkMosaic() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => { node.dataset.playing = String(entry.isIntersecting); }, { rootMargin: "80px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={s.mosaic} aria-label="A selection of my work">
    {[projects[2], projects[0], projects[3], projects[1], experiences[3], projects[4], projects[5], projects[6], experiences[4]].map((item, index) =>
      <Link key={item.id} href={`/work/${item.id}`} data-plot="media" className={s.mosaicTile} aria-label={`${item.title}: ${item.description}`}>
        {"cover" in item ? <Cover project={item} /> : <div className={s.photoCover}><Image src={item.image} alt="" fill sizes="(max-width: 760px) 100vw, 34vw" /></div>}
        <span className={s.shotNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
      </Link>,
    )}
  </div>;
}

function TimelineKeyframe({ index, selected, choose }: { index: number; selected: number; choose: (index: number) => void }) {
  const pointer = useRef<number | null>(null);
  const finish = (event: PointerEvent<HTMLButtonElement>) => {
    pointer.current = null;
    delete event.currentTarget.dataset.dragging;
    event.currentTarget.style.setProperty("--nudge", "0px");
  };
  return <button className={`${s.keyframe} ${selected === index ? s.keyframeSelected : ""}`} style={{ left: `${experiences[index].start / 36 * 100}%` }} aria-label={`${experiences[index].title}, ${experiences[index].dates}`} aria-pressed={selected === index} onClick={() => choose(index)}
    onPointerDown={(event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      pointer.current = event.clientX;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "true";
      choose(index);
    }}
    onPointerMove={(event) => {
      if (pointer.current === null) return;
      const distance = event.clientX - pointer.current;
      event.currentTarget.style.setProperty("--nudge", `${Math.sign(distance) * Math.min(54, Math.sqrt(Math.abs(distance)) * 4)}px`);
    }} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
    <span>{experiences[index].title}</span>
  </button>;
}

type MarginNote = { side: "left" | "right"; top: number; title: string; lines: string[]; sketch: ReactNode };

// Pencil asides for the wide margins beside the changelog. Each sketch points back into the drawing.
const marginNotes: MarginNote[] = [
  { side: "left", top: 120, title: "the frame", lines: ["one picture a chapter.", "the tabs underneath", "flip to field notes."],
    sketch: <><rect x="4" y="6" width="58" height="36" rx="2" /><path d="M4 32l16-12 12 9 10-7 20 14" /><circle cx="48" cy="16" r="4" /><path d="M70 24c12 0 20-6 26-14m0 0-7 1m7-1-1 7" /></> },
  { side: "left", top: 690, title: "keyframes", lines: ["a diamond is the month", "a chapter began.", "the bar runs to its end."],
    sketch: <><path d="M4 28h92" /><path d="M24 20l8 8-8 8-8-8Z" /><path d="M24 28h44" strokeWidth="2.6" /><path d="M68 20l8 8-8 8-8-8Z" /><path d="M16 42v6M84 42v6" strokeDasharray="2 3" /></> },
  { side: "left", top: 1150, title: "the rows", lines: ["newest first, always.", "sort or filter them;", "the count keeps score."],
    sketch: <><path d="M4 10h70M4 24h70M4 38h70" /><path d="M84 8v34m0 0-5-6m5 6 5-6" /></> },
  { side: "right", top: 730, title: "two tracks", lines: ["engineering on top,", "community below.", "most months, both."],
    sketch: <><path d="M4 14h90M4 36h90" /><path d="M14 14h40" strokeWidth="2.6" /><path d="M40 36h48" strokeWidth="2.6" /><path d="M54 6v38" strokeDasharray="3 3" /></> },
  { side: "right", top: 1030, title: "the pills", lines: ["amber: still going.", "outlined: wrapped,", "lessons kept."],
    sketch: <><rect x="4" y="8" width="44" height="14" rx="7" /><rect x="4" y="30" width="44" height="14" rx="7" strokeDasharray="3 2" /><path d="M58 15h30m-6-5 6 5-6 5" /></> },
  { side: "right", top: 1290, title: "hover a row", lines: ["a small print follows", "the cursor. click", "for the longer story."],
    sketch: <><rect x="30" y="4" width="40" height="28" rx="2" /><path d="M36 26l9-8 7 5 6-4 8 7" /><path d="M48 34v6" /><path d="M14 46h72" /><path d="M46 40l4 6 3-3 4 4" /></> },
];

function MarginNotes() {
  return <div className={s.marginNotes} aria-hidden="true">{marginNotes.map((note) =>
    <div key={note.title} className={`${s.marginNote} ${note.side === "right" ? s.marginRight : ""}`} style={{ top: note.top }}>
      <b>{note.title}</b>
      {note.lines.map((line) => <span key={line}>{line}</span>)}
      <svg viewBox="0 0 100 50" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">{note.sketch}</svg>
    </div>)}
  </div>;
}

function ExperienceTimeline() {
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sort, setSort] = useState("newest");
  const [category, setCategory] = useState("All");
  const [expandedTracks, setExpandedTracks] = useState<Record<string, boolean>>({});
  const [mediaIndex, setMediaIndex] = useState(0);
  const [previewItem, setPreviewItem] = useState<Experience | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const visible = useRef(true);
  const item = experiences[selected];
  const media = [{ src: item.image, alt: item.title }, ...(item.images ?? [])];
  const currentMedia = media[mediaIndex] ?? media[0];

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => { visible.current = entry.isIntersecting; });
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (visible.current && !document.hidden) {
        setSelected((index) => (index + 1) % experiences.length);
        setMediaIndex(0);
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [playing]);

  const choose = (index: number) => { setSelected(index); setPlaying(false); setMediaIndex(0); };
  const filtered = experiences.filter((experience) => category === "All" || experience.category === category).sort((a, b) => sort === "alphabetical" ? a.title.localeCompare(b.title) : sort === "oldest" ? a.start - b.start : b.start - a.start);

  const chronological = [...experiences].sort((a, b) => a.start - b.start);
  return <div ref={sectionRef} className={s.timelineRoot}>
    <MarginNotes />
    <p className={s.figureCaption}>Fig 0.2 · A few teams, a lot of learning. Select a track to explore.</p>
    <div className={s.timelineViewer}>
      <Link className={s.experienceImage} href={`/work/${item.id}`} aria-label={`Read about ${item.title}`}>
        <Image key={currentMedia.src} src={currentMedia.src} alt={currentMedia.alt} fill sizes="(max-width: 760px) 100vw, 1060px" />
        <span className={s.imageAction}>Open story <Icon /></span>
      </Link>
      <div className={s.experienceSummary} aria-live={playing ? "off" : "polite"}>
        <div className={s.experienceTitle}><h3>{item.title}</h3><span>{item.dates}</span></div>
        <p>{item.description}</p>
        <div className={s.experienceMeta}><div className={s.mediaTabs} aria-label="Experience images">{media.map((image, index) => <button key={image.src} aria-pressed={mediaIndex === index || (index === 0 && mediaIndex >= media.length)} onClick={() => setMediaIndex(index)}>{index === 0 ? item.category : `Field notes ${index}`}</button>)}</div><Link className={s.openProject} href={`/work/${item.id}`}>Open project <Icon /></Link></div>
      </div>
      <div className={s.timelineControls}>
        <div className={s.transport}>
          <button onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause experience slideshow" : "Play experience slideshow"} aria-pressed={playing}><Icon name={playing ? "pause" : "play"} /></button>
          <button onClick={() => choose((selected + experiences.length - 1) % experiences.length)} aria-label="Previous experience"><Icon name="left" /></button>
          <button onClick={() => choose((selected + 1) % experiences.length)} aria-label="Next experience"><Icon name="right" /></button>
        </div>
        <span><span className={s.counterDates}>{item.dates} · </span>{chronological.indexOf(item) + 1} of {experiences.length}</span>
      </div>
      <div className={s.miniTrack} aria-hidden="true" style={{ "--at": `${item.start / 36 * 100}%` } as CSSProperties}>
        <span className={s.miniLine}><i /></span>
        <span className={s.miniYears}><span>2024</span><span>2025</span><span>2026</span><span>Now</span></span>
      </div>
      <div className={s.timeline} aria-label="Experience timeline from 2024 to 2026" style={{ "--playhead": `${item.start / 36 * 100}%` } as CSSProperties}>
        <div className={s.timelinePlayhead} aria-hidden="true"><span /></div>
        <div className={s.timelineYears}><span>2024</span><span>2025</span><span>2026</span><span>Now</span></div>
        <label className={s.timelineScrub}><span className={s.srOnly}>Scrub experience timeline</span><input type="range" min="0" max="36" value={item.start} aria-valuetext={`${item.title}, ${item.dates}`} onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const ordered = [...experiences].sort((a, b) => a.start - b.start);
          const direction = ["ArrowRight", "ArrowUp"].includes(event.key) ? 1 : -1;
          const next = event.key === "Home" ? 0 : event.key === "End" ? ordered.length - 1 : Math.max(0, Math.min(ordered.length - 1, ordered.indexOf(item) + direction));
          choose(experiences.indexOf(ordered[next]));
        }} onChange={(event) => { const month = Number(event.target.value); const nearest = experiences.reduce((best, current) => Math.abs(current.start - month) < Math.abs(best.start - month) ? current : best); choose(experiences.indexOf(nearest)); }} /></label>
        {[{ name: "Engineering", entries: [3, 1, 0] }, { name: "Community", entries: [2, 4] }].map((group) => <div className={s.trackGroup} key={group.name}>
          <div className={s.groupRow}><button className={s.groupToggle} aria-expanded={!!expandedTracks[group.name]} onClick={() => setExpandedTracks({ ...expandedTracks, [group.name]: !expandedTracks[group.name] })}><span>{expandedTracks[group.name] ? "⌄" : "›"}</span><DisciplineIcon name={group.name === "Engineering" ? "systems" : "community"} />{group.name}</button><div className={s.groupTrack}>
            {group.entries.map((index) => <TimelineKeyframe key={index} index={index} selected={selected} choose={choose} />)}
            {group.entries.includes(selected) && <span className={s.selectedDuration} style={{ left: `${item.start / 36 * 100}%`, width: `${(item.end - item.start) / 36 * 100}%` }} />}
          </div></div>
          {expandedTracks[group.name] && group.entries.map((index) => {
            const experience = experiences[index];
            return <button key={experience.id} className={`${s.track} ${selected === index ? s.trackSelected : ""}`} onClick={() => choose(index)} aria-pressed={selected === index} style={{ "--track-color": experience.color } as CSSProperties}>
              <span className={s.trackLabel}><span aria-hidden="true">{selected === index ? "›" : "+"}</span>{experience.title}</span>
              <span className={s.trackLine}><span className={s.trackBar} style={{ left: `${experience.start / 36 * 100}%`, width: `${(experience.end - experience.start) / 36 * 100}%` }}><i /><i /></span></span>
            </button>;
          })}
        </div>)}
      </div>
    </div>
    <p className={s.handNote}>N.B. this drawing is live. pull the playhead, pick a keyframe. follow a thread.</p>
    <div className={s.experienceFilters}>
      <div className={s.sortChips} aria-label="Sort experience"><span>Sort</span>{[{value:"oldest",label:"Oldest first"},{value:"newest",label:"Newest first"},{value:"alphabetical",label:"A-Z"}].map((option) => <button key={option.value} aria-pressed={sort === option.value} onClick={() => setSort(option.value)}>{option.label}</button>)}</div>
      <div className={s.filterGroup} aria-label="Filter experience"><span className={s.filterLabel}>Carrying</span>{(["Engineering", "Research", "Community", "Building"] as const).map((filter) => <button key={filter} aria-pressed={category === filter} onClick={() => setCategory(category === filter ? "All" : filter)}><DisciplineIcon name={categoryIcon[filter]} />{filter}</button>)}</div>
      <span className={s.filterCount} aria-live="polite">{filtered.length} / 5</span>
    </div>
    <div className={s.experienceList} onPointerMove={(event) => {
      const card = preview.current;
      if (!card || event.pointerType !== "mouse") return;
      const row = (event.target as Element).closest<HTMLElement>("[data-preview]");
      if (!row) { delete card.dataset.open; return; }
      const next = experiences.find((experience) => experience.id === row.dataset.preview);
      if (next && next.id !== previewItem?.id) setPreviewItem(next);
      card.dataset.open = "";
      card.style.transform = `translate(${Math.min(innerWidth - 256, Math.max(20, event.clientX - 118))}px, ${event.clientY - 176}px)`;
    }} onPointerLeave={() => { if (preview.current) delete preview.current.dataset.open; }}>{filtered.map((experience) => <Link key={experience.id} data-preview={experience.id} href={`/work/${experience.id}`} className={s.experienceRow}>
      <div className={s.rowCopy}><h3>{experience.title}</h3><p>{experience.description}</p></div>
      <span className={s.rowDisciplines} title={experience.disciplines.map((name) => disciplineNames[name]).join(", ")}>{experience.disciplines.map((name) => <DisciplineIcon key={name} name={name} />)}</span>
      <span className={`${s.statusPill} ${experience.status === "Wrapped" ? s.statusWrapped : ""}`}>{experience.status}</span>
      <span className={s.rowDates}>{experience.dates}</span><Icon />
    </Link>)}</div>
    <div ref={preview} className={s.rowPreview} aria-hidden="true">{previewItem && <>
      <span className={s.rowPreviewImage}><Image src={previewItem.image} alt="" fill sizes="236px" /></span>
      <span>{previewItem.title} · {previewItem.category}</span>
    </>}</div>
  </div>;
}

// Width-to-height of each cover, so the wall can justify rows the way a contact sheet would.
const coverRatio: Record<string, number> = { neuro: 1.55, docu: 2.08, catchup: 1.35, echo: 1.05, secure: 1.6, fox: 2.1, park: 1.25, fingers: 1.15 };

function usePerRow() {
  const [perRow, setPerRow] = useState(4);
  useEffect(() => {
    const narrow = matchMedia("(max-width: 640px)"), medium = matchMedia("(max-width: 1099px)");
    const update = () => setPerRow(narrow.matches ? 2 : medium.matches ? 3 : 4);
    update();
    narrow.addEventListener("change", update); medium.addEventListener("change", update);
    return () => { narrow.removeEventListener("change", update); medium.removeEventListener("change", update); };
  }, []);
  return perRow;
}

/** Fig 0.3's neighbour: full-bleed rows, each justified edge to edge. Three rows show; the rest wait behind a button. */
function ProjectCollection() {
  const [expanded, setExpanded] = useState(false);
  const perRow = usePerRow();
  const rows = Array.from({ length: Math.ceil(projects.length / perRow) }, (_, row) => projects.slice(row * perRow, row * perRow + perRow));
  const shown = expanded ? rows : rows.slice(0, 3);
  const hidden = rows.slice(shown.length);
  const hiddenCount = hidden.reduce((total, row) => total + row.length, 0);
  return <>
    <div className={s.projectWall} id="project-wall">{shown.map((row, rowIndex) =>
      <div key={rowIndex} className={s.wallRow} style={{ aspectRatio: row.reduce((sum, project) => sum + coverRatio[project.cover], 0) }}>
        {row.map((project) => {
          const number = projects.indexOf(project) + 1;
          return <Link className={s.wallCell} key={project.id} href={`/work/${project.id}`} style={{ flexGrow: coverRatio[project.cover] }} aria-label={`${project.title}: ${project.description}`}>
            <Cover project={project} />
            <span className={s.wallNumber}>{String(number).padStart(2, "0")}</span><span className={s.wallCaption}>case study <Icon /></span>
          </Link>;
        })}
      </div>)}
    </div>
    <div className={s.wallFooter}>{(hiddenCount > 0 || expanded) && <button aria-expanded={expanded} aria-controls="project-wall" onClick={() => setExpanded(!expanded)}>{expanded ? "Show the short list ↑" : `${hiddenCount} more, in ${hidden.length} ${hidden.length === 1 ? "row" : "rows"} ↓`}</button>}<p>This is the short list. There is a great deal more on <a href="https://github.com/sahasyy" target="_blank" rel="noopener noreferrer">GitHub</a>, built as I go.</p></div>
  </>;
}

function DetailDialog({ detail, onClose }: { detail: Detail; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; dialog?.close(); };
  }, []);

  return <dialog ref={ref} className={s.dialog} aria-labelledby="detail-title" onClose={(event) => { if (!event.currentTarget.open) onClose(); }} onClick={(event) => {
    if (event.target === event.currentTarget) {
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }
  }}>
    <div className={s.dialogBar}><span>Field notes / {detail.title}</span><button onClick={onClose} aria-label="Close details" autoFocus><Icon name="close" /></button></div>
    <div className={s.dialogHero}><Image src={detail.image} alt={detail.title} fill sizes="(max-width: 760px) 100vw, 820px" /></div>
    <div className={s.dialogBody}>
      <span className={s.dialogSubtitle}>{detail.subtitle}</span><h2 id="detail-title">{detail.title}</h2>
      {detail.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {detail.links.length > 0 && <div className={s.detailLinks}>{detail.links.map((link) => <ExternalLink key={link.href} href={link.href}>{link.label}</ExternalLink>)}</div>}
      {detail.images?.map((image) => <figure className={s.detailFigure} key={image.src}><Image src={image.src} alt={image.alt} width={1100} height={825} sizes="(max-width: 760px) 100vw, 720px" loading="lazy" /><figcaption>{image.alt}</figcaption></figure>)}
    </div>
  </dialog>;
}

function Listening() {
  const [track, setTrack] = useState<{ isPlaying: boolean; title?: string; artist?: string; url?: string } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setInterval> | undefined;
    const update = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/music", { signal: controller.signal });
        if (response.ok) setTrack(await response.json());
      } catch { /* Music is optional; the contact section still works offline. */ }
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { void update(); timer = setInterval(update, 60_000); }
      else if (timer) { clearInterval(timer); timer = undefined; }
    });
    if (ref.current) observer.observe(ref.current);
    return () => { observer.disconnect(); controller.abort(); if (timer) clearInterval(timer); };
  }, []);
  return <div ref={ref} className={s.listening}>
    <span className={s.equalizer} data-playing={track?.isPlaying || undefined} aria-hidden="true"><i /><i /><i /><i /></span>
    {track?.isPlaying && track.title ? <span>On repeat: {track.url ? <a href={track.url} target="_blank" rel="noopener noreferrer">{track.title}</a> : track.title} {track.artist && `by ${track.artist}`}</span> : <span>A quiet moment. Nothing playing right now.</span>}
  </div>;
}

type Stub = { number: string; from: string; on: string; at: string; visits: number };

function deviceName() {
  const agent = navigator.userAgent;
  if (/iPhone/.test(agent)) return "iPhone";
  if (/iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(agent)) return "Android";
  if (/Mac/.test(agent)) return "Mac";
  if (/Windows/.test(agent)) return "Windows";
  if (/Linux|CrOS/.test(agent)) return "Linux";
  return "Elsewhere";
}

const ordinal = (value: number) => {
  const suffix = ["th", "st", "nd", "rd"], tail = value % 100;
  return `${value}${suffix[(tail - 20) % 10] || suffix[tail] || suffix[0]}`;
};

// Browser storage can be missing or locked (private windows, blocked site data); the stub still renders without it.
const stored = {
  get: (key: string, area: "local" | "session" = "local") => { try { return (area === "local" ? localStorage : sessionStorage).getItem(key); } catch { return null; } },
  set: (key: string, value: string, area: "local" | "session" = "local") => { try { (area === "local" ? localStorage : sessionStorage).setItem(key, value); } catch { /* not persisted */ } },
};

/** Fills the stub in for whoever is reading: their visit count, their city and device, the time they arrived. Nothing is sent anywhere to be kept. */
function useVisitorStub() {
  const [stub, setStub] = useState<Stub | null>(null);
  const [claimed, setClaimed] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let visits = Number(stored.get("sahas:visits") ?? 0);
    if (!stored.get("sahas:counted", "session")) { visits += 1; stored.set("sahas:visits", String(visits)); stored.set("sahas:counted", "1", "session"); }
    visits = Math.max(1, visits);
    const now = new Date();
    const at = `${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(now)} · ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(now).replace("Sept", "Sep")}`;
    const zoneCity = Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop()?.replace(/_/g, " ") ?? "Somewhere";
    const local = String(visits).padStart(3, "0");
    const known = stored.get("sahas:stub");
    const base: Stub = { number: known ? Number(known).toLocaleString("en-US") : local, from: zoneCity, on: deviceName(), at, visits };
    const first = window.setTimeout(() => setStub(base), 0);
    void (async () => {
      type Answer = { number?: number; claimed?: number; city?: string | null; country?: string | null };
      const json = (input: string, init?: RequestInit): Promise<Answer> => fetch(input, { ...init, signal: controller.signal }).then((response) => response.ok ? response.json() : {}).catch(() => ({}));
      const [place, count, issued] = await Promise.all([
        json("/api/whereabouts"),
        json("/api/stub"),
        known ? Promise.resolve<Answer>({}) : json("/api/stub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "issue" }) }),
      ]);
      if (controller.signal.aborted) return;
      if (typeof issued.number === "number") stored.set("sahas:stub", String(issued.number));
      const number = typeof issued.number === "number" ? issued.number.toLocaleString("en-US") : base.number;
      setStub({ ...base, number, from: place.city ? `${place.city}${place.country ? `, ${place.country}` : ""}` : base.from });
      if (typeof count.claimed === "number") setClaimed(count.claimed);
    })();
    return () => { window.clearTimeout(first); controller.abort(); };
  }, []);
  const claim = async () => {
    try {
      const response = await fetch("/api/stub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "claim" }) });
      const { claimed: total } = response.ok ? await response.json() : {};
      if (typeof total === "number") setClaimed(total);
    } catch { /* the counter is a nicety */ }
  };
  return { stub, claimed, claim };
}

function Keepsake() {
  const { stub, claimed, claim } = useVisitorStub();
  const note = !stub || stub.visits <= 1 ? "Thanks for stopping by." : `Back for the ${ordinal(stub.visits)} time. Thanks.`;
  const [downloaded, setDownloaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const ticket = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const frame = useRef(0);
  const spring = useRef({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 });
  useEffect(() => () => { cancelAnimationFrame(frame.current); frame.current = 0; }, []);

  function tilt(x: number, y: number) {
    spring.current.tx = x;
    spring.current.ty = y;
    if (frame.current) return;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, .032) : 1 / 60;
      last = now;
      const p = spring.current;
      p.vx += ((p.tx - p.x) * 238 - p.vx * 15) * dt;
      p.vy += ((p.ty - p.y) * 238 - p.vy * 15) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      ticket.current?.style.setProperty("--tilt-x", `${p.x.toFixed(3)}deg`);
      ticket.current?.style.setProperty("--tilt-y", `${p.y.toFixed(3)}deg`);
      ticket.current?.style.setProperty("--light-x", `${50 + p.y * 2.5}%`);
      ticket.current?.style.setProperty("--light-y", `${50 - p.x * 2.5}%`);
      const readouts = [p.x, p.y, p.tx, p.ty, Math.hypot(p.vx, p.vy)];
      drawing.current?.querySelectorAll<SVGTSpanElement>("[data-reading]").forEach((label, index) => { label.textContent = readouts[index].toFixed(2); });
      drawing.current?.querySelector("[data-aim]")?.setAttribute("transform", `translate(${502 + p.ty * 10} ${320 - p.tx * 10})`);
      drawing.current?.querySelector("[data-position]")?.setAttribute("transform", `translate(${502 + p.y * 10} ${320 - p.x * 10})`);
      if (Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) + Math.abs(p.vx) + Math.abs(p.vy) > .02) frame.current = requestAnimationFrame(tick);
      else frame.current = 0;
    };
    frame.current = requestAnimationFrame(tick);
  }

  const escape = (value: string) => value.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]!);
  const download = async () => {
    if (saving) return;
    setSaving(true); setError("");
    try {
      const response = await fetch("/dallas.jpg");
      if (!response.ok) throw new Error("The ticket image could not load.");
      const blob = await response.blob();
      const photo = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="708" height="876" viewBox="0 0 236 292"><defs><mask id="paper"><rect width="236" height="292" rx="6" fill="white"/><circle cy="150" r="6" fill="black"/><circle cx="236" cy="150" r="6" fill="black"/></mask><filter id="ink"><feColorMatrix type="saturate" values="0"/></filter><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#0a1e3c" stop-opacity=".65"/><stop offset="1" stop-color="#0a1e3c" stop-opacity="0"/></linearGradient></defs><g mask="url(#paper)"><rect width="236" height="292" fill="#f7f9fc"/><image href="${photo}" width="236" height="150" preserveAspectRatio="xMidYMid slice" filter="url(#ink)"/><rect width="236" height="150" fill="url(#shade)"/><g font-family="monospace" font-size="8" fill="white"><text x="14" y="22">ADMIT ONE</text><text x="14" y="37">BOMBAY → DALLAS</text></g><path d="M7 150H229" stroke="#0f2f5c" stroke-opacity=".35" stroke-dasharray="3 3"/><g fill="#0f2f5c"><text x="14" y="181" font-family="monospace" font-size="8" fill="#8493a6">No.</text><text x="34" y="183" font-family="sans-serif" font-size="24" font-weight="700">${escape(stub?.number ?? "001")}</text><g font-family="monospace" font-size="8"><g fill="#8493a6"><text x="14" y="203">FROM</text><text x="14" y="219">ON</text><text x="14" y="235">AT</text></g><text x="47" y="203">${escape((stub?.from ?? "").toUpperCase())}</text><text x="47" y="219">${escape((stub?.on ?? "").toUpperCase())}</text><text x="47" y="235">${escape((stub?.at ?? "").toUpperCase())}</text><text x="14" y="261" font-family="cursive" font-size="11">${escape(note)}</text><text x="14" y="279" font-size="6" fill="#8493a6">ISSUED BY SAHASSHARMA.COM</text></g></g></g></svg>`;
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = "sahas-visitor-stub.svg";
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setDownloaded(true);
      void claim();
    } catch { setError("Couldn't prepare the stub. Please try again."); }
    finally { setSaving(false); }
  };
  return <div className={s.keepsake} onPointerMove={(event) => {
    if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches || !ticket.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    // Use the untransformed paper bounds so tilt does not feed back into pointer input.
    const x = event.clientX - bounds.left - event.currentTarget.clientWidth / 2;
    const y = event.clientY - bounds.top - ticket.current.offsetTop - 146;
    const withinReach = Math.abs(x) < 238 && Math.abs(y) < 266;
    event.currentTarget.dataset.held = String(withinReach);
    tilt(withinReach ? Math.max(-18, Math.min(18, -y / 146 * 10)) : 0, withinReach ? Math.max(-18, Math.min(18, x / 118 * 10)) : 0);
  }} onPointerLeave={(event) => { event.currentTarget.dataset.held = "false"; tilt(0, 0); }}>
    <svg ref={drawing} className={s.stubDrawing} viewBox="0 0 1004 650" aria-hidden="true">
      <g className={s.draftLines}>
        <rect x="264" y="54" width="476" height="532" strokeDasharray="6 5" />
        <path d="M278 54H264V68M726 54H740V68M278 586H264V572M726 586H740V572" />
        <rect x="384" y="174" width="236" height="292" strokeDasharray="2 3" transform="rotate(-2 502 320)" />
        <g opacity=".4"><path d="M264 320H740M502 54V586" /><circle cx="502" cy="320" r="222" strokeDasharray="2 4" /></g>
        <path d="M384 146H620M384 141V151M620 141V151M356 174V466M351 174H361M351 466H361" />
      </g>
      <g className={s.draftWords}>
        <text x="502" y="139" textAnchor="middle">236 px</text>
        <text x="346" y="320" textAnchor="middle" transform="rotate(-90 346 320)">292 px</text>
        <text x="270" y="46">reach · 120 px beyond the paper</text>
        <text x="270" y="313">−1.8</text><text x="734" y="313" textAnchor="end">x +1.8</text>
        <text x="508" y="67">y −1.8</text><text x="508" y="578">+1.8</text>
      </g>
      <g className={s.draftNotes} transform="translate(0 68)">
        <text y="0">Tilt / spring study</text><text y="20">a = 238(target − x) − 15v</text>
        <text y="36">k = 238 · damping = 15</text><text y="52">time step ≤ 32 ms</text>
        <text y="84">Light / follow the paper</text><text y="104">pointer → target → spring</text><text y="120">release to return home</text>
        <text y="158">Personal edition</text><text y="178">No sign-up. No tracking.</text><text y="194">A small thing to keep.</text>
        <text y="232">Fig 0.4 · The paper, in motion.</text>
      </g>
      <g className={s.draftNotes} transform="translate(768 68)">{["tilt x", "tilt y", "aim x", "aim y", "speed"].map((label, index) => <text key={label} y={index * 18}>{label}<tspan x="65" data-reading="">0.00</tspan></text>)}</g>
      <g className={s.draftLive}><g data-aim="" transform="translate(502 320)"><circle r="4.5" /><path d="M-10 0H10M0-10V10" /></g><g data-position="" transform="translate(502 320)"><circle r="2.5" fill="currentColor" /></g></g>
    </svg>
    <div ref={ticket} className={s.ticketPreview}>
      <div className={s.ticketPicture}><Image src="/dallas.jpg" alt="Sahas in Dallas" fill sizes="236px" /><span>ADMIT ONE<br />BOMBAY → DALLAS</span></div>
      <div className={s.ticketDetails}><strong><small>No.</small>{stub?.number ?? "···"}</strong><dl><div><dt>From</dt><dd>{stub?.from ?? "…"}</dd></div><div><dt>On</dt><dd>{stub?.on ?? "…"}</dd></div><div><dt>At</dt><dd>{stub?.at ?? "…"}</dd></div></dl><p>{note}</p><span className={s.ticketIssuer}>Issued by sahassharma.com</span></div>
      <span className={s.ticketFoil} />
    </div>
    <p>Thanks for reading this far. Here is a stub<br />with your number on it; claim it and it is<br />yours to keep.</p>
    <button onClick={download} disabled={saving}>{saving ? "Preparing..." : downloaded ? "Save again" : "Claim stub"} <Icon name="ticket" /></button><span className={s.downloadStatus} role="status">{error || (claimed !== null ? `${claimed.toLocaleString("en-US")} stubs claimed so far` : downloaded ? "Yours to keep. Come back anytime." : "No sign-up. Nothing about you is kept.")}</span>
  </div>;
}

export type Sheet = { id: string; name: string; icon: string };

const homeSheets: Sheet[] = [
  { id: "identity", name: "Intro", icon: "◇" },
  { id: "experience", name: "Changelog", icon: "≡" },
  { id: "projects", name: "Experiments", icon: "▲" },
  { id: "outside", name: "Off the clock", icon: "○" },
  { id: "contact", name: "Contact", icon: "▣" },
];

const email = "sahassharma19@gmail.com";
const github = "https://github.com/sahasyy";
const linkedin = "https://www.linkedin.com/in/sahassharma/";

/** Everything around the drawing: frame, rulers, rails, minimap, header. Pages supply their sheets as children. */
export function SheetShell({ sheets, mapMode = false, home = false, minimapSrc, children }: { sheets: Sheet[]; mapMode?: boolean; home?: boolean; minimapSrc: string; children: ReactNode }) {
  const [active, setActive] = useState(sheets[0].id);
  const rail = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mapMode) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const elements = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const showAll = () => elements.forEach((element) => { element.dataset.reveal = "visible"; });
    if (preference.matches || !("IntersectionObserver" in window)) { showAll(); return; }
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      (entry.target as HTMLElement).dataset.reveal = "visible";
      observer.unobserve(entry.target);
    }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
    elements.forEach((element) => {
      element.dataset.reveal = element.getBoundingClientRect().top < innerHeight * .94 ? "visible" : "waiting";
      if (element.dataset.reveal === "waiting") observer.observe(element);
    });
    preference.addEventListener("change", showAll);
    return () => { observer.disconnect(); preference.removeEventListener("change", showAll); };
  }, [mapMode]);

  useEffect(() => {
    if (mapMode) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) setActive(entry.target.id); });
    }, { rootMargin: "-10% 0px -75% 0px" });
    sheets.forEach(({ id }) => { const section = document.getElementById(id); if (section) observer.observe(section); });
    return () => observer.disconnect();
  }, [mapMode, sheets]);

  useEffect(() => {
    if (mapMode) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = document.documentElement.scrollHeight;
        rail.current?.querySelectorAll<HTMLAnchorElement>("a").forEach((link, index) => {
          const section = document.getElementById(sheets[index].id);
          if (section) link.style.top = `${(section.getBoundingClientRect().top + scrollY) / height * 100}%`;
        });
        rail.current?.style.setProperty("--page-progress", `${scrollY / Math.max(1, height - innerHeight) * 100}%`);
      });
    };
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [mapMode, sheets]);

  return <MiniatureContext.Provider value={mapMode}><div className={`${s.site} ${mapMode ? s.mapMode : ""}`} data-intro={mapMode ? "ready" : "pending"}>
    <PencilFilters />
    {!mapMode && <BlueprintIntro />}
    <a className={s.skipLink} href="#main">Skip to content</a>
    <div className={s.outerFrame} aria-hidden="true"><i /><i /><i /><i /></div>
    {!mapMode && <><Rulers /><Scrollbar /><MeasurementOverlay /></>}
    {!mapMode && <PageMinimap active={active} sheets={sheets} src={minimapSrc} />}
    <nav ref={rail} className={s.sheetNav} aria-label="Page sections"><i aria-hidden="true" />{sheets.map((sheet, index) => <a key={sheet.id} href={`#${sheet.id}`} className={active === sheet.id ? s.activeSheet : ""} aria-current={active === sheet.id ? "location" : undefined}><span>{String(index + 1).padStart(2, "0")}</span><span className={s.railTooltip}>{sheet.name}</span></a>)}</nav>
    <header className={`${s.container} ${s.topbar}`} data-ruler-origin="">
      <Link href={home ? "#identity" : "/"} data-plot="nav" className={s.brand} aria-label={home ? "Sahas Sharma, back to top" : "Sahas Sharma, home"}><span className={s.brandMark}>s.</span><strong>Sahas</strong></Link>
      <div className={s.topbarRight}>
        <DallasClock />
        <span className={s.topbarDivider} aria-hidden="true" />
        <a data-plot="nav" className={s.resumeLink} href="/resume.pdf" target="_blank" rel="noopener noreferrer"><Icon name="resume" /><span>Résumé</span></a>
        <a data-plot="nav" className={s.mailLink} href={`mailto:${email}`}><Icon name="mail" /><span>Email</span></a>
        <a data-plot="nav" className={s.iconLink} href={github} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Icon name="github" size={17} /></a>
        <a data-plot="nav" className={s.iconLink} href={linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Icon name="linkedin" size={17} /></a>
      </div>
    </header>
    <div className={`${s.container} ${s.dimension}`} aria-hidden="true"><i className={s.dimensionRule} /><span>Column 1060 · Scale 1:1</span></div>
    {children}
  </div></MiniatureContext.Provider>;
}

/** Sheet 05, shared by every page: say hello, the map, the stub, and the title block. */
export function ContactSheet({ mapMode = false }: { mapMode?: boolean }) {
  const [sound, setSound] = useState(false);
  const [audioError, setAudioError] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  async function toggleSound() {
    const player = audio.current;
    if (!player) return;
    if (sound) { player.pause(); setSound(false); return; }
    try { player.volume = .3; await player.play(); setSound(true); setAudioError(""); }
    catch { setAudioError("Audio could not start. Please try again."); }
  }
  return <section id="contact" className={s.contactSection} aria-labelledby="contact-heading">
    <div className={s.container}>
      <div className={s.sheetLabel}><span aria-hidden="true">◇</span> Sheet 05 · Contact</div>
      <div className={s.contactGrid}>
        <div className={s.contactCopy}><h2 id="contact-heading">Say hello.</h2><p>Machine learning, an idea to build, or a really good restaurant recommendation. Always glad to hear from you.</p><a className={s.emailButton} href={`mailto:${email}`}>Send a note</a></div>
        <PlacesMap />
      </div>
      <Keepsake />
      <footer>
        <div className={s.footerLinks}><Link href="/">sahassharma.com</Link><GeoLabel place={2} /><div><a href={`mailto:${email}`}><Icon name="mail" /> Email</a><a className={s.iconLink} href={github} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Icon name="github" size={17} /></a><a className={s.iconLink} href={linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Icon name="linkedin" size={17} /></a></div></div>
        <div className={s.footerMusic}>{!mapMode && <Listening />}<button onClick={toggleSound} aria-pressed={sound}>Sound {sound ? "on" : "off"}<span aria-hidden="true">{sound ? "−" : "+"}</span></button><span role="status">{audioError}</span></div>
        <audio ref={audio} src="/sahasaudio.mp3" loop preload="none" />
        <LifeStrip />
        <RevisionBlock />
        <div className={s.footerBottom}><span>◇ Rev. 2026.10 · Hello from Dallas</span></div>
      </footer>
    </div>
  </section>;
}

export default function Portfolio({ mapMode = false }: { mapMode?: boolean }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  return <SheetShell sheets={homeSheets} mapMode={mapMode} home minimapSrc="/?map">
    <main id="main">
      <section id="identity" className={s.identity} aria-labelledby="identity-title">
        <div className={s.container} data-plot-column="">
          <div className={s.sheetLabel} data-plot="note"><span aria-hidden="true">◇</span> Sheet 01 · Identity</div>
          <div className={s.intro}>
            <p className={s.hello} data-plot="copy">Hello, I&apos;m</p>
            <h1 id="identity-title" data-plot="title">Sahas<span> Sharma</span></h1>
            <p className={s.subtitle} data-plot="copy">A curious engineer</p>
            <div className={s.bio}>
              <p data-plot="paragraph">I build things at the intersection of <strong>machine learning, research, and people.</strong> Currently studying computer science at UT Dallas and putting it to work at <Link href="/work/tmobile">T-Mobile</Link> and <Link href="/work/colossal">Colossal Biosciences</Link>.</p>
              <p data-plot="paragraph">From leading <Link href="/work/acm">ACM Research</Link> to bringing hackers together at <Link href="/work/hackutd">HackUTD</Link>, I care as much about the people behind the work as the thing we end up making.</p>
              <p data-plot="paragraph">Originally from <GeoLabel place={0} />, raised in <GeoLabel place={1} />, living in <GeoLabel place={2} />. You can reach me by <a href={`mailto:${email}`}><Icon name="mail" size={14} /> email</a>, or find me on <a href={linkedin} target="_blank" rel="noopener noreferrer"><Icon name="linkedin" size={14} /> LinkedIn</a>.</p>
            </div>
            <div className={s.introMeta} data-plot="note">Updated October 2026</div>
          </div>
          <div className={s.mosaicCaption} data-plot="note"><span>Fig 0.1 · Nine pieces. Each cell is something I helped make.</span></div>
        </div>
        <WorkMosaic />
      </section>
      <section id="experience" className={s.darkSection} aria-labelledby="experience-heading">
        <div className={s.container}>
          <div id="experience-heading"><SheetHeading number="02" label="Assembly order" kicker="The record" title="Changelog">The work so far, and the learning behind it. Research teams, hackathon weekends, and systems running in production. Behind each entry are the people, the questions, and the small decisions that made the work better.</SheetHeading></div>
          <ExperienceTimeline />
        </div>
      </section>
      <section id="projects" className={s.lightSection} aria-labelledby="projects-heading">
        <div className={s.container}>
          <div id="projects-heading"><SheetHeading number="03" label="Off-cuts" kicker="Studies, builds, itches" title="Experiments">Things made in and around the work: a research question, a weekend prototype, an idea tried because it would not leave me alone. Each one taught me something.</SheetHeading></div>
          <ProjectCollection />
        </div>
      </section>
      <section id="outside" className={s.personalSection} aria-labelledby="outside-heading">
        <div className={s.container}>
          <div id="outside-heading"><SheetHeading number="04" label="Off the clock" kicker="Still here?" title="Things I love doing" /></div>
          <ul className={s.personalList}>
            {interests.map((interest, index) => <li key={interest.id}><span aria-hidden="true">{["✎", "♧", "▷", "¶"][index]}</span><button onClick={() => setDetail(interest)}>{["Drawing. I can lose an hour to a page and never notice it going.", "Cooking. Food is how I remember places, and how I share them.", "Films. A good story, a little sincerity, and a lot of nostalgia.", "Poetry. A few words for the things I can't quite say out loud."][index]}</button></li>)}
            <li><span aria-hidden="true">⌁</span><span>Idris and Ling. Two service dogs, and the best company.</span></li>
            <li><span aria-hidden="true">↗</span><span><GeoLabel place={0} />, then <GeoLabel place={1} />, now <GeoLabel place={2} />. Collecting stories along the way.</span></li>
          </ul>
          <PhotoWall onOpen={setDetail} />
        </div>
      </section>
      <ContactSheet mapMode={mapMode} />
    </main>
    {detail && <DetailDialog key={detail.id} detail={detail} onClose={() => setDetail(null)} />}
  </SheetShell>;
}
