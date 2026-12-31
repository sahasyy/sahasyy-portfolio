"use client";

import { useEffect, useRef } from "react";
import { buzz, feel } from "./answer";
import o from "./onward.module.css";
import { rush } from "./rush";

/*
 * The foot of a tab leads on to the next one. Scrolling on where there is nothing left to scroll takes some pulling: the
 * river runs faster and the name of what is next comes up over it, and both go back if it is let go of. Pulled far enough,
 * you fly off into the light at the end of the canyon, and come out of it at the top of the next tab.
 *
 * What brought somebody down here does not count, or the canyon would never be seen: the push has to be a new one.
 */
const WHEEL = 460, FINGER = .24;                     // how far it has to be pulled: with a wheel, in pixels, and with a finger, as a part of the window's height
const KEY = .4;                                      // and how much of that a key is worth
const PAUSE = 170, LONG = 700;                       // a push is new after a pause of this long, or once somebody has gone on pushing down here for this long, in milliseconds
const HOLD = 150, BACK = .55;                        // it stays pulled for this long after the last of a wheel, in milliseconds, and then takes this long to go back, in seconds
const FLY = 780, LAND = 420;                         // into the light, and out of it, in milliseconds
const VANISH = .57;                                  // how far down the picture the river runs out of sight (HORIZON in canyon-scene.ts)
const DOWN = new Set(["ArrowDown", "PageDown", " ", "End"]);

