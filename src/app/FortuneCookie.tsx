"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { pull, type Pull } from "./fortunes";
import s from "./fortune.module.css";

/*
 * A fortune cookie, drawn on the sheet in graphite like everything else on it: an outline, hatched shade on the
 * folded-in side, a ground line and a dimension. Press it and a pencil crack runs down the fold, the halves spring
 * apart, a few crumbs land, and a plain paper slip unrolls with the fortune typed onto it. The back of the slip
 * has lucky numbers and a word of Hindi. Another cookie draws itself in, line by line.
 */

// The fold, in a 140 × 100 drawing: a dome with a pinched crease down its middle (the double ridge where the dough
// was folded over), two pointed wings, and the notch at the bottom where the slip pokes out. The whole drawing sits
// tilted a few degrees, the way a cookie lands on a table, so it never reads as a flat symmetrical badge.
const OUTLINE = "M16 64C17 41 37 23 61 21C64 21 66 23 68 23C70 23 72 21 76 21C102 22 122 40 124 64C114 70 97 73 85 70C78 68 74 64 70 58C66 64 61 68 55 70C43 73 26 70 16 64Z";
const CREASE = "M70 58C73 47 72 35 68 23";
const RIDGE = "M74 57C78 48 78 37 74 23";
const WINGS = ["M19 63C30 59 45 59 57 64", "M121 63C110 59 95 59 83 64"];
const SHADE = "M70 58C73 47 72 35 68 23C66 23 64 21 61 21C42 23 26 35 20 54C33 53 50 55 60 62C64 64 67 62 70 58Z";
const TAB = "M65.5 62.5 72.5 77.5 77 75.5 71 61";
const POSE = "translate(0 3) rotate(-9 70 60)";
// The break follows the crease, wandering a little either side of it.
const CRACK = [[68, 14], [66, 26], [71, 34], [67, 42], [72, 50], [70, 58], [70, 104]];
// The edge it leaves is drawn only inside the cookie; the full line, run on past it, is what splits the drawing.
const crackLine = `M${CRACK.slice(0, -1).map(([x, y]) => `${x} ${y}`).join("L")}`;
const side = (edge: number) => `M${edge} -6H68${CRACK.map(([x, y]) => `L${x} ${y}`).join("")}H${edge}Z`;
const HATCH = Array.from({ length: 26 }, (_, i) => -18 + i * 3.2);

/** The cookie's lines. Drawn once per half, each half clipped to its own side of the crack. */
function Sketch({ id }: { id: string }) {
  return <>
    <clipPath id={`${id}-shade`}><path d={SHADE} /></clipPath>
    <clipPath id={`${id}-body`}><path d={OUTLINE} /></clipPath>
    <g className={s.hatch} clipPath={`url(#${id}-shade)`}>
      {HATCH.map((x) => <line key={x} x1={x} y1="80" x2={x + 52} y2="18" />)}
    </g>
    <g className={s.ink} filter="url(#pencil)">
      <path className={`${s.outline} ${s.draw}`} d={OUTLINE} pathLength={1} />
      <path className={`${s.crease} ${s.draw}`} d={CREASE} pathLength={1} style={{ "--delay": ".5s" } as CSSProperties} />
      {[RIDGE, ...WINGS].map((d, i) => <path key={d} className={`${s.fine} ${s.draw}`} d={d} pathLength={1} style={{ "--delay": `${.62 + i * .1}s` } as CSSProperties} />)}
      <path className={s.crackEdge} d={crackLine} clipPath={`url(#${id}-body)`} />
    </g>
  </>;
}

type Crumb = { x: number; y: number; dx: number; up: number; fall: number; r: number; delay: number };
type Phase = "whole" | "cracked" | "clearing";

/** A dry snap: a few milliseconds of filtered noise with two sharper clicks in it. Quiet, and only on a press. */
function snap(audio: AudioContext) {
  const at = audio.currentTime + .01, length = Math.floor(audio.sampleRate * .07);
  const grain = audio.createBuffer(1, length, audio.sampleRate), samples = grain.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;
  [.004, .021].forEach((t) => { const i = Math.floor(t * audio.sampleRate); samples[i] = 1; samples[i + 1] = -.8; });
  const source = audio.createBufferSource(), band = audio.createBiquadFilter(), level = audio.createGain();
  source.buffer = grain; band.type = "bandpass"; band.frequency.value = 2600; band.Q.value = .9; level.gain.value = .07;
  source.connect(band).connect(level).connect(audio.destination);
  source.start(at);
}

