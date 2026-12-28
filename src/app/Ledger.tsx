import { useEffect, type RefObject } from "react";
import { feel } from "./answer";
import { Tick } from "./Feel";
import { experiences, projects } from "./portfolio-data";
import l from "./ledger.module.css";
import { soft, told } from "./soft";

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

/** How long the page takes to go to a row, as long as the row takes to open; and how long it is then held there, while others shut. */
const GO = 420, HOLD = 500;
let going: AbortController | undefined;

/**
 * Brings the page to where the whole of a row can be seen, with all that it has just opened to show. It goes no further than
 * it has to, and not at all if everything is in view already; a row taller than the window starts under the header. How much
 * room is kept above and below is the row's scroll-margin.
 *
 * Opening a row also shuts the one that was open, and if that is further up, everything under it moves. So where the row
 * should be is worked out from the start, and it is kept to that a frame at a time, unless somebody scrolls.
 *
 * With `arriving` it is there at once, in the middle of the window: for a link that leads to it.
 */
export function show(row: HTMLDetailsElement, arriving = false) {
  going?.abort();
  const stop = going = new AbortController(), { signal } = stop;
  for (const scroll of ["wheel", "touchmove"]) addEventListener(scroll, () => stop.abort(), { passive: true, signal });
  const start = row.getBoundingClientRect().top, begun = performance.now(), jump = arriving || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let aim: number | undefined;
  const find = () => {
    const [summary, more] = row.children as unknown as HTMLElement[], room = getComputedStyle(row);
    const high = summary.offsetHeight + (row.open ? more.scrollHeight : 0), from = parseFloat(room.scrollMarginTop), to = innerHeight - parseFloat(room.scrollMarginBottom);
    return Math.max(from, arriving ? (from + to - high) / 2 : Math.min(start, to - high));
  };
  const step = () => {
    // Another tab may have been opened meanwhile, and the row be gone with this one.
    if (signal.aborted || !row.getClientRects().length) { stop.abort(); return; }
    aim ??= find();
    const past = performance.now() - begun, left = jump ? 0 : (1 - Math.min(1, past / GO)) ** 4;
    const off = row.getBoundingClientRect().top - (aim + (start - aim) * left);
    if (Math.abs(off) >= .5) scrollBy({ top: off, behavior: "instant" });
    if (past < HOLD) requestAnimationFrame(step); else stop.abort();
  };
  // A press opens the row only once everybody has been told of it.
  if (arriving) step(); else requestAnimationFrame(step);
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
      for (const row of rows) { row.open = false; if (!other && row.getClientRects().length) show(row); }
      if (rows.length && !other) feel("tap");                       // a link or a button answers for itself
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      for (const row of open()) if (row.getClientRects().length) {
        if (row.contains(document.activeElement)) row.querySelector("summary")?.focus({ preventScroll: true });
        row.open = false; show(row);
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
    {entries.map((entry) => <details key={entry.id} id={`${name}-${entry.id}`} name={name} className={l.row} {...told}>
      <summary data-tap="row" onClick={({ currentTarget }) => show(currentTarget.parentElement as HTMLDetailsElement)}>
        <b {...soft}>{entry.title}</b>
        <span className={l.meta} data-won={entry.won || undefined} {...soft}>{entry.meta}</span>
        <span className={l.line} {...soft}>{entry.line}</span>
        <Tick />
      </summary>
      <div className={l.more}>
        {entry.paragraphs.map((paragraph) => <p key={paragraph} {...soft}>{paragraph}</p>)}
        {entry.tools && <p className={l.tools} {...soft}>{entry.tools.join(", ")}</p>}
        {entry.links.length > 0 && <p className={l.links} {...soft}>{entry.links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<Tick /></a>)}</p>}
      </div>
    </details>)}
  </div>;
}
