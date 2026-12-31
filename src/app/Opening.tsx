"use client";

import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { buzz, sounds } from "./answer";
import { Skin, Speaker, Tick, drum } from "./Feel";
import { greet, type Sky } from "./greeting";
import o from "./opening.module.css";
import { BLANK } from "./opening-blank";
import { SCENE } from "./opening-scene";
import { BEAT, CUE, KICKS } from "./opening-score";
import { createSound } from "./opening-sound";
import { createShader } from "./shader";
import { VEIL } from "./soft";

/*
 * The opening. A blank page with a soft cloud of light on it, lights chasing round inside; it gathers speed, and at
 * the drop bursts over the whole screen. It greets whoever is there by the hour, with a thought or with what is up in
 * the sky where they are, a line to a beat, says it is glad they came, and goes the way it came: back into the cloud,
 * and the cloud out of sight, with the page behind it. Inspired by Arc's first-launch animation.
 *
 * Nothing has to be pressed. The sound starts by itself where the browser allows that; most hold it back until there has
 * been a press, which a few words under the cloud say while it is so, and then any press at all brings it in, in time, but for one that leaves: a scrap of music on the way out is
 * only a noise. The speaker turns it off for this visit, and shows at any moment whether there is something to hear. Escape
 * and "Skip intro" leave at once, and the music dies away behind them.
 */
const LINE = "Glad you're here.";
/** When the light starts to show, how long it takes to go again, and after how much of that it is no longer in the way, in seconds. */
const RISE = .4, HOME = 3.1, CLEAR = 2.5;
/** How long the music takes to die away for somebody who leaves early, in seconds. */
const FADE = 1.6;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (from: number, to: number, value: number) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };

// The script at the top of the page has already decided, before anything was painted. If this took so long to load that
// the page has come back by itself, leave it be.
let due: boolean | undefined;
const isDue = () => (due ??= document.getElementById(BLANK) !== null && getComputedStyle(document.body).visibility === "hidden");
const never = () => () => {};
const unveil = () => document.getElementById(BLANK)?.remove();
/** What moves on the page behind (Snow.tsx, Lit.tsx) waits while this is said, so that a phone has only the opening to draw. */
const busy = (on: boolean) => { document.documentElement.toggleAttribute("data-opening", on); };
/** And what is on the page only starts to come in (soft.ts) once the light is all but gone. */
const veil = (on: boolean) => { document.documentElement.toggleAttribute(VEIL, on); };

export default function Opening() {
  const showing = useSyncExternalStore(never, isDue, () => false);
  const [over, setOver] = useState(false);
  return showing && !over ? <Stage onOver={() => { unveil(); setOver(true); }} /> : null;
}

type Step = "drift" | "burst" | "greet" | "hush" | "meet" | "leave";
const STEPS: [Step, number][] = [["burst", CUE.drop], ["greet", CUE.greet - .1], ["hush", CUE.hush], ["meet", CUE.meet - .1], ["leave", CUE.leave]];
/** A line starts this long ahead of its beat, so that its first letters are there when the beat is. */
const LEAD = .06;
/** By now a browser has said whether it lets the sound start, and the speaker shows. */
const ASKED = 1;
/** Once the words have settled and nothing else is going on, the page starts to be put together under the light. */
const THROUGH = CUE.drop + 6 * BEAT;
/** The opening can be felt too, in the same beats as it is heard: a slow pulse, quicker as it draws in, the drop, and then the kicks. When, and how long. */
const PULSES: [number, number][] = [...[7, 6, 5, 4, 3, 2, 1.5, 1, .67, .33].map((beat): [number, number] => [CUE.drop - beat * BEAT, 12]), [CUE.drop, 40], ...KICKS.slice(1).map((step): [number, number] => [CUE.drop + step * BEAT / 4, 18])];
/** What browsers count as a press, the earliest first. Which of them does it is not the same for a mouse, a finger and every browser. */
const PRESSES = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;

