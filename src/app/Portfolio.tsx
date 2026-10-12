"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { experiences, interests, projects, type Detail, type Project } from "./portfolio-data";
import s from "./portfolio.module.css";
import b from "./button.module.css";
import { GeoLabel, PhotoWall, PlacesMap } from "./DraftingDetails";
import BlueprintIntro from "./BlueprintIntro";
import MeasurementOverlay from "./MeasurementOverlay";
import { PencilFilters } from "./SheetChrome";
import { Icon } from "./Icons";
import ExperienceTimeline from "./Timeline";
import Keepsake from "./Stub";

function ExternalLink({ href, children, className, plot }: { href: string; children: ReactNode; className?: string; plot?: string }) {
  return <a className={className} data-plot={plot} href={href} target="_blank" rel="noopener noreferrer">{children}<Icon /></a>;
}

function SheetHeading({ title, kicker, children }: { title: string; kicker: string; children?: ReactNode }) {
  return <header className={s.sheetHeading}>
    <div className={s.ruleLabel} data-reveal=""><span>{kicker}</span></div>
    <h2 data-reveal="" style={{ "--reveal-delay": "60ms" } as CSSProperties}>{title}</h2>
    {children && <p data-reveal="" style={{ "--reveal-delay": "120ms" } as CSSProperties}>{children}</p>}
  </header>;
}

function DallasClock() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setTime(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Chicago", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()));
    const first = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 20_000);
    return () => { window.clearTimeout(first); window.clearInterval(interval); };
  }, []);
  // The time is invisible until the client has it, so the header never flashes a placeholder.
  return <span className={s.clock} data-plot="note">
    <svg className={s.clockIcon} width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="6.5" cy="3.4" r="2.3" /><path d="M6.5 5.7v6.3M4.4 12h4.2M5.6 6.6 5.2 12M7.4 6.6l.4 5.4" /></svg>
    <span className={s.clockText}><span className={s.clockCity}><GeoLabel place={2} placement="below" />, </span><span className={s.clockTime} data-ready={time ? "" : undefined}>{time ?? "00:00"}</span></span>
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
/** Fig 0.1: nine 16:9 cells, one piece of work each. Covers move gently while the reel is on screen. */
function WorkMosaic({ onOpen }: { onOpen: (detail: Detail) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const timers: number[] = [];
    const play = new IntersectionObserver(([entry]) => { node.dataset.playing = String(entry.isIntersecting); }, { threshold: .1 });
    play.observe(node);
    // Each cell holds its number on a loading card until its picture (or drawn cover) is ready, then crossfades in order.
    const load = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      load.unobserve(entry.target);
      const tile = entry.target as HTMLElement;
      const settle = () => timers.push(window.setTimeout(() => { tile.dataset.ready = ""; }, 120 + Number(tile.dataset.tile) * 70));
      const image = tile.querySelector("img");
      if (!image || image.complete) settle();
      else { image.addEventListener("load", settle, { once: true }); image.addEventListener("error", settle, { once: true }); }
    }), { rootMargin: "100% 0px" });
    node.querySelectorAll("[data-tile]").forEach((tile) => load.observe(tile));
    return () => { play.disconnect(); load.disconnect(); timers.forEach(window.clearTimeout); };
  }, []);
  return <div ref={ref} className={s.mosaic} data-bleed="" aria-label="A selection of my work">
    {[projects[2], projects[0], projects[3], projects[1], experiences[3], projects[4], projects[5], projects[6], experiences[4]].map((item, index) =>
      <button key={item.id} type="button" onClick={() => onOpen(item)} data-plot="media" data-tile={index} className={s.mosaicTile} aria-label={`${item.title}: ${item.description}`}>
        {"cover" in item ? <Cover project={item} /> : <div className={s.photoCover}><Image src={item.image} alt="" fill sizes="(max-width: 620px) 100vw, (max-width: 900px) 50vw, 34vw" /></div>}
        <span className={s.shotLoad} aria-hidden="true"><b>{String(index + 1).padStart(2, "0")}</b></span>
      </button>,
    )}
  </div>;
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

const email = "sahassharma19@gmail.com";
const github = "https://github.com/sahasyy";
const linkedin = "https://www.linkedin.com/in/sahassharma/";

