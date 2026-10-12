"use client";

import { useEffect, useRef } from "react";
import s from "./blueprint.module.css";

const timing = { start: 560, stagger: 110, draw: 340, measure: 900, measureStagger: 320, letter: 70, reveal: 360, hold: 160, settle: 1200, wipe: 1200, linger: 1100, count: 360 };
// Dimensions between parts first, then sizes on top, so the sheet never turns into a wall of numbers.
const caps = { parts: 40, gaps: 9, notes: 14, all: 18 };
const typeProperties = ["font-family", "font-size", "font-weight", "font-style", "font-variant-numeric", "letter-spacing", "word-spacing", "line-height", "text-transform", "white-space", "display", "align-items", "gap", "flex-wrap"];
const TOOLTIP = '[role="tooltip"]';
// Tags are mono 8.5px: .6em per glyph plus tracking, and 4px padding each side.
const tagWidth = (text: string, tracking = .06) => text.length * 8.5 * (.6 + tracking) + 8;

type Kind = "control" | "icon" | "head" | "text" | "media";
type Box = { left: number; top: number; width: number; height: number };
type Part = { element: HTMLElement; kind: Kind; name: string; box: Box; row: number; index: number; paragraph: boolean };
type Measure = { rule: HTMLElement; slack: HTMLElement; left: number; full: number; target: number; start: number; settled: boolean };
type Counter = { element: HTMLElement; value: number; at: number; shown: number };
type Plan = { height: number; placed: number; lettered: number; ready: number; revealAt: number; measures: Measure[]; counters: Counter[]; images: HTMLImageElement[] };

const right = (box: Box) => box.left + box.width;
const bottom = (box: Box) => box.top + box.height;
const toBox = ({ left, top, width, height }: DOMRect): Box => ({ left, top, width, height });

function cloneLettering(element: HTMLElement) {
  const clone = element.cloneNode(true) as HTMLElement;
  const originals = [element, ...element.querySelectorAll<HTMLElement>("*")];
  [clone, ...clone.querySelectorAll<HTMLElement>("*")].forEach((copy, index) => {
    const original = originals[index];
    if (original.closest(TOOLTIP)) { copy.remove(); return; }
    const computed = getComputedStyle(original);
    copy.removeAttribute("id"); copy.removeAttribute("href"); copy.removeAttribute("tabindex");
    copy.removeAttribute("class"); copy.removeAttribute("style"); copy.removeAttribute("data-plot");
    typeProperties.forEach((property) => copy.style.setProperty(property, computed.getPropertyValue(property)));
    copy.style.margin = "0"; copy.style.padding = "0";
    if (copy.matches("svg, img")) {
      const box = original.getBoundingClientRect();
      copy.style.width = `${box.width}px`; copy.style.height = `${box.height}px`;
    }
  });
  return clone;
}

function textRects(element: HTMLElement) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const rects: DOMRect[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (!node.textContent?.trim() || node.parentElement?.closest(TOOLTIP)) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) rects.push(rect);
  }
  return rects;
}

function contentBox(element: HTMLElement): Box {
  const rect = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const px = (property: string) => parseFloat(style.getPropertyValue(property)) || 0;
  const left = rect.left + px("border-left-width") + px("padding-left");
  const top = rect.top + px("border-top-width") + px("padding-top");
  return { left, top, width: rect.right - px("border-right-width") - px("padding-right") - left, height: rect.bottom - px("border-bottom-width") - px("padding-bottom") - top };
}