function Stage({ onOver }: { onOver: () => void }) {
  const stage = useRef<HTMLDialogElement>(null), skin = useRef<HTMLInputElement>(null);
  const finish = useRef(onOver);
  /** Nothing can be heard: it was turned off, or the browser is holding it back. And whether that was so as a press on the speaker began, since the press itself lets the sound in. */
  const [quiet, setQuiet] = useState(() => !sounds.on()), before = useRef<boolean | null>(null);
  /** It is wanted, and the browser holds it back. */
  const [held, setHeld] = useState(false);
  // Picked once, so that a thought already chosen stays when word comes that there is nothing much in the sky.
  const [luck] = useState(() => Math.random());
  const [said, setSaid] = useState(() => greet(new Date(), null, luck));
  useEffect(() => { finish.current = onOver; });

  useEffect(() => {
    const dialog = stage.current;
    if (!dialog) return;
    // Made here rather than in the markup, so a canvas is never asked for a second context after its first was let go.
    const canvas = document.createElement("canvas");
    const shader = createShader(canvas, SCENE, { alpha: true });
    if (!shader) { finish.current(); return; }
    dialog.prepend(canvas);

    // No two visits look alike: where the lights start, how each one wanders, which way round, and how far each chord throws them.
    const chance = (from: number, to: number) => from + (to - from) * Math.random();
    const way = chance(-1, 1) < 0 ? -1 : 1, throws = [[0, chance(1, 1.6)], [4, chance(.35, .8)], [8, chance(.35, .8)], [10, chance(.2, .5)]], drift = [chance(0, 6), chance(0, 6)];
    shader.set("u_seed", chance(0, 60)); shader.set("u_way", way);
    const dark = matchMedia("(prefers-color-scheme: dark)");

    let clock = 0, next = 0, pulse = 0, last = performance.now(), frame = 0, turn = 0, tall = 1;
    const sound = createSound(() => clock);
    const asking = new AbortController();
    fetch("/api/sky", { signal: asking.signal }).then((answer) => answer.ok ? answer.json() : null).then((sky: Sky | null) => {
      if (sky && clock < CUE.greet - .4) setSaid(greet(new Date(), sky, luck));
    }).catch(() => { /* it goes by the clock alone */ });

    const size = () => {
      const w = dialog.clientWidth, h = dialog.clientHeight, short = Math.max(1, Math.min(w, h));
      const scale = Math.min(1, Math.sqrt(1_600_000 / Math.max(1, w * h)));
      tall = Math.sqrt(h / short);
      shader.size(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
    };
    const draw = () => {
      // The end is the beginning run backwards: the light draws in to the cloud it burst from, and that grows smaller and
      // fainter until it has not begun.
      const since = Math.max(0, clock - CUE.drop), age = Math.max(0, clock - RISE), going = Math.max(0, clock - CUE.leave), home = smooth(0, 2.2, going);
      // The field is thrown round by the drop, and again by each new chord, which slides in from these beats.
      const swirl = throws.reduce((sum, [beat, far]) => sum + far * (1 - Math.exp(-Math.max(0, since - beat * BEAT) / .8)), 0);
      // It floats about a little, draws itself in just before the drop, and then blows up, fast at first.
      const still = 1 - smooth(CUE.wind, CUE.drop, clock) + home;
      const blown = going ? 24 ** (1 - home) : 1 + 5.4 * (1 - Math.exp(-since / .22)) + 2.5 * since;
      const size = .205 * Math.min(1.3, tall) * (.55 + .45 * smooth(0, 1.3, age) * (1 - smooth(1.5, HOME, going))) * (1 + .035 * Math.sin(clock * 1.3)) * (.86 + .14 * still) * blown;
      shader.set("u_cloud", .030 * Math.sin(clock * .80 + drift[0]) * still, .026 * Math.cos(clock * .63 + drift[1]) * still, size);
      shader.set("u_time", clock * 1.2 + 8); shader.set("u_turn", turn); shader.set("u_age", age);
      shader.set("u_bright", dark.matches ? 1 : 0); shader.set("u_show", smooth(0, .9, age) * (1 - smooth(1.7, HOME, going)));
      shader.set("u_fill", going ? 0 : smooth(.06, .60, since)); shader.set("u_field", smooth(.24, .62, since) * (1 - smooth(.4, 1.7, going)));
      shader.set("u_swirl", way * swirl);
      shader.set("u_home", home);
      // Night falls once the burst is over, and has lifted before the light goes: navy thinning out over white would be grey.
      shader.set("u_night", smooth(.35, 1.6, since) * (1 - smooth(0, .7, going)));
      shader.draw();
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // Time only passes while it can be seen. Once there is something to hear, the picture keeps to that: it hurries when it
      // is behind, and when it is ahead it slows down until the music is there too, but never stops or runs back.
      // Music that comes in much too late is taken up from where the picture is instead.
      const passed = Math.max(0, Math.min((now - last) / 1000, .05)), heard = sound.heard(); last = now; clock += passed;
      if (heard !== null) { const behind = heard - clock; if (behind < -2) sound.again(); else clock += behind > .2 ? behind : Math.max(behind * .12, -.6 * passed); }
      turn += passed * (2.1 + .7 * smooth(CUE.gather, CUE.wind, clock) + 4 * smooth(CUE.wind, CUE.drop, clock) * (1 - smooth(CUE.drop, CUE.drop + .5, clock)));
      while (next < STEPS.length && clock >= STEPS[next][1]) dialog.dataset.step = STEPS[next++][0];
      for (const line of dialog.querySelectorAll<HTMLElement>("[data-at]:not([data-on])")) if (clock >= Number(line.dataset.at) - LEAD) line.dataset.on = "";
      for (; pulse < PULSES.length && clock >= PULSES[pulse][0]; pulse++) if (clock - PULSES[pulse][0] < .1) drum(skin.current, PULSES[pulse][1]);
      if (clock >= THROUGH) dialog.dataset.through = "";
      if (clock >= CUE.leave + 1) busy(false);
      if (clock >= CUE.leave + CLEAR) veil(false);
      if (clock > ASKED) { setQuiet(!sounds.on() || sound.held); setHeld(sounds.on() && sound.held); }
      draw();
      if (clock >= CUE.leave + HOME) { cancelAnimationFrame(frame); finish.current(); }
    };

    const wake = (event: Event) => { if (!(event.target instanceof Element && event.target.closest("[data-leaves]")) && !(event instanceof KeyboardEvent && event.key === "Escape")) sound.wake(); };
    const shut = () => { if (!dialog.open) finish.current(); };    // Escape. The event is late, so make sure it is still true.
    const hold = (event: Event) => { if (event.target !== skin.current) event.preventDefault(); };   // the page behind stays where it is; a switch sees to that itself
    const touched = (event: Event) => { if (!(event.target instanceof Element && event.target.closest("a, button"))) buzz("tap"); };
    const seen = () => { last = performance.now(); sound.pause(document.hidden); };
    const watch = new ResizeObserver(() => { size(); draw(); });

    busy(true); veil(true);
    if (!dialog.open) dialog.showModal();
    unveil();                                                      // covered from here on, and drawn while there is nothing to see yet
    dialog.focus({ preventScroll: true });                         // not the first button, or Enter would press it
    size(); dialog.dataset.step = "drift"; watch.observe(dialog);
    for (const press of PRESSES) dialog.addEventListener(press, wake); dialog.addEventListener("close", shut); dialog.addEventListener("click", touched);
    dialog.addEventListener("wheel", hold, { passive: false }); dialog.addEventListener("touchmove", hold, { passive: false });
    document.addEventListener("visibilitychange", seen);
    frame = requestAnimationFrame(tick);
    return () => {
      busy(false); veil(false); cancelAnimationFrame(frame); watch.disconnect(); asking.abort(); sound.close(clock >= CUE.leave ? 0 : FADE);
      for (const press of PRESSES) dialog.removeEventListener(press, wake); dialog.removeEventListener("close", shut); dialog.removeEventListener("click", touched);
      dialog.removeEventListener("wheel", hold); dialog.removeEventListener("touchmove", hold);
      document.removeEventListener("visibilitychange", seen);
      shader.dispose(); canvas.remove(); if (dialog.open) dialog.close();
    };
  }, [luck]);

  return <dialog ref={stage} className={o.stage} aria-label="Welcome" tabIndex={-1}>
    <p className={o.aloud} role="status">{said.hello} {said.line} {LINE}</p>
    <p className={o.ask} data-on={held || undefined} aria-hidden="true">{matchMedia("(hover: none)").matches ? "Tap" : "Click"} for sound</p>
    <p className={`${o.words} ${o.greeting}`} aria-hidden="true">
      <Line text={said.hello} beat={1} />
      <Line text={said.line} beat={2} />
    </p>
    <p className={`${o.words} ${o.meeting}`} aria-hidden="true"><Line text={LINE} beat={9} /></p>
    <Skin ref={skin} />
    <button type="button" className={o.sound} aria-label={quiet ? "Turn the sound on" : "Turn the sound off"} onPointerDown={() => { before.current = quiet; }} onKeyDown={(event) => { if (!event.repeat) before.current = quiet; }}
      onClick={() => { buzz("tap"); sounds.set(before.current ?? quiet); before.current = null; }}><Speaker on={!quiet} size={22} /><Tick /></button>
    {/* Both licences ask for this wherever what they gave is shown. */}
    {said.from === "weather" && <a className={o.credit} href="https://open-meteo.com/" target="_blank" rel="noopener" title="Weather data by Open-Meteo.com, CC BY 4.0, put into words here">Weather by Open-Meteo<Tick /></a>}
    {said.from === "comet" && <a className={o.credit} href="https://cobs.si/help/data_policy/" target="_blank" rel="noopener" title="Comet data by the COBS Comet Observation Database, CC BY-NC-SA 4.0, put into words here">Comet data by COBS<Tick /></a>}
    <button type="button" className={o.skip} data-leaves="" onClick={() => { buzz("tap"); onOver(); }}>Skip intro<Tick /></button>
  </dialog>;
}

/**
 * A line of writing. It comes up in one soft wave from its first letter to its last, which sets off as `beat` lands,
 * counted from the drop. Letters are held together by the word, so a line only breaks between words.
 */
function Line({ text, beat }: { text: string; beat: number }) {
  let i = 0;
  return <span className={o.line} data-at={(CUE.drop + beat * BEAT).toFixed(3)} style={{ "--step": `${Math.min(42, 620 / text.length).toFixed(1)}ms` } as CSSProperties}>
    {text.replaceAll("'", "’").split(" ").map((word, w) => <Fragment key={w}>{w > 0 && " "}<span className={o.word}>
      {[...word].map((letter, l) => <span key={l} className={o.letter} data-soft={letter} style={{ "--i": i++ } as CSSProperties}><span>{letter}</span></span>)}
    </span></Fragment>)}
  </span>;
}