/** Everything around the drawing: the intro, the frame, the measuring pencil, the header. */
function SheetShell({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);

  // The frame's rails step aside wherever a full-bleed block crosses them, so they never draw over pictures.
  useEffect(() => {
    const rails = frame.current;
    if (!rails) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const blocks = Array.from(document.querySelectorAll("[data-bleed]"), (block) => block.getBoundingClientRect())
        .filter((box) => box.bottom > 0 && box.top < innerHeight).sort((a, b) => a.top - b.top);
      if (!blocks.length) { rails.style.removeProperty("--rail-mask"); return; }
      const stops: string[] = [];
      let cursor = 0;
      blocks.forEach((box) => {
        const top = Math.max(0, Math.round(box.top)), bottom = Math.min(innerHeight, Math.round(box.bottom));
        if (top > cursor) stops.push(`#000 ${cursor}px ${top}px`);
        stops.push(`transparent ${Math.max(cursor, top)}px ${bottom}px`);
        cursor = Math.max(cursor, bottom);
      });
      if (cursor < innerHeight) stops.push(`#000 ${cursor}px ${innerHeight}px`);
      rails.style.setProperty("--rail-mask", `linear-gradient(to bottom, ${stops.join(", ")})`);
    };
    const request = () => { if (!raf) raf = requestAnimationFrame(update); };
    const observer = new ResizeObserver(request);
    observer.observe(document.body);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    request();
    return () => { cancelAnimationFrame(raf); observer.disconnect(); window.removeEventListener("scroll", request); window.removeEventListener("resize", request); };
  }, []);
  useEffect(() => {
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
  }, []);

  return <div className={s.site} data-intro="pending">
    <PencilFilters />
    <BlueprintIntro />
    <a className={s.skipLink} href="#main">Skip to content</a>
    <div ref={frame} className={s.frame} aria-hidden="true">
      <b className={`${s.rail} ${s.railInner} ${s.railLeft}`}><i className={s.scale} /></b>
      <b className={`${s.rail} ${s.railInner} ${s.railRight}`} />
      <b className={`${s.rail} ${s.railOuter} ${s.railLeft}`} />
      <b className={`${s.rail} ${s.railOuter} ${s.railRight}`} />
      <i className={s.crop} /><i className={s.crop} /><i className={s.crop} /><i className={s.crop} />
    </div>
    <MeasurementOverlay />
    <header className={`${s.container} ${s.topbar}`}>
      <a href="#identity" data-plot="nav" className={s.brand} aria-label="Sahas Sharma, back to top"><span className={s.brandMark} aria-hidden="true" /><strong>Sahas</strong></a>
      <div className={s.topbarRight}>
        <DallasClock />
        <a data-plot="nav" className={s.resumeLink} href="/resume.pdf" target="_blank" rel="noopener noreferrer"><Icon name="resume" size={15} /><span>Résumé</span></a>
        <a data-plot="nav" className={s.mailLink} href={`mailto:${email}`}><Icon name="mail" size={15} /><span>Email</span></a>
        <a data-plot="nav" className={s.iconLink} href={github} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Icon name="github" size={15} /></a>
        <a data-plot="nav" className={`${s.iconLink} ${s.linkedinLink}`} href={linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Icon name="linkedin" size={15} /></a>
      </div>
    </header>
    <div className={`${s.container} ${s.dimension}`} data-sheet="" aria-hidden="true"><b className={s.dimensionBleed} /><i className={s.dimensionRule} /><span>Column 1060 · Scale 1:1</span><em className={`${s.crosshair} ${s.crosshairLeft}`} /><em className={`${s.crosshair} ${s.crosshairRight}`} /></div>
    {children}
  </div>;
}

