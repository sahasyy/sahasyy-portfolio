/*
 * Everything on the page comes in the way the opening's words do, as it is scrolled to: out of a soft blur, up into place, in
 * one wave from the first letter to the last. A tab that is opened again comes in again, and so does what a row has to say.
 *
 * As in the opening, nothing is blurred while it moves. Each piece of the wave is drawn three times beforehand, very soft, a
 * little soft and sharp, and from then on those are only moved and faded. The opening has forty letters and leaves that to the
 * browser; a list has hundreds, and as many moving things as that bring it to a stop. So here they are painted, each block's on
 * a sheet of its own that lies over its words.
 *
 * The page itself is never taken apart for it: where every letter stands is measured, and the words themselves wait, unseen but
 * whole, for anything that reads the page. When the wave is over the sheet goes and the words are there, to the same pixel.
 *
 * `{...soft}` goes on a block of words, `{...whole}` on a picture, or a thing with parts of its own that move, and `{...told}`
 * on what only has to know. The rest is in soft.module.css.
 */
import { BLANK } from "./opening-blank";
import c from "./soft.module.css";

/** How long one piece takes, and how long after the one before it a letter sets off, in milliseconds: that much for a few letters, and all of them within WAVE. */
const RISE = 700, STEP = 26, WAVE = 620;
/** A block is cut into no more than about this many pieces: a title into its letters, a line into its words, a paragraph into a few words at a time. */
const PIECES = 36;
/** Of all that comes into view at once, what is a whole window further down starts this much later. */
const DOWN = 520;
/** How far into the window a thing has to be to start, in pixels, and how much of a picture has to be in view. */
const IN = 40, SHOWN = .18;

