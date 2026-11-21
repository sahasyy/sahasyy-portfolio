"use client";

import Image from "next/image";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent, type Ref, type RefObject } from "react";
import { BorderBeam } from "border-beam";
import { DistortionWave } from "distortion-waves";
import { Liquid } from "liquid-gooey";
import { collections, pieces, type Collection, type Detail } from "./portfolio-data";
import { Cover, drawn } from "./Covers";
import GradientField, { type Pointer, type Tints } from "./GradientField";
import { Icon } from "./Icons";
import w from "./work.module.css";

export type WorkTableHandle = { open: (detail: Detail) => void };

/** Where a card rests: its centre as a share of the table's width and height, its tilt in degrees, its scale and its depth. */
type Place = { x: number; y: number; r: number; s: number; z: number; spare?: boolean };
/** One table shape. `ring` is the circle a collection blooms into (centre height and radius, as shares of the table's
    height); `spares` is where the cards outside it wait. */
type Shape = { aspect: number; columns: number; jitter: [number, number]; tilt: number; ring: { y: number; r: number; scale: number }; spares: [number, number][]; spareScale: number };

const WIDE: Shape = { aspect: 1.5, columns: 3, jitter: [.07, .08], tilt: 8, ring: { y: .52, r: .3, scale: 1.04 }, spares: [[.075, .2], [.075, .5], [.075, .8], [.925, .2], [.925, .5], [.925, .8]], spareScale: .5 };
const NARROW: Shape = { aspect: .6, columns: 2, jitter: [.03, .025], tilt: 5, ring: { y: .3, r: .19, scale: 1 }, spares: [[.2, .68], [.5, .68], [.8, .68], [.2, .84], [.5, .84], [.8, .84]], spareScale: .56 };
const NARROW_QUERY = "(max-width: 700px)";

/** The colour each piece brings with it, lifted from its cover. */
const ACCENTS: Record<string, string> = { catchup: "#436cf4", neurovision: "#5f84ee", earth2echo: "#8f8cff", doculabubu: "#9fb340", acm: "#f28a2e", securecheck: "#3f8f72", fox: "#e0683a", parkguard: "#7fae5f", sola: "#ffc933" };
/** The wash behind the table: at rest, and as each collection gathers. */
const TINTS: Record<string, Tints> = {
  scatter: ["#5b84ff", "#a99bff", "#ffb48a"],
  students: ["#3f6cf5", "#8db4ff", "#ffcf4d"],
  access: ["#f08a3c", "#ff9e7a", "#a9c653"],
  signal: ["#6f7dff", "#b7a0ff", "#57c9c2"],
};

/** A small seeded generator (mulberry32), so a scatter is the same on the server and in the browser. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cards strewn over a loose lattice: every one stays readable, none sits square. A new seed deals them to new cells. */
function scatter(shape: Shape, seed: number): Place[] {
  const next = random(seed * 7919 + shape.columns);
  const count = pieces.length, rows = Math.ceil(count / shape.columns);
  const cells = pieces.map((_, index) => index), depth = pieces.map((_, index) => index);
  const shuffle = (list: number[]) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } };
  if (seed) shuffle(cells);
  shuffle(depth);
  return pieces.map((_, index) => {
    const cell = cells[index], row = Math.floor(cell / shape.columns), inRow = Math.min(shape.columns, count - row * shape.columns);
    // A short last row sits centred under the others.
    const column = cell % shape.columns + (shape.columns - inRow) / 2;
    return {
      x: .5 + ((column + .5) / shape.columns - .5) * .88 + (next() - .5) * shape.jitter[0],
      y: .5 + ((row + .5) / rows - .5) * .9 + (next() - .5) * shape.jitter[1],
      r: (next() - .5) * 2 * shape.tilt, s: 1, z: 1 + depth[index],
    };
  });
}

