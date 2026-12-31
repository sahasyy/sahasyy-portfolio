"use client";

import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import s from "./portfolio.module.css";
import { GeoLabel, PlacesMap } from "./DraftingDetails";
import { Mute, Tick, useFeel } from "./Feel";
import Glide from "./Glide";
import Ledger, { arrive, EXPERIENCE, PROJECTS, useAway, type Entry } from "./Ledger";
import Lit from "./Lit";
import Onward from "./Onward";
import Portrait, { SHARE } from "./Portrait";
import River from "./River";
import { after, soft } from "./soft";
import f from "./soft.module.css";

const email = "sahassharma19@gmail.com";
const github = "https://github.com/sahasyy";
const linkedin = "https://www.linkedin.com/in/sahassharma/";

/*
 * Three tabs, and the part of the address after the # says which one is showing: nothing (or a place on the first tab)
 * is About, #projects and #experience are the two lists, and #experience-tmobile is a list with one row already open.
 * Keeping it in the address means a reload stays put, a link can point at a row, and Back steps through the tabs.
 *
 * All three are always in the page. The stylesheet shows the one the address names (see .panel in the styles), so the
 * right tab is up before any script has run, and the lists are there for anything that reads the page without one.
 * What is worked out here only follows along: which tab to mark in the header, and where to scroll.
 */
type Tab = "about" | "projects" | "experience";
const TABS: { id: Tab; label: string; href: string }[] = [
  { id: "about", label: "About", href: "#identity" },
  { id: "projects", label: "Projects", href: "#projects" },
  { id: "experience", label: "Experience", href: "#experience" },
];
const LISTS: { id: Exclude<Tab, "about">; title: string; entries: Entry[] }[] = [
  { id: "projects", title: "Projects", entries: PROJECTS },
  { id: "experience", title: "Experience", entries: EXPERIENCE },
];
const listen = (update: () => void) => { window.addEventListener("hashchange", update); return () => window.removeEventListener("hashchange", update); };
const useAddress = () => useSyncExternalStore(listen, () => location.hash.slice(1), () => "");
/** The same answer the stylesheet reaches: a list shows when the address is the list itself or one of its rows. */
const read = (address: string): { tab: Tab; entry: string } => {
  for (const { id, entries } of LISTS) {
    if (address === id) return { tab: id, entry: "" };
    const entry = entries.find((item) => address === `${id}-${item.id}`);
    if (entry) return { tab: id, entry: entry.id };
  }
  return { tab: "about", entry: "" };
};

/** The first tab: a paragraph and a headshot side by side, then where I have been. */
function About({ shown }: { shown: boolean }) {
  // The names in the paragraph lead to their row on the Experience tab, already open.
  const told = (id: string, label: string) => <a href={`#experience-${id}`}>{label}<Tick /></a>;
  return <div className={s.home} data-shown={shown || undefined}>
    <section id="identity" className={`${s.container} ${s.identity}`} aria-labelledby="identity-title" style={{ "--share": SHARE } as CSSProperties}>
      <h1 id="identity-title" className={s.unseen}>Sahas Sharma</h1>
      <div className={s.words}><p className={s.bio} {...soft}>
        Hi, I&apos;m Sahas. I study computer science at UT Dallas and work on machine learning at {told("tmobile", "T-Mobile")} and {told("colossal", "Colossal Biosciences")}. I&apos;ve led {told("acm", "ACM Research")} and helped bring hackers together at {told("hackutd", "HackUTD")}. I was born in <GeoLabel place="NAG" />, grew up between <GeoLabel place="BOM" /> and the States, and now call <GeoLabel place="DFW" /> home.
      </p>
      <p className={s.links} {...after}>
        <a href={`mailto:${email}`}>Email<Tick /></a>
        <a href={github} target="_blank" rel="noopener noreferrer">GitHub<Tick /></a>
        <a href={linkedin} target="_blank" rel="noopener noreferrer">LinkedIn<Tick /></a>
        <Mute />
      </p></div>
      <Portrait className={s.face} />
    </section>
    <section id="places" className={`${s.container} ${s.places}`} aria-label="Places" {...soft}><PlacesMap /></section>
  </div>;
}

export default function Portfolio() {
  const address = useAddress();
  const { tab, entry } = read(address);
  const last = useRef<Tab | null>(null);
  const site = useRef<HTMLDivElement>(null);
  useFeel(site);
  useAway(site);
  useEffect(() => { site.current?.setAttribute("data-awake", ""); }, []);

  // A new tab starts at its top. A link to one row opens that row and brings it into view. A link to a place on the
  // first tab (the map, say) from another tab goes to that place.
  useEffect(() => {
    const changed = last.current !== null && last.current !== tab;
    last.current = tab;
    if (entry) {
      const row = document.getElementById(`${tab}-${entry}`);
      if (row instanceof HTMLDetailsElement) { arrive(row); return; }
    }
    if (!changed) return;
    const place = tab === "about" && address && address !== "identity" ? document.getElementById(address) : null;
    if (place) place.scrollIntoView({ behavior: "instant" }); else window.scrollTo({ top: 0, behavior: "instant" });
  }, [tab, entry, address]);

  return <div ref={site} className={`${s.site} ${f.page}`}>
    <a className={s.skipLink} href="#main">Skip to content</a>
    <div className={s.page}>
      <header className={s.topbar}>
        <div className={`${s.container} ${s.navigation}`}>
          <a href="#identity" className={s.brand} data-tap="pick" aria-label="Sahas Sharma, back to the start"><Lit>Sahas<span className={s.last}> Sharma</span></Lit><Tick /></a>
          <nav aria-label="Main">
            <Glide>{TABS.map((item) => <a key={item.id} href={item.href} aria-current={item.id === tab ? "page" : undefined}>{item.label}<Tick /></a>)}</Glide>
          </nav>
        </div>
      </header>
      <main id="main">
        <About shown={tab === "about"} />
        {LISTS.map((list) => <section key={list.id} id={list.id} className={`${s.container} ${s.panel}`} data-shown={list.id === tab || undefined} aria-labelledby={`${list.id}-heading`}>
          <h2 id={`${list.id}-heading`} className={s.unseen}>{list.title}</h2>
          <Ledger name={list.id} entries={list.entries} />
        </section>)}
      </main>
    </div>
    <River />
    <Onward next={TABS[TABS.findIndex((item) => item.id === tab) + 1]} />
  </div>;
}