/** The opening's own figures (opening.module.css): when, how far down in ems, and how much there is of the sharp, the near and the far one. */
const PATH = [[0, .7, 0, 0, 0], [.05, .569, 0, 0, .164], [.1, .446, 0, 0, .359], [.16, .322, 0, .125, .473], [.23, .217, 0, .453, .325], [.31, .14, .037, .787, 0], [.4, .086, .463, .669, 0], [.52, .044, .827, .303, 0], [.66, .018, .959, .062, 0], [.82, .004, .994, 0, 0], [1, 0, 1, 0, 0]];
/** The three, with how far each is blurred in ems, and how finely it has to be drawn: what is soft has nothing fine in it. */
const STRENGTHS = [{ blur: 0, fine: 3 }, { blur: .1, fine: 1.5 }, { blur: .3, fine: 1 }];
/** The same path, looked up instead of worked out: a hundred steps from beginning to end. */
const TRACK = Array.from({ length: 101 }, (_, i) => {
  const at = i / 100, k = Math.max(1, PATH.findIndex(([when]) => when >= at)), [a, b] = [PATH[k - 1], PATH[k]], part = (at - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((value, n) => value + (b[n + 1] - value) * part);
});
const LIFT = PATH.map(([offset, up], i) => ({ offset, transform: `translateY(${(up * 26).toFixed(1)}px)`, filter: `blur(${(up * 11).toFixed(1)}px)`, opacity: [0, .06, .14, .25, .4, .56, .72, .87, .96, .99, 1][i] }));

type Piece = { text: string; from: Element; x: number; y: number; wide: number; high: number; first: number };

/** Where each piece of a block's words stands, line by line as the browser has set them. */
function cut(block: HTMLElement): Piece[] {
  const nodes: Text[] = [], walk = document.createTreeWalker(block, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) =>
    node instanceof Element ? (node.matches("label, svg, [role=tooltip], [data-wave-not]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT);
  while (walk.nextNode()) nodes.push(walk.currentNode as Text);
  const long = nodes.reduce((sum, { length }) => sum + length, 0), least = long / PIECES, base = block.getBoundingClientRect(), range = document.createRange(), pieces: Piece[] = [];
  let before = 0;
  for (const node of nodes) {
    const { data } = node, from = node.parentElement ?? block, lined = getComputedStyle(from).textDecorationLine !== "none", add = (start: number, end: number) => {
      range.setStart(node, start); range.setEnd(node, end);
      const boxes = [...range.getClientRects()].filter(({ width }) => width);
      if (!boxes.length) return;
      // A word that goes on over the end of a line is taken letter by letter.
      if (end - start > 1 && boxes.some(({ top }) => Math.abs(top - boxes[0].top) > 2)) { for (let i = start; i < end; i++) add(i, i + 1); return; }
      const { left, top, width, height } = boxes[0], last = pieces.at(-1), x = left - base.left, y = top - base.top;
      // Words are gathered until there are enough of them, as long as they are on one line. What is underlined stays in one, with its line.
      if (last && last.from === from && last.first + last.text.length === before + start - (/\s/.test(data[start - 1] ?? "") ? 1 : 0) && Math.abs(last.y - y) < 2 && (lined || (least > 1 && last.text.length < least))) { last.text += data.slice(last.first + last.text.length - before, end); last.wide = x + width - last.x; }
      else pieces.push({ text: data.slice(start, end), from, x, y, wide: width, high: height, first: before + start });
    };
    if (least > 1 || lined) for (const word of data.matchAll(/\S+/g)) add(word.index, word.index + word[0].length);
    else for (let i = 0; i < data.length; i++) if (data[i].trim()) add(i, i + 1);
    before += data.length;
  }
  return pieces;
}

/** What is on its way in, and how to have it there at once. */
const coming = new Map<HTMLElement, () => void>();
const done = (block: HTMLElement) => { block.dataset.come = "in"; };
const gone = (block: HTMLElement) => { coming.get(block)?.(); delete block.dataset.come; };

/** One drawing of a piece: where it is on the plate, and where it goes on its sheet, in the sheet's own pixels. */
type Print = { at: number; down: number; wide: number; high: number; x: number; y: number; w: number; h: number };
type Wave = { block: HTMLElement; sheet: HTMLCanvasElement; pen: CanvasRenderingContext2D; time: number; until: number; pieces: { from: number; em: number; prints: Print[] }[]; plate: { sheet: HTMLCanvasElement; used: number } };
const waves = new Set<Wave>();
let frame = 0, last = 0;

/** All the waves that are going, a frame at a time. If the page has been held up they go on from where they were. */
const paint = (now: number) => {
  const passed = Math.min(now - last, 34); last = now;
  for (const wave of [...waves]) {
    const { block, sheet, pen, pieces, plate } = wave;
    wave.time += passed;
    if (wave.time >= wave.until) { coming.get(block)?.(); continue; }
    pen.clearRect(0, 0, sheet.width, sheet.height);
    for (const { from, em, prints } of pieces) {
      const way = (wave.time - from) / RISE;
      if (way <= 0) continue;
      const now = TRACK[Math.min(100, Math.round(way * 100))];
      for (let i = 0; i < 3; i++) if (now[i + 1] > .004) { const { at, down, wide, high, x, y, w, h } = prints[i]; pen.globalAlpha = now[i + 1]; pen.drawImage(plate.sheet, at, down, wide, high, x, y + now[0] * em, w, h); }
    }
  }
  frame = waves.size ? requestAnimationFrame(paint) : 0;
};

/** How far below the top of its own box a font's line lies. Every browser rounds that in its own way, so it is tried out, once for each. */
const lines = new Map<string, number>();
function line(font: string, bench: HTMLElement) {
  const known = lines.get(font + devicePixelRatio);
  if (known !== undefined) return known;
  const trial = bench.appendChild(document.createElement("p")), foot = document.createElement("i"), range = document.createRange();
  trial.style.cssText = "position:absolute;left:0;top:0;margin:0"; trial.style.font = font; foot.style.cssText = "display:inline-block;width:0;height:0";
  trial.append("x", foot); range.selectNodeContents(trial.firstChild!);
  const found = foot.getBoundingClientRect().bottom - range.getClientRects()[0].top;
  trial.remove(); lines.set(font + devicePixelRatio, found);
  return found;
}

/** Sets off everything in `blocks`, the higher ones first. All of it is measured before any of it is changed. */
function come(blocks: HTMLElement[]) {
  const boxes = blocks.map((block) => block.getBoundingClientRect()), top = Math.min(...boxes.map((box) => box.top)), late = boxes.map((box) => Math.min(1, (box.top - top) / innerHeight) * DOWN);
  const sharp = Math.min(devicePixelRatio || 1, 3), words = blocks.map((block) => block.dataset.wave === "text" ? cut(block) : null), looks = new Map<Element, { font: string; size: number; color: string; space: string; down: number }>();
  for (const { from } of words.flatMap((pieces) => pieces ?? [])) if (!looks.has(from)) { const of = getComputedStyle(from); looks.set(from, { font: `${of.fontWeight} ${of.fontSize} ${of.fontFamily}`, size: parseFloat(of.fontSize), color: of.color, space: of.letterSpacing, down: 0 }); }
  // Drawn while it is part of the page, unseen, and so with letters as thick or thin as the page's own.
  const bench = document.createElement("div");
  bench.ariaHidden = "true"; bench.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden"; document.body.append(bench);
  for (const look of looks.values()) look.down = line(look.font, bench);

  // Every drawing gets its place on one plate, in rows; then they are all made, and nothing is written or blurred after that.
  const plate = { sheet: document.createElement("canvas"), used: 0 }, WIDE = 2048, jobs: (() => void)[] = [], ink = plate.sheet.getContext("2d");
  let at = 0, down = 0, row = 0;
  const place = (wide: number, high: number) => { if (at + wide > WIDE) { at = 0; down += row + 1; row = 0; } const spot = { at, down }; at += wide + 1; row = Math.max(row, high); return spot; };

  const plans = blocks.map((block, i) => {
    const pieces = words[i], box = boxes[i];
    if (!pieces?.length || !ink) return null;
    const long = pieces.reduce((most, { first, text }) => Math.max(most, first + text.length), 1), step = Math.min(STEP, WAVE / long), most = Math.max(...pieces.map(({ from }) => looks.get(from)!.size));
    // The sheet starts on a whole pixel of the screen, so that what is drawn on it lies as the words do.
    const room = Math.ceil(most * .5 * sharp), x0 = Math.floor((box.left + Math.min(...pieces.map(({ x }) => x))) * sharp) - room, y0 = Math.floor((box.top + Math.min(...pieces.map(({ y }) => y))) * sharp) - room;
    const x1 = Math.ceil((box.left + Math.max(...pieces.map(({ x, wide }) => x + wide))) * sharp) + room, y1 = Math.ceil((box.top + Math.max(...pieces.map(({ y, high }) => y + high)) + most * .7) * sharp) + room;
    const sheet = document.createElement("canvas"), pen = sheet.getContext("2d");
    if (!pen) return null;
    sheet.width = x1 - x0; sheet.height = y1 - y0; sheet.className = c.sheet; sheet.ariaHidden = "true";
    sheet.style.cssText = `left:${x0 / sharp - box.left}px;top:${y0 / sharp - box.top}px;width:${sheet.width / sharp}px;height:${sheet.height / sharp}px`;
    const wave: Wave = { block, sheet, pen, time: 0, until: late[i] + long * step + RISE, plate, pieces: pieces.map(({ text, from, x, y, wide, high, first }) => {
      const { font, size, color, space, down: line } = looks.get(from)!;
      const prints = STRENGTHS.map(({ blur, fine }): Print => {
        const scale = Math.min(sharp, fine), pad = blur ? Math.ceil(size * blur * 1.6 * scale) : 2;
        // In the sheet's pixels: a whole one to start from, and what is left over goes into the drawing.
        const left = Math.floor((box.left + x) * sharp) - x0, up = Math.floor((box.top + y) * sharp) - y0, over = (box.left + x) * sharp - x0 - left, below = (box.top + y) * sharp - y0 - up;
        const w = Math.ceil(wide * scale + over / sharp * scale) + 2 * pad, h = Math.ceil(high * scale + 1) + 2 * pad, spot = place(w, h);
        jobs.push(() => {
          ink.setTransform(scale, 0, 0, scale, 0, 0); ink.font = font; ink.fillStyle = color; if ("letterSpacing" in ink) ink.letterSpacing = space === "normal" ? "0px" : space;
          const px = (spot.at + pad) / scale + over / sharp, py = (spot.down + pad) / scale + below / sharp + line;
          if (!blur) { ink.shadowColor = "transparent"; ink.fillText(text, px, py); return; }
          // Only the shadow falls on the plate: the word that throws it is far off to the side.
          ink.shadowColor = color; ink.shadowBlur = size * blur * scale; ink.shadowOffsetX = 2 * WIDE; ink.fillText(text, px - 2 * WIDE / scale, py);
        });
        const back = sharp / scale;
        return { ...spot, wide: w, high: h, x: left - pad * back, y: up - pad * back, w: w * back, h: h * back };
      });
      return { from: late[i] + first * step, em: size * sharp, prints };
    }) };
    return { wave, step, long, pieces };
  });
  plate.sheet.width = WIDE; plate.sheet.height = Math.max(1, down + row);
  bench.append(plate.sheet);
  for (const job of jobs) job();
  bench.remove();

  blocks.forEach((block, i) => {
    const plan = plans[i];
    if (!plan) {
      done(block);
      if (block.dataset.wave !== "whole") return;
      const play = block.animate(LIFT, { duration: RISE * 1.3, delay: late[i], fill: "backwards" });
      coming.set(block, () => { coming.delete(block); play.cancel(); }); play.onfinish = () => coming.delete(block);
      return;
    }
    const { wave, step, long, pieces } = plan;
    // The line under a link comes in once its words are nearly there, and a sign among the words with them.
    for (const { from, first } of pieces) if (from !== block) { const { textDecorationLine: line, textDecorationColor: color } = getComputedStyle(from); if (line !== "none") from.animate({ textDecorationColor: ["transparent", color] }, { duration: RISE * .6, delay: late[i] + first * step + RISE * .4, fill: "backwards" }); }
    for (const sign of block.querySelectorAll("svg")) sign.animate({ opacity: [0, 1] }, { duration: RISE, delay: late[i] + long * step / 2, fill: "backwards" });
    plate.used++; waves.add(wave); block.dataset.come = "on"; block.append(wave.sheet);
    // Should the painting ever fail to get to its end, the words are there all the same.
    const sure = setTimeout(() => coming.get(block)?.(), wave.until + 1500);
    coming.set(block, () => {
      clearTimeout(sure); coming.delete(block); waves.delete(wave); wave.sheet.remove(); wave.sheet.width = 0; done(block);
      if (!--plate.used) plate.sheet.width = 0;                    // a phone keeps the room for a drawing long after it is wanted, unless told
    });
  });
  if (waves.size && !frame) { last = performance.now(); frame = requestAnimationFrame(paint); }
}

/** While the opening is over the page, and until the letters are the right ones, everything waits. */
const waiting = new Set<HTMLElement>();
const early = () => document.documentElement.hasAttribute("data-opening") || document.getElementById(BLANK) !== null || document.fonts.status === "loading";
let asked = 0;
const flush = () => {
  asked = 0;
  if (early()) { asked = requestAnimationFrame(flush); return; }
  const blocks = [...waiting].filter((block) => block.isConnected && !block.dataset.come); waiting.clear();
  // Shown already, by a page that was slow to start: then it stays.
  if (blocks.length) come(blocks);
};

const known = new Set<HTMLElement>();
/** Not only out of the window but off the page, with its tab or its row. */
const away = (block: HTMLElement) => block.checkVisibility ? !block.checkVisibility() : !block.getClientRects().length;
let eye: IntersectionObserver | undefined;
const look = () => eye ??= new IntersectionObserver((seen) => {
  let left = false;
  for (const { target, isIntersecting, intersectionRatio } of seen) {
    const block = target as HTMLElement;
    if (isIntersecting && (block.dataset.wave !== "whole" || intersectionRatio >= SHOWN)) { if (!block.dataset.come) waiting.add(block); }
    else { waiting.delete(block); left ||= Boolean(block.dataset.come) && away(block); }
  }
  // What has left the page comes in anew the next time: all of it, also what was out of the window by then.
  // Looked at first and changed after, or the browser would go over the whole page again for each.
  if (left) for (const block of [...known].filter((block) => block.dataset.come && away(block))) gone(block);
  if (waiting.size) asked ||= requestAnimationFrame(flush);
}, { rootMargin: `0px 0px -${IN}px`, threshold: [0, SHOWN] });

/** Narrower or wider, the words stand elsewhere: what is under way is there at once. A phone's bars coming and going change only the height. */
let wide = 0;
const turned = () => { if (innerWidth !== wide) { wide = innerWidth; for (const end of [...coming.values()]) end(); } };

const watch = (block: HTMLElement | null) => {
  if (!block) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { done(block); return; }
  if (!wide) { wide = innerWidth; addEventListener("resize", turned); }
  known.add(block); look().observe(block);
  return () => { look().unobserve(block); known.delete(block); waiting.delete(block); gone(block); };
};

export const soft = { "data-wave": "text", ref: watch };
export const whole = { "data-wave": "whole", ref: watch };
/** Only told that it has come, for its styles to make something of. */
export const told = { "data-wave": "told", ref: watch };