export default function Onward({ next }: { next?: { label: string; href: string } }) {
  const word = useRef<HTMLParagraphElement>(null), light = useRef<HTMLDivElement>(null), leads = useRef(next);
  useEffect(() => { leads.current = next; });

  useEffect(() => {
    const name = word.current, glow = light.current;
    if (!name || !glow) return;
    const root = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)");
    /** How far it is pulled, and what is shown of that, which is always a little behind. */
    let aim = 0, shown = 0, flying = false, frame = 0, last = 0;
    let pushed = 0, size = 0, came = 0, fresh = false, finger: number | null = null;

    const low = () => !root.hasAttribute("data-opening") && root.scrollHeight - innerHeight - scrollY <= 2;
    const show = () => {
      rush.pull = shown;
      name.style.opacity = String(Math.min(1, shown * 1.15)); name.style.transform = `translate(-50%, ${((1 - shown) * 26).toFixed(1)}px) scale(${(.92 + .08 * shown).toFixed(3)})`;
    };
    /** The name and the light are both where the river runs out of sight. */
    const place = () => { const land = document.querySelector("footer > div")?.getBoundingClientRect(); if (land) root.style.setProperty("--vanish", `${Math.round(land.top + land.height * VANISH)}px`); };

    const tick = (now: number) => {
      const step = Math.max(0, Math.min(50, now - last)) / 1000; last = now;  // a first frame may say it began before it was asked for
      if (finger === null && aim < 1 && now - pushed > HOLD) aim = Math.max(0, aim - step / BACK);
      shown += (aim - shown) * (1 - Math.exp(-step * 9));
      if (aim === 0 && shown < .004) shown = 0;
      show();
      if (aim >= 1 && shown > .96 && finger === null) { void fly(); return; }
      frame = shown || aim ? requestAnimationFrame(tick) : 0;
    };
    const pull = (to: number) => {
      if (flying || !leads.current) return;
      aim = Math.max(0, Math.min(1, to)); pushed = performance.now();
      if (!frame && aim) { place(); last = pushed; frame = requestAnimationFrame(tick); }
    };

    /** The rest of a push goes on for a good second after it, and would scroll what has only just come. So the page is held until that is over. */
    const hold = () => {
      const wide = innerWidth - root.clientWidth; root.style.overflow = "hidden"; if (wide) root.style.paddingRight = `${wide}px`;
      return () => { root.style.overflow = root.style.paddingRight = ""; };
    };
    const over = () => new Promise<void>((done) => { const begun = performance.now(), look = () => { const now = performance.now(); if (now - pushed > 90 || now - begun > 1300) done(); else setTimeout(look, 40); }; look(); });

    const fly = async () => {
      const to = leads.current; frame = 0;
      if (!to) return;
      flying = true;
      if (navigator.userActivation?.hasBeenActive === false) buzz("select"); else feel("select");
      const free = hold(), disc = glow.children[0], sheet = glow.children[1], runs: Animation[] = [];
      if (!calm.matches) {
        const go = (thing: Element, frames: Keyframe[], easing: string, delay = 0, duration = FLY - delay) => { const run = thing.animate(frames, { duration, delay, easing, fill: "both" }); runs.push(run); return run.finished; };
        glow.dataset.on = "";
        const begun = performance.now(), gain = () => { if (!flying) return; rush.gone = Math.min(1, (performance.now() - begun) / FLY); if (rush.gone < 1) requestAnimationFrame(gain); }; gain();
        go(name, [{ opacity: 1, transform: "translate(-50%, 0) scale(1)" }, { opacity: 0, transform: "translate(-50%, 0) scale(1.5)" }], "cubic-bezier(.5, 0, .9, .5)", 0, FLY * .62);
        go(disc, [{ transform: "translate(-50%, -50%) scale(.03)", opacity: 0 }, { opacity: 1, offset: .12 }, { transform: "translate(-50%, -50%) scale(4.4)", opacity: 1 }], "cubic-bezier(.55, .05, .85, .55)");
        await go(sheet, [{ opacity: 0 }, { opacity: 1 }], "ease-in", FLY * .5).catch(() => {});
      }
      location.hash = to.href;
      aim = shown = 0; show();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));       // the next tab is up, and at its top
      rush.gone = 0;
      if (runs.length) await glow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LAND, easing: "ease-out", fill: "forwards" }).finished.then((run) => { delete glow.dataset.on; run.cancel(); }).catch(() => {});
      for (const run of runs) run.cancel();
      await over();
      free(); flying = fresh = false; came = 0;
    };

    const wheel = (event: WheelEvent) => {
      const now = performance.now(), by = event.deltaY * (event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? innerHeight : 1), quiet = now - pushed;
      if (flying) { pushed = now; return; }
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;                 // a pinch, or something pushed along sideways
      if (by <= 0 || !low()) { if (by < 0) aim = 0; came = 0; fresh = false; pushed = now; size = Math.abs(by); return; }
      came ||= now;
      // What is left of the last push only ever gets weaker. One that gets stronger is a new one.
      fresh ||= quiet > PAUSE || (by > 14 && (by > size * 1.5 || now - came > LONG));
      size = by; pushed = now;
      if (fresh) pull(aim + by / WHEEL);
    };
    const down = (event: TouchEvent) => { finger = event.touches.length === 1 && low() ? event.touches[0].clientY : null; };
    const drag = (event: TouchEvent) => { if (finger !== null && !flying) { const far = finger - event.touches[0].clientY - 12; if (far > 0 || aim) pull(far / (innerHeight * FINGER)); } };
    const lift = () => { if (finger === null) return; finger = null; pushed = performance.now() - HOLD; };
    const key = (event: KeyboardEvent) => {
      if (!DOWN.has(event.key) || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented || !low()) return;
      if (event.target instanceof Element && event.target.closest(event.key === " " ? "a, button, summary, input, dialog" : "input, dialog")) return;
      pull(aim + KEY);
    };

    addEventListener("wheel", wheel, { passive: true }); addEventListener("keydown", key);
    addEventListener("touchstart", down, { passive: true }); addEventListener("touchmove", drag, { passive: true }); addEventListener("touchend", lift); addEventListener("touchcancel", lift);
    return () => {
      cancelAnimationFrame(frame); rush.pull = rush.gone = 0; root.style.overflow = root.style.paddingRight = "";
      removeEventListener("wheel", wheel); removeEventListener("keydown", key);
      removeEventListener("touchstart", down); removeEventListener("touchmove", drag); removeEventListener("touchend", lift); removeEventListener("touchcancel", lift);
    };
  }, []);

  return <>
    <p ref={word} className={o.word} aria-hidden="true">{next?.label}</p>
    <div ref={light} className={o.light} aria-hidden="true"><i className={o.disc} /><i className={o.sheet} /></div>
  </>;
}
