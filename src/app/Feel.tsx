"use client";

import { useEffect, useSyncExternalStore, type InputHTMLAttributes, type MouseEvent as Press, type RefObject } from "react";
import c from "./feel.module.css";
import { buzz, feel, fetchSounds, sounds, wake } from "./answer";

/**
 * Listens for presses anywhere inside `root` and answers each with a sound and, on a phone, a tap in the hand. What a thing is
 * comes from the nearest data-tap: "row" on one that opens in place, "pick" on what is picked out, "quiet" on what is only
 * felt, or "none" to be left alone. Any other link or button is an ordinary tap.
 */
export function useFeel(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const site = root.current;
    if (!site) return;
    if (sounds.on()) void fetchSounds().catch(() => {});
    const find = ({ target }: Event) => {
      const hit = target instanceof Element ? target.closest<HTMLElement>("a[href], button, summary, [data-tap=quiet]") : null, tap = hit?.closest<HTMLElement>("[data-tap]")?.dataset.tap;
      return hit && tap !== "none" ? { hit, tap } : null;
    };
    // On the way down to the thing pressed, so that this sees it as it was before the press changed it.
    const press = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-tick]")) return;      // a Tick passes its press on, and that one counts
      const found = find(event);
      if (found?.tap === "quiet") buzz("tap");
      else if (found) feel(found.tap === "pick" || (found.tap === "row" && !found.hit.closest("details")?.open) ? "select" : "tap");
    };
    const ready = (event: Event) => { if (find(event)) void wake(event.type === "pointerdown")?.catch(() => {}); };
    const touched = () => {};                                      // Safari only shows a thing as pressed if somebody is listening for touches
    site.addEventListener("click", press, true); site.addEventListener("pointerover", ready); site.addEventListener("pointerdown", ready, true); site.addEventListener("touchstart", touched, { passive: true });
    return () => { site.removeEventListener("click", press, true); site.removeEventListener("pointerover", ready); site.removeEventListener("pointerdown", ready, true); site.removeEventListener("touchstart", touched); };
  }, [root]);
}

const never = () => () => {};
const hasSwitch = () => "switch" in HTMLInputElement.prototype && !("vibrate" in navigator);
/** Only an iPhone. An iPad has the switch and nothing to tick with, so there every link is left as it is. */
const isIPhone = () => hasSwitch() && /iPhone|iPod/.test(navigator.userAgent);
/** An iPad says it is a Mac, but a Mac has no touch. */
const isMac = () => hasSwitch() && !navigator.maxTouchPoints;
/** The switch has been flipped, and felt: now the press goes to what the finger meant, at the place it landed. */
const passOn = (event: Press<HTMLInputElement>) => {
  event.stopPropagation();
  const { clientX, clientY } = event;
  event.currentTarget.closest("[data-tick]")?.parentElement?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, clientX, clientY }));
};
/**
 * The tap in the hand on an iPhone. Safari has no way to ask for one: it gives one when a switch is flipped, and since iOS 26.5
 * only when a finger did it. A label's finger counts as the switch's. So an unseen label lies over whatever this is put in,
 * with a switch of its own out of reach inside it. The label takes the press, the switch is felt, and the press goes on from
 * there. It has to be the label that is touched: a switch keeps hold of a touch, and the page could not be scrolled from it.
 * What this is put in has to be positioned.
 */
export function Tick() {
  const wanted = useSyncExternalStore(never, isIPhone, () => false);
  return wanted ? <label className={c.tick} data-tick="" aria-hidden="true" onClick={(event) => event.stopPropagation()}>
    <input type="checkbox" {...{ switch: "" }} tabIndex={-1} onClick={passOn} />
  </label> : null;
}

/**
 * The one other way an iPhone can be felt: a finger resting on a switch gets a tick each time it is carried across to the
 * switch's other side. So this lies under the finger, over everything it is put in, as one large unseen switch; and `drum`
 * throws it from one side of the finger to the other. The tick comes with the finger's next movement, and a finger that is
 * holding on to a phone is never quite still. A touch that is only a tap is felt once, as anywhere.
 *
 * Only for places where nothing under it has to be pointed at. A tap on a switch is reported as one on its middle, wherever
 * the finger was, and the page cannot be scrolled from it. What is to be pressed has a Tick.
 *
 * A Mac's trackpad ticks in the same way in Safari while it is held down.
 */
export function Skin({ ref, ...rest }: InputHTMLAttributes<HTMLInputElement> & { ref: RefObject<HTMLInputElement | null> }) {
  const wanted = useSyncExternalStore(never, () => isIPhone() || isMac(), () => false);
  useEffect(() => {
    const skin = ref.current;
    if (!skin) return;
    // It starts out on the side the finger is on, or it would tick at once.
    const down = ({ clientX }: PointerEvent) => { const { left, width } = skin.getBoundingClientRect(); skin.checked = clientX > left + width / 2; skin.dataset.side = skin.checked ? "from-left" : "from-right"; };
    const up = () => { delete skin.dataset.side; };
    skin.addEventListener("pointerdown", down); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    return () => { skin.removeEventListener("pointerdown", down); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  }, [ref, wanted]);
  return wanted ? <input ref={ref} type="checkbox" {...{ switch: "" }} className={c.skin} tabIndex={-1} aria-hidden="true" {...rest} /> : null;
}
/** One beat in the hand, this many milliseconds long where a phone lets that be said. Nothing is felt before a first touch. */
export function drum(skin: HTMLInputElement | null, long: number) {
  if (skin) {
    const { side } = skin.dataset;
    if (side) { skin.dataset.side = side.endsWith("left") ? "right" : "left"; skin.getBoundingClientRect(); }   // asked where it is, it is there at once, and the movement that is being answered already counts
    return;
  }
  try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(long); } catch { /* no motor */ }
}

/** A speaker, with sound coming out of it or crossed out. */
export function Speaker({ on, size }: { on: boolean; size: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path d={on ? "M15.5 9.2a4 4 0 0 1 0 5.6M18 6.7a7.5 7.5 0 0 1 0 10.6" : "M16 9.5l5 5M21 9.5l-5 5"} /></svg>;
}

/** Turns the sounds off and on, for this visit. */
export function Mute() {
  const on = useSyncExternalStore(sounds.listen, sounds.on, () => true);
  return <button type="button" className={c.mute} data-tap="none" aria-label="Sounds" aria-pressed={on} title={on ? "Turn sounds off" : "Turn sounds on"}
    onClick={() => { if (on) feel("off"); sounds.set(!on); if (!on) feel("on"); }}>
    <Speaker on={on} size={20} />
    <Tick />
  </button>;
}