/** Text boxes hug the ink, roughly x-height of the first line to the baseline of the last, not the leading around it. */
function inkBox(element: HTMLElement, rects: DOMRect[]): Box {
  const style = getComputedStyle(element);
  const size = parseFloat(style.fontSize);
  const leading = parseFloat(style.lineHeight);
  const lines: { top: number; bottom: number }[] = [];
  [...rects].sort((a, b) => a.top - b.top).forEach((rect) => {
    const middle = (rect.top + rect.bottom) / 2;
    const line = lines.find((item) => middle >= item.top && middle <= item.bottom);
    if (line) { line.top = Math.min(line.top, rect.top); line.bottom = Math.max(line.bottom, rect.bottom); }
    else lines.push({ top: rect.top, bottom: rect.bottom });
  });
  // Glyph runs sit centred in their line box, so each line box is rebuilt around its run.
  const edges = lines.map((line) => {
    const height = leading || line.bottom - line.top;
    const middle = (line.top + line.bottom) / 2;
    const half = Math.max(0, (height - size) / 2);
    return { top: middle - height / 2 + half + .12 * size, bottom: middle + height / 2 - half - .2 * size };
  });
  const top = Math.min(...edges.map((edge) => edge.top));
  const end = Math.max(...edges.map((edge) => edge.bottom));
  const left = Math.min(...rects.map((rect) => rect.left));
  const tall = Math.max(...rects.map((rect) => rect.bottom)) - Math.min(...rects.map((rect) => rect.top)) > 1.6 * size;
  const across = tall ? contentBox(element) : { left, width: Math.max(...rects.map((rect) => rect.right)) - left };
  return { left: across.left, top, width: across.width, height: Math.max(1, end - top) };
}

function classify(element: HTMLElement, rects: DOMRect[]): Kind {
  if (element.dataset.plot === "media" || element.matches("img, video, canvas")) return "media";
  if (element.dataset.plot === "nav" || (element.matches("a, button") && !element.closest("p"))) return rects.length ? "control" : "icon";
  return parseFloat(getComputedStyle(element).fontSize) >= 22 ? "head" : "text";
}

/** Groups parts whose vertical middles fall inside one another's band. */
function rows(parts: Part[]) {
  const groups: { top: number; bottom: number; parts: Part[] }[] = [];
  [...parts].sort((a, b) => a.box.top + a.box.height / 2 - (b.box.top + b.box.height / 2)).forEach((part) => {
    const middle = part.box.top + part.box.height / 2;
    const group = groups.find((item) => (middle >= item.top && middle <= item.bottom) || ((item.top + item.bottom) / 2 >= part.box.top && (item.top + item.bottom) / 2 <= bottom(part.box)));
    if (group) { group.parts.push(part); group.top = Math.min(group.top, part.box.top); group.bottom = Math.max(group.bottom, bottom(part.box)); }
    else groups.push({ top: part.box.top, bottom: bottom(part.box), parts: [part] });
  });
  return groups.map((group) => group.parts).filter((group) => group.length > 1);
}

