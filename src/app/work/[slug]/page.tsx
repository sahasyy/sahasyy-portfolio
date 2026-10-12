import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { experiences, projects } from "../../portfolio-data";
import { sheetFonts } from "../../fonts";
import WorkPage from "../../WorkPage";

const entries = [...experiences, ...projects];

export function generateStaticParams() {
  return entries.map(({ id }) => ({ slug: id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const entry = entries.find((item) => item.id === slug);
  return entry ? { title: entry.title, description: entry.description, openGraph: { title: `${entry.title} · Sahas Sharma`, description: entry.description } } : {};
}

export default async function Work({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ map?: string }> }) {
  const [{ slug }, { map }] = await Promise.all([params, searchParams]);
  if (!entries.some((item) => item.id === slug)) notFound();
  return <div className={sheetFonts}><WorkPage slug={slug} mapMode={map !== undefined} /></div>;
}