/** A collection blooms into a circle: its cards take the points of the ring, leaning with it; the rest step back to the edges. */
function bloom(shape: Shape, members: string[], seed: number): Place[] {
  const next = random(seed * 7919 + 31 + shape.columns);
  let spare = 0;
  return pieces.map((piece) => {
    const petal = members.indexOf(piece.id);
    if (petal < 0) { const [x, y] = shape.spares[spare++ % shape.spares.length]; return { x, y, r: (next() - .5) * 14, s: shape.spareScale, z: 1, spare: true }; }
    const angle = (petal / members.length - .25) * Math.PI * 2;
    return { x: .5 + Math.cos(angle) * shape.ring.r / shape.aspect, y: shape.ring.y + Math.sin(angle) * shape.ring.r, r: Math.cos(angle) * 5, s: shape.ring.scale, z: 10 + petal };
  });
}

const watchNarrow = (notify: () => void) => { const query = matchMedia(NARROW_QUERY); query.addEventListener("change", notify); return () => query.removeEventListener("change", notify); };
/** Rounded so the server and the browser write the same number into the markup. */
const n = (value: number) => +value.toFixed(4);
const collectionOf = (id: string) => collections.find((collection) => collection.pieces.includes(id));

/** One piece's story: its cover, a photograph from the day, and the words. It takes the table's place while it is open. */
function Story({ detail, live, back, onClose, onStep }: { detail: Detail; live: boolean; back: RefObject<HTMLButtonElement | null>; onClose: () => void; onStep: (by: number) => void }) {
  const more = detail as Detail & { award?: string; tech?: string; role?: string; dates?: string };
  const at = pieces.findIndex((piece) => piece.id === detail.id), collection = collectionOf(detail.id), photo = detail.images?.[0];
  const number = (value: number) => String(value).padStart(2, "0");
  return <article className={w.story} aria-labelledby="story-title" style={{ "--accent": ACCENTS[detail.id] ?? TINTS.scatter[0] } as CSSProperties}>
    <header className={w.storyBar}>
      <button ref={back} type="button" className={w.back} onClick={onClose}><Icon name="left" size={15} />Back to the table</button>
      {at >= 0 && <div className={w.steps}>
        <span>{number(at + 1)} / {number(pieces.length)}</span>
        <button type="button" onClick={() => onStep(-1)} aria-label="Previous piece"><Icon name="left" size={15} /></button>
        <button type="button" onClick={() => onStep(1)} aria-label="Next piece"><Icon name="right" size={15} /></button>
      </div>}
    </header>
    <div className={w.storyBody} key={detail.id}>
      <div className={w.hero}>
        <BorderBeam size="md" theme="light" colorVariant="colorful" strength={.9} active={live}>
          <div className={w.heroCard}>{drawn.has(detail.id) ? <Cover id={detail.id} playing={live} /> : <Image src={detail.image} alt="" fill sizes="(max-width: 700px) 100vw, 480px" />}</div>
        </BorderBeam>
        {photo && <figure className={w.snap}><Image src={photo.src} alt="" width={440} height={330} sizes="220px" /><figcaption>{photo.alt}</figcaption></figure>}
      </div>
      <div className={w.words}>
        <p className={w.kicker}>{collection && <b>{collection.title}</b>}<span>{more.award ?? (more.role ? `${more.role} · ${more.dates}` : "Field notes")}</span></p>
        <h3 id="story-title">{detail.title}</h3>
        <p className={w.lede}>{detail.subtitle}</p>
        {detail.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {more.tech && <ul className={w.tech} aria-label="Built with">{more.tech.split(" / ").map((tool) => <li key={tool}>{tool}</li>)}</ul>}
        {detail.links.length > 0 && <div className={w.links}>{detail.links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<Icon size={14} /></a>)}</div>}
      </div>
    </div>
  </article>;
}

/**
 * The work, on a table. Nine cards lie scattered over a soft wash of colour; a collection blooms into a circle; a card
 * opens into its own story, carried in by a wave that starts from the card and folds back into it on the way out.
 */
