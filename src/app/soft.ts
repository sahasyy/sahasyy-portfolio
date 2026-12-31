/*
 * What is on the page comes in a whole piece at a time as it is scrolled to: a paragraph, one project, the map with what is
 * under it. Each comes up a little out of a soft blur, and those that come into view together follow one another down the page.
 * A tab that is opened again comes in again, and so does what a row has to say.
 *
 * `{...soft}` goes on such a piece, and `{...after}` on one that waits for the piece before it to have come. `playing(...)` is
 * for something with a way of its own of coming in (Portrait.tsx). The rest is in soft.module.css.
 */
import { BLANK } from "./opening-blank";

/** How long a piece takes, how much later the next one down sets off, and how much later one that waits its turn does, in milliseconds. */
const RISE = 900, NEXT = 110, TURN = 800;
/** How far into the window a piece has to be to start: this much of it, or of the window if it is taller than that; and never by its first few pixels. */
const SHARE = .3, IN = 12;
const FADE: Keyframe[] = [{ opacity: 0, transform: "translateY(14px)", filter: "blur(5px)" }, { opacity: 1, transform: "translateY(0)", filter: "blur(0)" }];

/** While the opening covers the page (Opening.tsx), or before it has been decided on (opening-blank.ts). */
export const VEIL = "data-veil";
let opened = false;                                                // whether the opening has only just gone
const early = () => {
  const veiled = document.documentElement.hasAttribute(VEIL) || document.getElementById(BLANK) !== null;
  opened ||= veiled;
  return veiled || document.fonts.status === "loading";
};

/** Has a thing come in, from now on, in its own way. `opened` is true right after the opening. It says when it is done, and gives back how to have it done at once. */
type Play = (block: HTMLElement, opened: boolean, over: () => void) => () => void;
const plays = new WeakMap<HTMLElement, Play>();

/** What is on its way in, and how to have it there at once. */
const coming = new Map<HTMLElement, () => void>();
const gone = (block: HTMLElement) => { coming.get(block)?.(); delete block.dataset.come; };

function come(blocks: HTMLElement[]) {
  const tops = new Map(blocks.map((block) => [block, block.getBoundingClientRect().top]));
  let late = 0, started = 0;
  for (const block of blocks.sort((a, b) => tops.get(a)! - tops.get(b)!)) {
    block.dataset.come = "";
    if (blocks.some((other) => other !== block && other.contains(block))) continue;                // it comes with what it is in
    const over = () => coming.delete(block), play = plays.get(block);
    if (play) { coming.set(block, play(block, opened, over)); continue; }
    if (started++) late += block.dataset.wave === "after" ? TURN : NEXT;
    const fade = block.animate(FADE, { duration: RISE, delay: late, easing: "cubic-bezier(.22, .7, .3, 1)", fill: "backwards" });
    coming.set(block, () => { over(); fade.cancel(); }); fade.onfinish = over;
  }
  opened = false;
}

const waiting = new Set<HTMLElement>(), known = new Set<HTMLElement>();
let asked = 0;
const flush = () => {
  asked = 0;
  if (early()) { asked = requestAnimationFrame(flush); return; }
  const blocks = [...waiting].filter((block) => block.isConnected && block.dataset.come === undefined); waiting.clear();
  if (blocks.length) come(blocks);
};

/** Not only out of the window but off the page, with its tab or its row. */
const away = (block: HTMLElement) => block.checkVisibility ? !block.checkVisibility() : !block.getClientRects().length;
let eye: IntersectionObserver | undefined;
const look = () => eye ??= new IntersectionObserver((seen) => {
  let left = false;
  for (const { target, isIntersecting, intersectionRect, boundingClientRect } of seen) {
    const block = target as HTMLElement, here = block.dataset.come !== undefined;
    if (isIntersecting && intersectionRect.height >= SHARE * Math.min(boundingClientRect.height, innerHeight) - 1) { if (!here) waiting.add(block); }
    else { waiting.delete(block); left ||= here && away(block); }
  }
  // What has left the page comes in anew the next time: all of it, also what was out of the window by then.
  // Looked at first and changed after, or the browser would go over the whole page again for each.
  if (left) for (const block of [...known].filter((block) => block.dataset.come !== undefined && away(block))) gone(block);
  if (waiting.size) asked ||= requestAnimationFrame(flush);
}, { rootMargin: `0px 0px -${IN}px`, threshold: [0, .1, .2, SHARE, .5] });

const watch = (block: HTMLElement | null) => {
  if (!block) return;
  document.documentElement.dataset.fades = "";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { block.dataset.come = ""; return; }
  known.add(block); look().observe(block);
  return () => { look().unobserve(block); known.delete(block); waiting.delete(block); gone(block); };
};

export const soft = { "data-wave": "", ref: watch };
export const after = { "data-wave": "after", ref: watch };
export const playing = (play: Play) => ({ "data-wave": "", ref: (block: HTMLElement | null) => { if (block) plays.set(block, play); return watch(block); } });