export default function FortuneCookie() {
  const id = useId().replace(/:/g, "");
  const root = useRef<HTMLDivElement>(null);
  const cookie = useRef<HTMLButtonElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const timers = useRef<number[]>([]);
  const [phase, setPhase] = useState<Phase>("whole");
  const [fortune, setFortune] = useState<Pull | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState(false);
  const [crumbs, setCrumbs] = useState<Crumb[]>([]);

  // The sketch draws itself in the first time it comes on screen.
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setSeen(true); observer.disconnect(); } }, { threshold: .6 });
    observer.observe(node);
    const pending = timers.current;
    return () => { observer.disconnect(); pending.forEach((timer) => window.clearTimeout(timer)); void audio.current?.close(); };
  }, []);

  const crack = () => {
    if (phase !== "whole") return;
    const next = pull(fortune);
    setFortune(next);
    setFlipped(false);
    // Crumbs leave the break and land on the ground line, a few either side.
    setCrumbs(Array.from({ length: 6 + Math.floor(Math.random() * 3) }, (_, i) => {
      // The crack runs from about (63, 27) to (70, 61) once the drawing's tilt is applied.
      const t = .3 + Math.random() * .7, y = 27 + t * 34, way = i % 2 ? 1 : -1;
      return { x: 63 + t * 7 + (Math.random() - .5) * 3, y, dx: way * (8 + Math.random() * 22), up: 4 + Math.random() * 8, fall: 79 - y - Math.random() * 1.5, r: .3 + Math.random() * .55, delay: Math.random() * .08 };
    }));
    setPhase("cracked");
    try { audio.current ??= new AudioContext(); snap(audio.current); } catch { /* no sound, still cracks */ }
  };

  const again = () => {
    setPhase("clearing");
    timers.current.push(window.setTimeout(() => {
      setPhase("whole"); setFortune(null); setCrumbs([]); setRound((value) => value + 1);
      cookie.current?.focus({ preventScroll: true });
    }, 420));
  };

  const text = fortune?.text ?? "";
  const announcement = !fortune ? "" : flipped
    ? `Lucky numbers ${fortune.numbers.join(", ")}. Learn Hindi: ${fortune.hindi.word}, ${fortune.hindi.latin}, ${fortune.hindi.meaning}.`
    : `Your fortune: ${text}`;

  return <div ref={root} className={s.fortune} data-phase={phase} data-seen={seen || undefined}>
    <button ref={cookie} type="button" className={s.cookie} onClick={crack} aria-disabled={phase !== "whole"}
      aria-label={phase === "whole" ? "Crack open a fortune cookie" : "A cracked fortune cookie"}>
      <svg key={round} viewBox="0 0 140 100" aria-hidden="true" focusable="false">
        <defs>
          <clipPath id={`${id}-left`}><path d={side(-10)} /></clipPath>
          <clipPath id={`${id}-right`}><path d={side(150)} /></clipPath>
        </defs>
        <g className={s.ground} filter="url(#pencil)">
          <path className={s.draw} d="M6 80H134" pathLength={1} style={{ "--delay": ".15s" } as CSSProperties} />
          {[40, 52, 64, 76, 88, 100].map((x, i) => <path key={x} className={s.shadow} d={`M${x} 82.5h${i % 2 ? 7 : 9}`} />)}
        </g>
        <g className={s.lift}>
          <g transform={POSE}>
            <g className={s.half} data-side="left" clipPath={`url(#${id}-left)`}><Sketch id={`${id}l`} /></g>
            <g className={s.half} data-side="right" clipPath={`url(#${id}-right)`}><Sketch id={`${id}r`} /></g>
            <path className={s.tab} d={TAB} filter="url(#pencil)" />
          </g>
        </g>
        <g className={s.crumbs}>
          {crumbs.map((crumb, i) => <circle key={i} cx={crumb.x} cy={crumb.y} r={crumb.r}
            style={{ "--dx": crumb.dx, "--up": crumb.up, "--fall": crumb.fall, "--delay": `${crumb.delay}s` } as CSSProperties} />)}
        </g>
        <g className={s.dimension}>
          <path d="M17 84v12M124 84v12M17 91H62M79 91H124M14.5 93.5l5-5M121.5 93.5l5-5" />
          <text x="70.5" y="93.4" textAnchor="middle">64</text>
        </g>
      </svg>
    </button>
    <span className={s.note} aria-hidden="true">
      crack one open
      <svg viewBox="0 0 40 20" width="40" height="20" focusable="false"><path d="M2 6C12 2 26 4 35 13M35 13l-6-.5M35 13l-1.5-5.5" filter="url(#pencil)" /></svg>
    </span>
    {fortune && <div className={s.slip} data-flipped={flipped || undefined} style={{ "--lean": `${fortune.lean.toFixed(2)}deg` } as CSSProperties}>
      <div className={s.sheet}>
        <div className={s.face} aria-hidden={flipped}>
          <p className={s.text} aria-hidden="true">{Array.from(text).map((glyph, i) => <span key={i} style={{ "--i": i } as CSSProperties}>{glyph}</span>)}</p>
          <span className={s.srOnly}>{text}</span>
          <p className={s.meta}><span>Fortune</span><span>No. {String(fortune.index + 1).padStart(2, "0")}</span></p>
        </div>
        <div className={`${s.face} ${s.back}`} aria-hidden={!flipped}>
          <p className={s.row}><span className={s.label}>Lucky</span><span className={s.numbers}>{fortune.numbers.map((value) => String(value).padStart(2, "0")).join("  ")}</span></p>
          <p className={s.row}><span className={s.label}>Hindi</span><span className={s.word} lang="hi">{fortune.hindi.word}</span><em className={s.latin}>{fortune.hindi.latin}</em></p>
          <p className={s.meaning}>{fortune.hindi.meaning}</p>
        </div>
      </div>
      <div className={s.controls}>
        <button type="button" onClick={() => setFlipped((value) => !value)}>{flipped ? "Turn back" : "Turn over"}</button>
        <span aria-hidden="true">·</span>
        <button type="button" onClick={again}>Another</button>
      </div>
    </div>}
    <p className={s.srOnly} aria-live="polite">{announcement}</p>
  </div>;
}
