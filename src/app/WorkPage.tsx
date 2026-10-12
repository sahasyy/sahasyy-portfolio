"use client";

import Link from "next/link";
import Image from "./PortfolioMedia";
import { disciplineNames, experiences, projects, type Experience, type Project } from "./portfolio-data";
import { ContactSheet, Icon, SheetShell, type Sheet } from "./Portfolio";
import s from "./work.module.css";

type Entry = {
  id: string; title: string; meta: string[]; lede: string; back: string;
  facts: { label: string; value: string }[];
  sections: { title: string; body: string }[];
  media: { src: string; caption: string }[];
  links: { label: string; href: string }[];
  next: { id: string; title: string };
};

const chronological = [...experiences].sort((a, b) => a.start - b.start);
const sentence = (value: string) => value[0].toUpperCase() + value.slice(1);

function fromExperience(item: Experience): Entry {
  const next = chronological[(chronological.indexOf(item) + 1) % chronological.length];
  return {
    id: item.id, title: item.title, back: "/#experience",
    meta: [item.status, item.dates.split(" - ")[0], item.subtitle],
    lede: item.description,
    facts: [
      { label: "Disciplines", value: sentence(item.disciplines.map((name) => disciplineNames[name]).join(", ")) },
      { label: "My role", value: item.role },
      ...(item.stack ? [{ label: "Built with", value: item.stack }] : []),
      ...(item.outcome ? [{ label: "Outcome", value: item.outcome }] : []),
    ],
    sections: item.paragraphs.map((body, index) => ({ title: ["The work", "What came of it", "Along the way"][index] ?? "Notes", body })),
    media: [{ src: item.image, caption: item.subtitle }, ...(item.images ?? []).map((image) => ({ src: image.src, caption: image.alt }))],
    links: item.links, next: { id: next.id, title: next.title },
  };
}

function fromProject(item: Project): Entry {
  const next = projects[(projects.indexOf(item) + 1) % projects.length];
  return {
    id: item.id, title: item.title, back: "/#projects",
    meta: [item.category, item.award, item.subtitle],
    lede: item.description,
    facts: [
      { label: "Discipline", value: item.category },
      { label: "Recognition", value: item.award },
      { label: "Built with", value: item.tech.replace(/ \/ /g, ", ") },
    ],
    sections: item.paragraphs.map((body, index) => ({ title: ["The idea", "How it came together", "Along the way"][index] ?? "Notes", body })),
    media: [{ src: item.image, caption: item.subtitle }, ...(item.images ?? []).map((image) => ({ src: image.src, caption: image.alt }))],
    links: item.links, next: { id: next.id, title: next.title },
  };
}

export function findEntry(slug: string): Entry | null {
  const experience = experiences.find((item) => item.id === slug);
  if (experience) return fromExperience(experience);
  const project = projects.find((item) => item.id === slug);
  return project ? fromProject(project) : null;
}

/** One working drawing per entry: the brief, the facts, the notes, the pictures, and the way to the next one. */
export default function WorkPage({ slug, mapMode = false }: { slug: string; mapMode?: boolean }) {
  const entry = findEntry(slug)!;
  const sheets: Sheet[] = [{ id: "work", name: entry.title, icon: "◇" }, { id: "contact", name: "Contact", icon: "▣" }];
  return <SheetShell sheets={sheets} mapMode={mapMode} minimapSrc={`/work/${entry.id}?map`}>
    <main id="main">
      <section id="work" className={s.work} aria-labelledby="work-title">
        <div className={s.column} data-plot-column="">
          <Link className={s.back} href={entry.back} data-plot="nav"><Icon name="back" /> All work</Link>
          <p className={s.meta} data-plot="note">{entry.meta.join(" · ")}</p>
          <h1 id="work-title" data-plot="title">{entry.title}</h1>
          <p className={s.lede} data-plot="paragraph">{entry.lede}</p>
          <dl className={s.facts} data-plot="note">{entry.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
          <div className={s.notes}>
            {entry.sections.map((section) => <section key={section.title} data-reveal=""><h3>{section.title}</h3><p>{section.body}</p></section>)}
            {entry.links.length > 0 && <section data-reveal=""><h3>Elsewhere</h3><p className={s.links}>{entry.links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label} <Icon /></a>)}</p></section>}
          </div>
          {entry.media.map((media, index) => <figure key={media.src} className={s.figure} data-reveal="">
            <h4>{media.caption}</h4>
            <div className={s.frame}><Image src={media.src} alt={media.caption} fill sizes="(max-width: 760px) 100vw, 1004px" priority={index === 0} /></div>
          </figure>)}
          <nav className={s.nextRow} aria-label="More work"><Link className={s.next} href={`/work/${entry.next.id}`}><span>Next</span><strong>{entry.next.title}</strong></Link></nav>
        </div>
      </section>
      <ContactSheet mapMode={mapMode} />
    </main>
  </SheetShell>;
}
