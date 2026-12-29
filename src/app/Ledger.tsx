import { useEffect, type RefObject } from "react";
import { feel } from "./answer";
import { Tick } from "./Feel";
import { experiences, projects } from "./portfolio-data";
import l from "./ledger.module.css";
import { soft } from "./soft";

export type Entry = {
  id: string; title: string; line: string; meta: string;
  /** Came first: the few worth picking out of a long list. */
  won?: boolean;
  paragraphs: string[]; tools?: string[]; links: { label: string; href: string }[];
};

/** Where I have worked and what I have run, newest first. */
export const EXPERIENCE: Entry[] = experiences.map((item) => ({
  id: item.id, title: item.title, line: item.role, meta: item.dates.replace(" - ", " to "),
  paragraphs: item.paragraphs, links: item.links,
}));

/** What I have built. */
export const PROJECTS: Entry[] = projects.map((item) => ({
  id: item.id, title: item.title, line: item.description, meta: item.award.replace(" / ", ", "), won: item.award.startsWith("1st"),
  paragraphs: item.paragraphs, tools: item.tech.split(" / "), links: item.links,
}));

/** How long it takes a row to open or shut, and how: off at once, and a long way of coming to rest. */
const GO = 520, EASE = "cubic-bezier(.3, .78, .16, 1)";
/** For how long the page is kept at a row that a link has led to, while the type and the rest of the page arrive. */
const HOLD = 500;
let going: AbortController | undefined;
let playing: Animation[] = [];

/** Where a row's top should be: no further from `start` than it has to be for the whole of it to be seen, and under the header if it is taller than the window. How much room is kept is the row's scroll-margin. */
const placed = (row: HTMLElement, start: (from: number, to: number, high: number) => number) => {
  const room = getComputedStyle(row), from = parseFloat(room.scrollMarginTop), to = innerHeight - parseFloat(room.scrollMarginBottom), high = row.offsetHeight;
  return Math.max(from, Math.min(start(from, to, high), to - high));
};
const top = (thing: HTMLElement) => thing.getBoundingClientRect().top;
const drawer = (row: HTMLElement) => row.children[1] as HTMLElement;

/**
 * Opens or shuts rows, which is what `change` does, and has all of `row` in view when it is done.
 *
 * Text opening, the row above it shutting and the page scrolling to make room are three things that pull at the same lines.
 * Done one beside the other they are seen to: the list jumps down and is brought back up. So all of it is done at once,
 * unseen, and then every piece goes from where it was to where it now is, on one curve. These are plain moves, played by the
 * graphics chip, so nothing the page is busy with is seen in them. And the page is already where it is going, so it can be
 * scrolled all the while.
 */
export function move(row: HTMLDetailsElement, change: () => void) {
  going?.abort();
  const rows = [...row.parentElement!.children] as HTMLElement[], foot = document.querySelector<HTMLElement>("footer"), things = foot ? [...rows, foot] : rows;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // How much of what each has to say can be seen, which is some of it where a row is still on its way.
  const said = (thing: HTMLElement) => thing instanceof HTMLDetailsElement && (thing.open || thing.dataset.shutting !== undefined) ? Math.max(0, drawer(thing).getBoundingClientRect().bottom - thing.children[0].getBoundingClientRect().bottom) : 0;
  const were = things.map((thing) => ({ top: top(thing), said: said(thing), open: thing instanceof HTMLDetailsElement && thing.open })), start = top(row);
  for (const play of playing) play.cancel();
  playing = [];
  for (const thing of things) delete thing.dataset.shutting;

  change();
  if (!calm) rows.forEach((thing, i) => { if (thing instanceof HTMLDetailsElement && !thing.open && were[i].said > 0) thing.dataset.shutting = ""; });
  scrollBy({ top: top(row) - placed(row, () => start), behavior: "instant" });
  if (calm) return;

  const are = things.map((thing) => ({ top: top(thing), high: thing.offsetHeight }));
  // It has the translate to itself: a row that is still coming in (soft.ts) goes on doing so with its transform.
  const go = (thing: HTMLElement, from: number, to = 0) => {
    const play = thing.animate([{ translate: `0 ${from}px` }, { translate: `0 ${to}px` }], { duration: GO, easing: EASE, fill: "both" });
    playing.push(play); return play;
  };
  things.forEach((thing, i) => {
    const was = were[i], is = are[i], off = was.top - is.top, high = Math.max(is.high, was.said + 200);
    if (Math.min(was.top, is.top) > innerHeight || Math.max(was.top, is.top) + high < 0) { delete thing.dataset.shutting; return; }     // never seen
    const moves = Math.abs(off) >= .5 ? [go(thing, off)] : [];
    if (thing instanceof HTMLDetailsElement && (thing.open || thing.dataset.shutting !== undefined)) {
      // It is drawn out from under its title: the drawer comes down, and what is in it is held where it is.
      const box = drawer(thing), full = box.offsetHeight, end = thing.open ? 0 : -full;
      if (Math.abs(was.said - full - end) >= .5) moves.push(go(box, was.said - full, end), go(box.children[0] as HTMLElement, full - was.said, -end));
    }
    const last = moves.at(-1);
    if (last) last.onfinish = () => { delete thing.dataset.shutting; for (const play of moves) play.cancel(); };
  });
}