export default function WorkTable({ ref }: { ref?: Ref<WorkTableHandle> }) {
  const [view, setView] = useState("scatter");
  const [seed, setSeed] = useState(0);
  // The collection last chosen keeps its name on the table while it fades out.
  const [named, setNamed] = useState<Collection>(collections[0]);
  const [shown, setShown] = useState<Detail | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [source, setSource] = useState<Element | { x: number; y: number; w: number; h: number } | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const narrow = useSyncExternalStore(watchNarrow, () => matchMedia(NARROW_QUERY).matches, () => false);
  const root = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const cards = useRef(new Map<string, HTMLButtonElement>());
  const pointer = useRef<Pointer>({ x: 0, y: 0, inside: false });

  const collection = collections.find((item) => item.id === view);
  const [wide, small] = useMemo(() => [WIDE, NARROW].map((shape) => collection ? bloom(shape, collection.pieces, seed) : scatter(shape, seed)), [collection, seed]);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const seen = new IntersectionObserver(([entry]) => setPlaying(entry.isIntersecting), { threshold: .1 });
    seen.observe(node);
    return () => seen.disconnect();
  }, []);

  const open = useCallback((detail: Detail) => {
    const stage = table.current;
    // The wave leaves from the piece's own card; a story with no card on the table comes in from the top edge.
    setSource(cards.current.get(detail.id) ?? { x: (stage?.clientWidth ?? 600) / 2 - 24, y: 0, w: 48, h: 8 });
    setShown(detail); setRevealed(true); setHot(null);
    if (!stage) return;
    // Bring the table fully into view, moving the page as little as that takes.
    const box = stage.getBoundingClientRect(), room = innerHeight - box.height;
    const top = room > 96 ? Math.min(Math.max(box.top, 72), room - 24) : 72;
    if (Math.abs(box.top - top) > 4) scrollBy({ top: box.top - top, behavior: "smooth" });
  }, []);
  useImperativeHandle(ref, () => ({ open }), [open]);

  const close = useCallback(() => setRevealed(false), []);
  const step = (by: number) => {
    if (!shown) return;
    const next = pieces[(pieces.findIndex((piece) => piece.id === shown.id) + by + pieces.length) % pieces.length];
    setShown(next); setSource(cards.current.get(next.id) ?? source);
  };
  const finished = (isOpen: boolean) => {
    if (isOpen) { back.current?.focus({ preventScroll: true }); return; }
    const card = shown && cards.current.get(shown.id);
    setShown(null);
    card?.focus({ preventScroll: true });
  };

  // A card the pointer rests on has its story set up behind the table, so the wave has its picture of both before the click.
  useEffect(() => {
    if (!hot || revealed) return;
    const timer = window.setTimeout(() => setShown(pieces.find((piece) => piece.id === hot) ?? null), 140);
    return () => window.clearTimeout(timer);
  }, [hot, revealed]);

  useEffect(() => {
    if (!revealed) return;
    const onKey = (event: KeyboardEvent) => {
      const here = !document.activeElement || document.activeElement === document.body || root.current?.contains(document.activeElement);
      if (event.key === "Escape") { event.preventDefault(); close(); }
      else if (here && event.key === "ArrowRight") step(1);
      else if (here && event.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const choose = (id: string) => {
    const chosen = collections.find((item) => item.id === id);
    if (chosen) setNamed(chosen);
    // Every return to the scatter deals the cards again.
    else setSeed((value) => value + 1);
    setView(id);
  };

  const move = (event: PointerEvent) => {
    pointer.current = { x: event.clientX, y: event.clientY, inside: true };
    const node = table.current;
    if (!node || event.pointerType !== "mouse") return;
    const box = node.getBoundingClientRect();
    node.style.setProperty("--px", ((event.clientX - box.left) / box.width * 2 - 1).toFixed(3));
    node.style.setProperty("--py", ((event.clientY - box.top) / box.height * 2 - 1).toFixed(3));
  };
  const leave = () => {
    pointer.current = { ...pointer.current, inside: false };
    table.current?.style.setProperty("--px", "0"); table.current?.style.setProperty("--py", "0");
  };

  // The wash follows what is happening: it takes a story's colour and pools behind its cover, gathers inside a blooming
  // circle, and settles under whichever card the pointer or the keyboard is on.
  const shape = narrow ? NARROW : WIDE, places = narrow ? small : wide;
  const hotAt = hot ? places[pieces.findIndex((piece) => piece.id === hot)] : null;
  const telling = shown && revealed ? shown : null;
  const tints = useMemo<Tints>(() => {
    const base = TINTS[telling ? collectionOf(telling.id)?.id ?? "scatter" : view] ?? TINTS.scatter;
    const lead = telling ? ACCENTS[telling.id] : hot ? ACCENTS[hot] : undefined;
    return lead ? [lead, base[1], base[2]] : base;
  }, [telling, view, hot]);
  const focus = useMemo<[number, number]>(() => telling ? (narrow ? [.5, .16] : [.25, .52]) : hotAt ? [hotAt.x, hotAt.y] : [.5, shape.ring.y], [telling, narrow, hotAt, shape]);
  const gather = telling ? 1 : hotAt ? .62 : collection ? .9 : 0;

  const options = [{ id: "scatter", label: "Scatter" }, ...collections.map((item) => ({ id: item.id, label: item.title }))];
  const active = options.findIndex((option) => option.id === view);

  return <div ref={root} className={w.work} data-open={revealed || undefined} data-unmeasured="" onPointerMove={move} onPointerLeave={leave}>
    <div className={w.bar} inert={revealed}>
      <div className={w.switch} role="group" aria-label="Arrange the work">
        <div className={w.goo} aria-hidden="true">
          <Liquid fill="#fff" shadow="0 1px 2px rgba(16,20,28,.1), 0 6px 14px -4px rgba(16,20,28,.16)" style={{ width: "100%", height: "100%" }}>
            <Liquid.Item effect="move"><i className={w.thumb} style={{ translate: `${active * 100}% 0` }} /></Liquid.Item>
          </Liquid>
        </div>
        {options.map((option) => <button key={option.id} type="button" aria-pressed={option.id === view} onClick={() => choose(option.id)}>{option.label}</button>)}
      </div>
      <p className={w.hint}>Nine pieces. Pick one for its story.</p>
    </div>
    <div className={w.ground}>
      <GradientField className={w.field} tints={tints} focus={focus} gather={gather} pointer={pointer} />
      <DistortionWave className={w.stage} type="center" revealed={revealed} source={source} palette={telling ? ACCENTS[telling.id] ?? "colorful" : "colorful"} onFinish={finished} live={false}
        revealedContent={shown && <Story detail={shown} live={revealed} back={back} onClose={close} onStep={step} />}>
        <div ref={table} className={w.table} data-view={collection ? "bloom" : "scatter"}
          style={{ "--wide": WIDE.aspect, "--narrow": NARROW.aspect, "--ring-y": WIDE.ring.y, "--ring-r": WIDE.ring.r, "--ring-yn": NARROW.ring.y, "--ring-rn": NARROW.ring.r } as CSSProperties}>
          <i className={w.ring} aria-hidden="true" />
          <p className={w.label} aria-live="polite"><b>{named.title}</b><span>{named.line}</span></p>
          {pieces.map((piece, index) => {
            const a = wide[index], b = small[index];
            return <div key={piece.id} className={w.slot} data-spare={a.spare || undefined}
              style={{ "--x": n(a.x), "--y": n(a.y), "--r": n(a.r), "--s": a.s, "--xn": n(b.x), "--yn": n(b.y), "--rn": n(b.r), "--sn": b.s, "--z": a.z, "--i": index, "--depth": 3 + a.z } as CSSProperties}>
              <div className={w.drift}>
                <BorderBeam className={w.lift} size="md" theme="light" colorVariant="colorful" strength={.85} active={hot === piece.id}>
                  <button ref={(node) => { if (node) cards.current.set(piece.id, node); else cards.current.delete(piece.id); }} type="button" className={w.card} data-plot="media"
                    aria-label={`${piece.title}: ${piece.description}`} onClick={() => open(piece)}
                    onPointerEnter={() => setHot(piece.id)} onPointerLeave={() => setHot((id) => id === piece.id ? null : id)}
                    onFocus={() => setHot(piece.id)} onBlur={() => setHot((id) => id === piece.id ? null : id)}>
                    <Cover id={piece.id} playing={playing && !revealed} />
                  </button>
                </BorderBeam>
              </div>
            </div>;
          })}
        </div>
      </DistortionWave>
    </div>
  </div>;
}