/** The last sheet: say hello, the places, the stub, and a quiet footer. */
function ContactSheet() {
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
      <div className={s.contactGrid}>
        <div className={s.contactCopy}><h2 id="contact-heading">Say hello.</h2><p>Machine learning, an idea to build, or a really good restaurant recommendation. Always glad to hear from you.</p><a className={b.btn} href={`mailto:${email}`}>Send a note</a></div>
        <PlacesMap />
      </div>
      <Keepsake />
      <footer>
        <div className={s.footerLinks}><a href="#identity">sahassharma.com</a><GeoLabel place={2} /><div><a href={`mailto:${email}`}><Icon name="mail" /> Email</a><a className={s.iconLink} href={github} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Icon name="github" size={17} /></a><a className={s.iconLink} href={linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Icon name="linkedin" size={17} /></a></div></div>
        <div className={s.footerMusic}><Listening /><button onClick={toggleSound} aria-pressed={sound}>Sound {sound ? "on" : "off"}<span aria-hidden="true">{sound ? "−" : "+"}</span></button><span role="status">{audioError}</span></div>
        <audio ref={audio} src="/sahasaudio.mp3" loop preload="none" />
        <div className={s.footerBottom}><span>◇ Hello from Dallas</span></div>
      </footer>
    </div>
  </section>;
}

export default function Portfolio() {
  const [detail, setDetail] = useState<Detail | null>(null);
  return <SheetShell>
    <main id="main" className={s.sheetMain}>
      <section id="identity" className={s.identity} aria-labelledby="identity-title">
        <div className={s.container} data-plot-column="">
          <div className={s.intro}>
            <p className={s.hello} data-plot="copy">Hello, I&apos;m</p>
            <h1 id="identity-title" data-plot="title">Sahas<span> Sharma</span></h1>
            <p className={s.subtitle} data-plot="copy">A curious engineer</p>
            <div className={s.bio}>
              <p data-plot="paragraph">I build things at the intersection of <strong>machine learning, research, and people.</strong> Currently studying computer science at UT Dallas and putting it to work at <a href="#experience">T-Mobile</a> and <a href="#experience">Colossal Biosciences</a>.</p>
              <p data-plot="paragraph">From leading <a href="#experience">ACM Research</a> to bringing hackers together at <a href="#experience">HackUTD</a>, I care as much about the people behind the work as the thing we end up making.</p>
              <p data-plot="paragraph">Originally from <GeoLabel place={0} />, raised in <GeoLabel place={1} />, living in <GeoLabel place={2} />. You can reach me by <a href={`mailto:${email}`}><Icon name="mail" size={14} /> email</a>, or find me on <a href={linkedin} target="_blank" rel="noopener noreferrer"><Icon name="linkedin" size={14} /> LinkedIn</a>.</p>
            </div>
            <div className={s.introMeta} data-plot="note">Updated October 2026</div>
          </div>
        </div>
        <WorkMosaic onOpen={setDetail} />
      </section>
      <section id="experience" className={s.ledgerSection} aria-labelledby="experience-heading">
        <div className={s.container}>
          <div id="experience-heading"><SheetHeading kicker="The record" title="Changelog">The work so far, and the learning behind it. Research teams, hackathon weekends, and systems running in production. Behind each entry are the people, the questions, and the small decisions that made the work better.</SheetHeading></div>
          <ExperienceTimeline onOpen={setDetail} />
        </div>
      </section>
      <section id="outside" className={s.personalSection} aria-labelledby="outside-heading">
        <div className={s.container}>
          <div className={s.personalText}>
          <div id="outside-heading"><SheetHeading kicker="Still here?" title="Things I love doing" /></div>
          <ul className={s.personalList}>
            {interests.map((interest, index) => <li key={interest.id}><span aria-hidden="true">{["✎", "♧", "▷", "¶"][index]}</span><button onClick={() => setDetail(interest)}>{["Drawing. I can lose an hour to a page and never notice it going.", "Cooking. Food is how I remember places, and how I share them.", "Films. A good story, a little sincerity, and a lot of nostalgia.", "Poetry. A few words for the things I can't quite say out loud."][index]}</button></li>)}
            <li><span aria-hidden="true">⌁</span><span>Idris and Ling. Two service dogs, and the best company.</span></li>
            <li><span aria-hidden="true">↗</span><span><GeoLabel place={0} />, then <GeoLabel place={1} />, now <GeoLabel place={2} />. Collecting stories along the way.</span></li>
          </ul>
          </div>
          <PhotoWall />
        </div>
      </section>
      <ContactSheet />
    </main>
    {detail && <DetailDialog key={detail.id} detail={detail} onClose={() => setDetail(null)} />}
  </SheetShell>;
}
