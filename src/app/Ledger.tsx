import type { CSSProperties, MouseEvent } from "react";
import { Tick } from "./Feel";
import { experiences, projects } from "./portfolio-data";
import l from "./ledger.module.css";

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

/**
 * Opening a row shuts the one that was open. If that one is further up, everything under it moves; this keeps the row that
 * was pressed where it is on the screen while that happens, unless somebody scrolls.
 */
function hold({ currentTarget: row }: MouseEvent<HTMLElement>) {
  const top = row.getBoundingClientRect().top, until = performance.now() + 500, given = new AbortController();
  for (const scroll of ["wheel", "touchmove"]) addEventListener(scroll, () => given.abort(), { passive: true, signal: given.signal });
  const keep = () => {
    if (given.signal.aborted) return;
    const off = row.getBoundingClientRect().top - top;
    if (Math.abs(off) >= 1) scrollBy({ top: off, behavior: "instant" });
    if (performance.now() < until) requestAnimationFrame(keep); else given.abort();
  };
  requestAnimationFrame(keep);
}

/**
 * A list of rows that each open in place: the name and one line are always showing, the rest is a click away. They are
 * plain disclosure elements sharing a name, so opening one closes the last, and it all works before any script runs.
 * A row's id is `<list>-<entry>`, which is also its address: /#experience-tmobile opens that row.
 */
export default function Ledger({ name, entries }: { name: string; entries: Entry[] }) {
  return <div className={l.ledger}>
    {entries.map((entry, order) => <details key={entry.id} id={`${name}-${entry.id}`} name={name} className={l.row} style={{ "--order": Math.min(order, 12) } as CSSProperties}>
      <summary data-tap="row" onClick={hold}>
        <b>{entry.title}</b>
        <span className={l.meta} data-won={entry.won || undefined}>{entry.meta}</span>
        <span className={l.line}>{entry.line}</span>
        <Tick />
      </summary>
      <div className={l.more}>
        {entry.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {entry.tools && <p className={l.tools}>{entry.tools.join(", ")}</p>}
        {entry.links.length > 0 && <p className={l.links}>{entry.links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<Tick /></a>)}</p>}
      </div>
    </details>)}
  </div>;
}
