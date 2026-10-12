"use client";

import { useEffect, useRef } from "react";
import s from "./blueprint.module.css";

const timing = { start: 560, stagger: 110, draw: 340, measure: 900, measureStagger: 320, letter: 70, reveal: 360, hold: 160, wipe: 1200 };
const typeProperties = ["font-family", "font-size", "font-weight", "font-style", "font-variant-numeric", "letter-spacing", "word-spacing", "line-height", "text-transform", "white-space", "display", "align-items", "gap", "flex-wrap"];

function cloneLettering(element: HTMLElement) {
  const clone = element.cloneNode(true) as HTMLElement;
  const originals = [element, ...element.querySelectorAll<HTMLElement>("*")];
  [clone, ...clone.querySelectorAll<HTMLElement>("*")].forEach((copy, index) => {
    const original = originals[index];
    if (original.closest('[role="tooltip"], [aria-hidden="true"]')) { copy.remove(); return; }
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

function textBounds(element: HTMLElement) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const boxes: DOMRect[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (!node.textContent?.trim() || node.parentElement?.closest('[role="tooltip"], [aria-hidden="true"]')) continue;
    range.selectNodeContents(node);
    boxes.push(...Array.from(range.getClientRects()).filter((box) => box.width > 0));
  }
  if (!boxes.length) return element.getBoundingClientRect();
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  return new DOMRect(left, top, Math.max(...boxes.map((box) => box.right)) - left, Math.max(...boxes.map((box) => box.bottom)) - top);
}

export default function BlueprintIntro() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = ref.current;
    const site = overlay?.parentElement;
    const blueprint = overlay?.querySelector<HTMLElement>(`.${s.paper}`);
    if (!overlay || !site || !blueprint) return;
    let cancelled = false;
    let frame = 0;
    let failSafe = 0;
    let fontTimeout = 0;
    let stopped = false;
    let started = false;
    const inertElements: { element: HTMLElement; wasInert: boolean }[] = [];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const previousOverflow = document.body.style.overflow;
    const previousScrollBehavior = document.documentElement.style.scrollBehavior;
    const reveal = () => { site.dataset.intro = "revealing"; };
    const preventScroll = (event: Event) => event.preventDefault();
    const finish = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame); clearTimeout(failSafe); clearTimeout(fontTimeout);
      overlay.hidden = true;
      site.dataset.intro = "ready";
      overlay.dataset.stage = "complete";
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.scrollBehavior = previousScrollBehavior;
      inertElements.forEach(({ element, wasInert }) => { element.inert = wasInert; });
      window.removeEventListener("wheel", preventScroll);
      window.removeEventListener("touchmove", preventScroll);
      if (!cancelled) window.dispatchEvent(new Event("portfolio:intro-ready"));
    };
    const keydown = (event: KeyboardEvent) => {
      if (stopped) return;
      if (event.key === "Escape" || event.key === "Tab") finish();
      else if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) event.preventDefault();
    };
    const pointer = (event: PointerEvent) => {
      const label = overlay.querySelector<HTMLElement>(`.${s.progress}`);
      if (!label || stopped || event.pointerType !== "mouse") return;
      label.hidden = false;
      label.style.transform = `translate(${Math.min(innerWidth - 58, event.clientX + 18)}px, ${Math.min(innerHeight - 25, event.clientY + 22)}px)`;
    };
    const skip = () => finish();
    const skipButton = overlay.querySelector("button");
    skipButton?.addEventListener("click", skip);
    window.addEventListener("keydown", keydown);
    window.addEventListener("pointermove", pointer, { passive: true });
    motion.addEventListener("change", skip);
    // Restored scroll positions and deep links should never be pulled back into the intro.
    if (motion.matches || (location.hash && location.hash !== "#identity") || scrollY > 30) finish();
    else {
      overlay.hidden = false;
      delete overlay.dataset.wiping;
      overlay.style.setProperty("--wipe", "0px");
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
      failSafe = window.setTimeout(finish, 12_000);
    }

    const start = () => {
      if (cancelled || stopped || started) return;
      started = true;
      clearTimeout(fontTimeout);
      site.dataset.intro = "measuring";
      const viewportHeight = innerHeight;
      overlay.style.height = `${viewportHeight}px`;
      blueprint.replaceChildren();
      const content = site.querySelector<HTMLElement>("[data-plot-column]");
      if (!content) { finish(); return; }
      const column = content.getBoundingClientRect();
      const header = site.querySelector("header")!.getBoundingClientRect();
      const fullRight = column.right;
      const make = (className: string, left: number, top: number, width?: number, height?: number) => {
        const item = document.createElement("span");
        item.className = className;
        Object.assign(item.style, { left: `${left}px`, top: `${top}px`, ...(width === undefined ? {} : { width: `${width}px` }), ...(height === undefined ? {} : { height: `${height}px` }) });
        blueprint.append(item);
        return item;
      };
      overlay.style.setProperty("--zero", `${column.left}px`);
      make(s.column, column.left, 0, column.width, viewportHeight);
      make(s.datum, 0, header.bottom, innerWidth, 1);
      const dimension = make(s.dimension, column.left, 14, column.width);
      dimension.append(Object.assign(document.createElement("b"), { textContent: `${Math.round(column.width)}` }));
      const parts = Array.from(site.querySelectorAll<HTMLElement>("[data-plot]")).map((element) => {
        const block = element.getBoundingClientRect();
        const kind = element.dataset.plot!;
        return { element, block, kind, box: kind === "media" ? block : textBounds(element) };
      }).filter(({ block }) => block.width > 0 && block.height > 0 && block.top < viewportHeight && block.bottom > 0)
        .sort((a, b) => a.box.top - b.box.top || a.box.left - b.box.left).slice(0, 40);
      const measured = parts.filter(({ kind }) => kind === "paragraph").length;
      const placed = timing.start + parts.length * timing.stagger + timing.draw;
      const lettered = placed + (measured ? (measured - 1) * timing.measureStagger + timing.measure : 0);
      const ready = lettered + parts.length * timing.letter + timing.reveal + timing.hold;
      overlay.style.setProperty("--placed", `${placed}ms`);
      overlay.style.setProperty("--lettered", `${lettered}ms`);
      const widths: { rule: HTMLElement; slack: HTMLElement; full: number; target: number; start: number; left: number }[] = [];
      let measureIndex = 0;
      parts.forEach(({ element, box, block, kind }, index) => {
        const paragraph = kind === "paragraph";
        const width = paragraph ? block.width : box.width;
        const left = paragraph ? block.left : box.left;
        const hatch = make(`${s.block} ${kind === "media" ? s.media : kind === "control" ? s.control : ""} ${paragraph ? s.measured : ""}`, left, box.top, width, box.height);
        hatch.style.setProperty("--i", `${index}`);
        hatch.style.setProperty("--m", `${measureIndex}`);
        hatch.style.setProperty("--full", `${Math.max(width, fullRight - left)}px`);
        hatch.style.setProperty("--width", `${width}px`);
        const label = make(`${s.label} ${box.height >= 34 ? s.inside : ""} ${kind === "media" ? s.mediaLabel : ""}`, left, box.top);
        label.textContent = kind === "paragraph" ? `copy ${String(measureIndex + 1).padStart(2, "0")}` : kind === "media" ? "picture" : kind;
        label.style.setProperty("--i", `${index}`);
        if (kind !== "media") {
          const ghost = make(s.words, block.left, block.top, block.width + 1);
          ghost.style.setProperty("--i", `${index}`);
          ghost.append(cloneLettering(element));
        }
        if (paragraph) {
          const rule = make(s.width, left, box.bottom + 4, width);
          const slack = make(s.slack, left + width, box.top + box.height / 2, Math.max(0, fullRight - left - width));
          [rule, slack].forEach((item) => {
            item.style.setProperty("--i", `${index}`);
            item.style.setProperty("--m", `${measureIndex}`);
            item.style.setProperty("--full", `${Math.max(width, fullRight - left)}px`);
            item.style.setProperty("--width", `${width}px`);
          });
          widths.push({ rule, slack, left, target: width, full: Math.max(width, fullRight - left), start: placed + measureIndex * timing.measureStagger });
          measureIndex++;
        }
        const next = parts.slice(index + 1).find((part) => part.box.top >= box.bottom && part.box.left < box.right && part.box.right > box.left);
        const gap = next ? Math.round(next.box.top - box.bottom) : 0;
        if (gap > 3 && gap < 160 && kind !== "media") {
          const annotation = make(s.gap, left - 13, box.bottom, 7, gap);
          annotation.dataset.value = String(gap);
          annotation.style.setProperty("--i", `${index + 1}`);
        }
      });
      site.dataset.intro = "drawing";
      const progress = overlay.querySelector<HTMLElement>(`.${s.progress}`)!;
      const startTime = performance.now();
      // The wipe hands over to the page as it passes the first sheet, whichever page this is.
      const revealAt = (content.closest("section") ?? content).getBoundingClientRect().top + 8;
      let didReveal = false;
      const tick = (now: number) => {
        if (stopped || cancelled) return;
        const elapsed = now - startTime;
        const stage = elapsed < placed ? "blocks" : elapsed < lettered ? "measure" : elapsed < ready ? "lettering" : "reveal";
        if (overlay.dataset.stage !== stage) overlay.dataset.stage = stage;
        if (elapsed < ready) {
          progress.textContent = `${Math.round(Math.min(.7, elapsed / ready * .7) * 100)}%`;
          widths.forEach(({ rule, slack, full, target, start, left }) => {
            // Same hold-then-measure profile as the drafting blocks, without per-frame layout reads.
            const t = Math.max(0, Math.min(1, ((elapsed - start) / timing.measure - .3) / .28));
            const width = full + (target - full) * (t * t * (3 - 2 * t));
            rule.dataset.value = String(Math.round(width));
            slack.style.left = `${left + width}px`;
            slack.style.width = `${Math.max(0, full - width)}px`;
            slack.dataset.value = String(Math.round(full - width));
            slack.style.visibility = full - width < 8 ? "hidden" : "visible";
          });
        } else {
          overlay.dataset.wiping = "true";
          const t = Math.min(1, (elapsed - ready) / timing.wipe);
          const position = t * t * (3 - 2 * t) * (viewportHeight + 4);
          overlay.style.setProperty("--wipe", `${position}px`);
          progress.textContent = `${Math.round(70 + 30 * t)}%`;
          if (!didReveal && position >= revealAt) { didReveal = true; reveal(); }
          if (t === 1) { finish(); return; }
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    if (!stopped) {
      document.fonts.ready.then(start).catch(finish);
      fontTimeout = window.setTimeout(() => { try { start(); } catch { finish(); } }, 1800);
    }
    window.addEventListener("resize", skip);
    return () => {
      cancelled = true;
      finish();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("resize", skip);
      motion.removeEventListener("change", skip);
      skipButton?.removeEventListener("click", skip);
    };
  }, []);

  return <div ref={ref} className={s.intro} data-blueprint="">
    <div className={s.paper} aria-hidden="true" inert />
    <span className={s.scanline} aria-hidden="true" />
    <span className={s.progress} hidden aria-hidden="true">0%</span>
    <button className={s.skip}>Skip introduction</button>
    <noscript><style>{`[data-blueprint] { display: none !important; } [data-intro] * { animation: none !important; }`}</style></noscript>
  </div>;
}