/** Opens the row that a link leads to, and is there at once, with the row in the middle of the window. It stays there while the page is still being put together, unless somebody scrolls. */
export function arrive(row: HTMLDetailsElement) {
  going?.abort();
  const stop = going = new AbortController(), { signal } = stop, begun = performance.now();
  for (const scroll of ["wheel", "touchmove"]) addEventListener(scroll, () => stop.abort(), { passive: true, signal });
  row.open = true;
  const step = () => {
    // Another tab may have been opened meanwhile, and the row be gone with this one.
    if (signal.aborted || !row.getClientRects().length) { stop.abort(); return; }
    const off = top(row) - placed(row, (from, to, high) => (from + to - high) / 2);
    if (Math.abs(off) >= .5) scrollBy({ top: off, behavior: "instant" });
    if (performance.now() - begun < HOLD) requestAnimationFrame(step); else stop.abort();
  };
  step();
}

/** An open row is shut by a press anywhere outside it, or by Escape, and the list is then as it was. */
export function useAway(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const site = root.current;
    if (!site) return;
    const open = () => [...site.querySelectorAll<HTMLDetailsElement>("details[open]")];
    const press = ({ target }: MouseEvent) => {
      // Another row shuts this one by itself. And words picked out with the mouse can be let go of outside the row they are in.
      if (!(target instanceof Element) || target.closest("details") || getSelection()?.isCollapsed === false) return;
      const rows = open(), other = target.closest("a, button");
      for (const row of rows) { if (!other && row.getClientRects().length) move(row, () => { row.open = false; }); else row.open = false; }
      if (rows.length && !other) feel("tap");                       // a link or a button answers for itself
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      for (const row of open()) if (row.getClientRects().length) {
        if (row.contains(document.activeElement)) row.querySelector("summary")?.focus({ preventScroll: true });
        move(row, () => { row.open = false; });
      }
    };
    site.addEventListener("click", press); addEventListener("keydown", key);
    return () => { site.removeEventListener("click", press); removeEventListener("keydown", key); };
  }, [root]);
}

/**
 * A list of rows that each open in place: the name and one line are always showing, the rest is a click away. They are
 * plain disclosure elements sharing a name, so opening one closes the last, and it all works before any script runs. While
 * one is open it stands out dark, and the others are greyed.
 * A row's id is `<list>-<entry>`, which is also its address: /#experience-tmobile opens that row.
 */
export default function Ledger({ name, entries }: { name: string; entries: Entry[] }) {
  return <div className={l.ledger}>
    {entries.map((entry) => <details key={entry.id} id={`${name}-${entry.id}`} name={name} className={l.row} {...soft}>
      <summary data-tap="row" onClick={(event) => {
        const row = event.currentTarget.parentElement as HTMLDetailsElement;
        event.preventDefault();                                    // it would open by itself, but not yet
        move(row, () => { for (const other of row.parentElement!.querySelectorAll<HTMLDetailsElement>("details[open]")) if (other !== row) other.open = false; row.open = !row.open; });
      }}>
        <b>{entry.title}</b>
        <span className={l.meta} data-won={entry.won || undefined}>{entry.meta}</span>
        <span className={l.line}>{entry.line}</span>
        <Tick />
      </summary>
      <div className={l.drawer}><div><div className={l.more} {...soft}>
        {entry.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {entry.tools && <p className={l.tools}>{entry.tools.join(", ")}</p>}
        {entry.links.length > 0 && <p className={l.links}>{entry.links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<Tick /></a>)}</p>}
      </div></div></div>
    </details>)}
    <i className={l.end} />
  </div>;
}