export default function BlueprintIntro() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = ref.current;
    const site = overlay?.parentElement;
    const find = (className: string) => overlay?.querySelector<HTMLElement>(`.${className}`);
    const paper = find(s.paper), plate = find(s.plate), scanline = find(s.scanline), progress = find(s.progress), skipButton = find(s.skip);
    if (!overlay || !site || !paper || !plate || !scanline || !progress || !skipButton) return;
    let cancelled = false;
    let released = false;
    let started = false;
    let frame = 0;
    let failSafe = 0;
    let fontTimeout = 0;
    let resizeTimer = 0;
    let lingerTimer = 0;
    let startTime = 0;
    let wipeFrom: number | null = null;
    let didReveal = false;
    let plan: Plan | null = null;
    const inertElements: { element: HTMLElement; wasInert: boolean }[] = [];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const previousOverflow = document.body.style.overflow;
    const previousScrollBehavior = document.documentElement.style.scrollBehavior;
    const preventScroll = (event: Event) => event.preventDefault();
    const scrollKeys = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];
    // The pill trails whatever pointer moved last, mouse, pen or finger, unclamped like a cursor tag.
    const pointer = (event: PointerEvent) => {
      if (released) return;
      progress.hidden = false;
      progress.style.translate = `${event.clientX + 18}px ${event.clientY + 22}px`;
    };

    const release = (instant: boolean) => {
      if (released) return;
      released = true;
      cancelAnimationFrame(frame); clearTimeout(failSafe); clearTimeout(fontTimeout); clearTimeout(resizeTimer);
      overlay.dataset.stage = "done";
      if (document.activeElement === skipButton) skipButton.blur();
      skipButton.hidden = true;
      // A finished wipe lets the scanline and the pill fade out over the live page; a skip just goes.
      if (instant) overlay.hidden = true;
      else {
        progress.classList.add(s.gone);
        lingerTimer = window.setTimeout(() => { overlay.hidden = true; }, timing.linger);
      }
      site.dataset.intro = "ready";
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.scrollBehavior = previousScrollBehavior;
      inertElements.forEach(({ element, wasInert }) => { element.inert = wasInert; });
      window.removeEventListener("wheel", preventScroll);
      window.removeEventListener("touchmove", preventScroll);
      window.removeEventListener("pointermove", pointer);
      if (!cancelled) window.dispatchEvent(new Event("portfolio:intro-ready"));
    };
    const finish = () => release(true);
    const keydown = (event: KeyboardEvent) => {
      if (released) return;
      if (event.key === "Escape") finish();
      // Space still has to press the skip button when it has focus.
      else if (scrollKeys.includes(event.key) && !(event.target instanceof HTMLButtonElement)) event.preventDefault();
    };
    const armFailSafe = (after: number) => { clearTimeout(failSafe); failSafe = window.setTimeout(finish, after); };

    const build = (): Plan | null => {
      const height = innerHeight;
      const width = overlay.clientWidth || innerWidth;
      const sheetElement = site.querySelector<HTMLElement>("[data-sheet]");
      const content = site.querySelector<HTMLElement>("[data-plot-column]");
      if (!sheetElement && !content) return null;
      const previous = site.dataset.intro;
      site.dataset.intro = "measuring";
      overlay.style.height = `${height}px`;
      // Rebuilt sheets pick up where the clock is, so a resize re-measures without replaying.
      overlay.style.setProperty("--clock", `${-Math.round(started ? performance.now() - startTime : 0)}ms`);
      plate.replaceChildren();
      const sheet = (sheetElement ?? content)!.getBoundingClientRect();
      const header = site.querySelector("header")?.getBoundingClientRect();
      const inView = (rect: DOMRect) => rect.width > 0 && rect.height > 0 && rect.top < height && rect.bottom > 0 && rect.right > 0 && rect.left < width;
      const make = (className: string, left: number, top: number, boxWidth?: number, boxHeight?: number) => {
        const item = document.createElement("span");
        item.className = className;
        item.style.left = `${left}px`; item.style.top = `${top}px`;
        if (boxWidth !== undefined) item.style.width = `${boxWidth}px`;
        if (boxHeight !== undefined) item.style.height = `${boxHeight}px`;
        plate.append(item);
        return item;
      };
      const stagger = (item: HTMLElement, index: number) => { item.style.setProperty("--i", `${index}`); return item; };

      overlay.style.setProperty("--zero", `${sheet.left}px`);
      make(s.column, Math.round(sheet.left), 0, Math.round(sheet.width), height);
      if (header) make(s.datum, 0, Math.round(header.bottom), width, 1);
      const dimension = make(s.dimension, sheet.left, 14, sheet.width);
      dimension.append(Object.assign(document.createElement("b"), { textContent: `${Math.round(sheet.width)}` }));
      if (sheet.left >= 220) {
        const margin = make(`${s.hand} ${s.handLeft}`, 0, 30);
        margin.style.left = "auto";
        margin.style.right = `${width - sheet.left + 18}px`;
        margin.style.maxWidth = `${sheet.left - 40}px`;
        margin.textContent = "sketching it out first";
        const aside = make(`${s.hand} ${s.handRight}`, sheet.right + 18, 30);
        aside.style.maxWidth = `${width - sheet.right - 40}px`;
        aside.textContent = "blue lines now · ink after";
      }

      // Standalone pictures count too, as long as nothing already plotted contains them.
      const loose = Array.from(site.querySelectorAll<HTMLElement>("img, video, canvas")).filter((element) => {
        if (element.closest(`[data-plot], [data-blueprint], [aria-hidden="true"], ${TOOLTIP}, dialog`)) return false;
        const rect = element.getBoundingClientRect();
        return rect.width >= 40 && rect.height >= 24;
      });
      const found = [...site.querySelectorAll<HTMLElement>("[data-plot]"), ...loose].flatMap((element): Part[] => {
        const rect = element.getBoundingClientRect();
        if (!inView(rect) || element.closest("[data-blueprint]")) return [];
        const rects = textRects(element);
        const kind = classify(element, rects);
        const textual = kind === "head" || kind === "text";
        if (textual && !rects.length) return [];
        const box = textual ? inkBox(element, rects) : toBox(rect);
        const name = kind === "icon" ? "icon" : kind === "media" ? "picture" : element.dataset.plot ?? "copy";
        return [{ element, kind, name, box, row: box.top, index: 0, paragraph: textual && element.dataset.plot === "paragraph" }];
      });
      // Short things on one line share a common band; pictures in that line sit centred on it.
      rows(found.filter((part) => part.box.height < 40)).forEach((row) => {
        const flat = row.filter((part) => part.kind !== "media" && part.kind !== "icon");
        if (!flat.length) return;
        const top = Math.min(...flat.map((part) => part.box.top));
        const end = Math.max(...flat.map((part) => bottom(part.box)));
        row.forEach((part) => {
          part.row = top;
          if (part.kind === "media" || part.kind === "icon") part.box.top = (top + end) / 2 - part.box.height / 2;
          else { part.box.top = top; part.box.height = end - top; }
        });
      });
      const parts = found.sort((a, b) => a.row - b.row || a.box.left - b.box.left).slice(0, caps.parts);
      parts.forEach((part, index) => { part.index = index; });
      const totals = new Map<string, number>();
      parts.forEach(({ name }) => totals.set(name, (totals.get(name) ?? 0) + 1));

      const measured = parts.filter((part) => part.paragraph).length;
      const placed = timing.start + parts.length * timing.stagger + timing.draw;
      const lettered = placed + (measured ? (measured - 1) * timing.measureStagger + timing.measure : 0);
      const ready = lettered + parts.length * timing.letter + timing.reveal + timing.hold;
      const drawn = (index: number) => timing.start + index * timing.stagger + timing.draw;
      overlay.style.setProperty("--placed", `${placed}ms`);
      overlay.style.setProperty("--lettered", `${lettered}ms`);

      const measures: Measure[] = [];
      const counters: Counter[] = [];
      // Every tag on the sheet registers here, so none of them ever overprints another.
      const taken: Box[] = [];
      const hit = (spot: Box) => taken.find((other) => spot.top < bottom(other) && bottom(spot) > other.top && spot.left < right(other) + 3 && right(spot) > other.left - 3);
      const counts = new Map<string, number>();
      let measureIndex = 0;
      parts.forEach((part) => {
        const { element, kind, box, index, paragraph } = part;
        const pictured = kind === "media" || kind === "icon";
        const full = Math.max(box.width, sheet.right - box.left);
        const block = stagger(make(`${s.block} ${s[kind === "icon" ? "media" : kind]} ${paragraph ? s.measured : ""}`, box.left, box.top, box.width, box.height), index);
        if (paragraph) {
          block.style.setProperty("--m", `${measureIndex}`);
          block.style.setProperty("--full", `${full}px`);
          block.style.setProperty("--width", `${box.width}px`);
        }

        const count = (counts.get(part.name) ?? 0) + 1;
        counts.set(part.name, count);
        const text = (totals.get(part.name) ?? 0) > 1 && kind !== "icon" ? `${part.name} ${String(count).padStart(2, "0")}` : part.name;
        const inside = kind !== "control" && box.height >= 34;
        const spot = { left: box.left + (kind === "control" ? 6 : inside ? 3 : 0), top: box.top + (inside ? 3 : -15), width: tagWidth(text, .08), height: 13 };
        // A label that would land on an earlier one steps right of it instead.
        for (let pass = 0, other = hit(spot); other && pass < 4; pass++, other = hit(spot)) spot.left = right(other) + 4;
        taken.push(spot);
        const label = stagger(make(`${s.label} ${kind === "control" ? s.controlLabel : inside ? s.inside : ""} ${pictured ? s.mediaLabel : ""}`, spot.left - (kind === "control" ? 6 : inside ? 3 : 0), box.top), index);
        label.textContent = text;

        if (!pictured) {
          const lettering = contentBox(element);
          stagger(make(s.words, lettering.left, lettering.top, lettering.width + 1), index).append(cloneLettering(element));
        }
        if (paragraph) {
          const rule = make(s.width, box.left, Math.round(bottom(box) + 4), box.width);
          const slack = make(s.slack, box.left + full, Math.round(box.top + box.height / 2 - 3.5), 0);
          [rule, slack].forEach((item) => {
            stagger(item, index);
            item.style.setProperty("--m", `${measureIndex}`);
            item.style.setProperty("--full", `${full}px`);
            item.style.setProperty("--width", `${box.width}px`);
          });
          rule.dataset.value = String(Math.round(full));
          slack.style.visibility = "hidden";
          measures.push({ rule, slack, left: box.left, target: box.width, full, start: placed + measureIndex * timing.measureStagger, settled: false });
          measureIndex++;
        }
      });

      const count = (item: HTMLElement, value: number, at: number) => {
        item.dataset.value = "0";
        item.style.setProperty("--at", `${at}ms`);
        counters.push({ element: item, value, at, shown: 0 });
      };
      const overlapsX = (a: Box, b: Box) => a.left < right(b) && right(a) > b.left;
      const gaps = parts.flatMap((upper) => {
        const lower = parts.filter((part) => part !== upper && part.box.top >= bottom(upper.box) && overlapsX(part.box, upper.box)).sort((a, b) => a.box.top - b.box.top)[0];
        const value = lower ? Math.round(lower.box.top - bottom(upper.box)) : 0;
        return lower && value >= 2 && value <= 160 ? [{ upper, lower, value }] : [];
      }).sort((a, b) => a.lower.index - b.lower.index).slice(0, caps.gaps);
      gaps.forEach(({ upper, lower, value }) => {
        const x = Math.round(Math.max(upper.box.left, lower.box.left) - 14), top = Math.round(bottom(upper.box));
        const width = tagWidth(String(value));
        // The value hangs left of the line, unless the sheet sits so close to the edge it would fall off.
        const flip = x - 6 - width < 2;
        const tag = { left: flip ? x + 7 : x - 6 - width, top: top + value / 2 - 6.5, width, height: 13 };
        if (hit(tag)) return;
        taken.push(tag);
        count(stagger(make(`${s.gap} ${flip ? s.flip : ""}`, x, top, 7, value), lower.index), value, drawn(lower.index));
      });
      let notes = counters.length;
      rows(parts).flatMap((row) => row.sort((a, b) => a.box.left - b.box.left).flatMap((part, index, line) => {
        const next = line[index + 1];
        const value = next ? Math.round(next.box.left - right(part.box)) : 0;
        return next && value >= 6 && value <= 240 ? [{ from: part, to: next, value }] : [];
      })).sort((a, b) => Math.max(a.from.index, a.to.index) - Math.max(b.from.index, b.to.index)).forEach(({ from, to, value }) => {
        if (notes >= caps.notes) return;
        const left = Math.round(right(from.box)), top = Math.round((Math.max(from.box.top, to.box.top) + Math.min(bottom(from.box), bottom(to.box))) / 2 - 3.5);
        const tag = { left: left + value / 2 - tagWidth(String(value)) / 2, top: top - 15, width: tagWidth(String(value)), height: 13 };
        if (hit(tag)) return;
        taken.push(tag);
        notes++;
        const last = Math.max(from.index, to.index);
        count(stagger(make(s.run, left, top, value, 7), last), value, drawn(last));
      });
      parts.filter(({ kind, box }) => (kind === "head" || kind === "media") && bottom(box) + 19 < height).forEach(({ kind, box, index }) => {
        const text = `${Math.round(box.width)} × ${Math.round(box.height)}`;
        const tag = { left: box.left + box.width / 2 - tagWidth(text) / 2, top: Math.round(bottom(box) + 6), width: tagWidth(text), height: 13 };
        if (notes >= caps.all || hit(tag)) return;
        taken.push(tag);
        notes++;
        const size = stagger(make(`${s.size} ${kind === "media" ? s.keep : ""}`, box.left + box.width / 2, tag.top), index);
        size.textContent = text;
        size.style.setProperty("--at", `${drawn(index)}ms`);
      });

      const identity = content?.closest("section") ?? content ?? sheetElement!;
      const revealAt = identity.getBoundingClientRect().top + 8;
      const images = Array.from(site.querySelectorAll("img")).filter((image) => inView(image.getBoundingClientRect()));
      site.dataset.intro = previous === "revealing" ? "revealing" : "drawing";
      return { height, placed, lettered, ready, revealAt, measures, counters, images };
    };

    const tick = (now: number) => {
      if (released || cancelled || !plan) return;
      const elapsed = now - startTime;
      const { placed, lettered, ready, height } = plan;
      if (wipeFrom === null && elapsed >= ready) {
        // Hold on blue until the pictures under it have arrived, but never for long.
        const loaded = document.readyState === "complete" && plan.images.every((image) => image.complete);
        if (loaded || elapsed - ready >= timing.settle) { wipeFrom = elapsed; overlay.dataset.wiping = ""; }
      }
      const stage = wipeFrom !== null ? "wipe" : elapsed < placed ? "blocks" : elapsed < lettered ? "measure" : elapsed < ready ? "lettering" : "waiting";
      if (overlay.dataset.stage !== stage) overlay.dataset.stage = stage;

      plan.measures.forEach((measure) => {
        if (measure.settled || elapsed < measure.start) return;
        // Same hold-then-measure profile as the drafting blocks, without per-frame layout reads.
        const t = Math.max(0, Math.min(1, ((elapsed - measure.start) / timing.measure - .3) / .28));
        const value = measure.full + (measure.target - measure.full) * (t * t * (3 - 2 * t));
        const slack = measure.full - value;
        measure.rule.dataset.value = String(Math.round(value));
        measure.slack.style.left = `${measure.left + value}px`;
        measure.slack.style.width = `${slack}px`;
        measure.slack.dataset.value = String(Math.round(slack));
        measure.slack.style.visibility = elapsed >= measure.start + 240 && slack >= 8 ? "visible" : "hidden";
        measure.settled = t === 1;
      });
      plan.counters.forEach((counter) => {
        if (counter.shown === counter.value || elapsed < counter.at) return;
        const t = Math.min(1, (elapsed - counter.at) / timing.count);
        const shown = Math.round(counter.value * (1 - (1 - t) * (1 - t)));
        if (shown !== counter.shown) { counter.shown = shown; counter.element.dataset.value = String(shown); }
      });

      let percent: number;
      if (wipeFrom !== null) {
        const t = Math.min(1, (elapsed - wipeFrom) / timing.wipe);
        const eased = t * t * (3 - 2 * t);
        const position = eased * (height + 4);
        percent = 70 + 30 * eased;
        // The paper slides down inside its own clip while its drawing slides back up: a wipe made of two transforms.
        paper.style.transform = `translate3d(0, ${position}px, 0)`;
        plate.style.transform = `translate3d(0, ${-position}px, 0)`;
        scanline.style.transform = `translate3d(0, ${Math.min(position, height - 2) - 1}px, 0)`;
        if (!didReveal && position >= plan.revealAt) { didReveal = true; site.dataset.intro = "revealing"; }
        if (t === 1) { progress.textContent = "100%"; release(false); return; }
      } else percent = elapsed < ready ? 60 * elapsed / ready : 60 + 10 * Math.min(1, (elapsed - ready) / timing.settle);
      const text = `${Math.floor(percent)}%`;
      if (progress.textContent !== text) progress.textContent = text;
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (cancelled || released || started) return;
      clearTimeout(fontTimeout);
      // A tab opened in the background (or prerendered) waits until someone is looking before it draws.
      if (document.hidden) { clearTimeout(failSafe); document.addEventListener("visibilitychange", start, { once: true }); return; }
      plan = build();
      if (!plan) { finish(); return; }
      started = true;
      startTime = performance.now();
      armFailSafe(plan.ready + timing.settle + timing.wipe + 4000);
      frame = requestAnimationFrame(tick);
    };
    const resize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (!started || released) return;
        try {
          plan = build();
          if (!plan) { finish(); return; }
          armFailSafe(plan.ready + timing.settle + timing.wipe + 4000 - (performance.now() - startTime));
        } catch { finish(); }
      }, 60);
    };

    skipButton.addEventListener("click", finish);
    window.addEventListener("keydown", keydown);
    window.addEventListener("pointermove", pointer, { passive: true });
    window.addEventListener("resize", resize);
    motion.addEventListener("change", finish);
    // Restored scroll positions and deep links should never be pulled back into the intro.
    if (motion.matches || (location.hash && location.hash !== "#identity") || scrollY > 30) finish();
    else {
      // StrictMode mounts twice, so every bit of state a previous run left behind is reset here.
      overlay.hidden = false;
      overlay.dataset.stage = "pending";
      delete overlay.dataset.wiping;
      skipButton.hidden = false;
      progress.hidden = true;
      progress.classList.remove(s.gone);
      progress.textContent = "0%";
      [paper, plate, scanline].forEach((element) => { element.style.transform = ""; });
      site.dataset.intro = "pending";
      Array.from(site.children).forEach((child) => {
        if (child instanceof HTMLElement && child !== overlay) {
          inertElements.push({ element: child, wasInert: child.inert });
          child.inert = true;
        }
      });
      document.body.style.overflow = "hidden";
      document.documentElement.style.scrollBehavior = "auto";
      window.addEventListener("wheel", preventScroll, { passive: false });
      window.addEventListener("touchmove", preventScroll, { passive: false });
      armFailSafe(12_000);
      document.fonts.ready.then(start).catch(finish);
      fontTimeout = window.setTimeout(() => { try { start(); } catch { finish(); } }, 1800);
    }
    return () => {
      cancelled = true;
      finish();
      clearTimeout(lingerTimer);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", finish);
      document.removeEventListener("visibilitychange", start);
      skipButton.removeEventListener("click", finish);
    };
  }, []);

  return <div ref={ref} className={s.intro} data-blueprint="">
    <div className={s.paper} aria-hidden="true" inert><div className={s.plate} /></div>
    <span className={s.scanline} aria-hidden="true" />
    <span className={s.progress} hidden aria-hidden="true">0%</span>
    <button type="button" className={s.skip}>Skip introduction</button>
    <noscript><style>{`[data-blueprint] { display: none !important; } [data-intro] * { animation: none !important; }`}</style></noscript>
  </div>;
}
