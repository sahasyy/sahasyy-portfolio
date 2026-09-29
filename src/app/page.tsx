import { Architects_Daughter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Portfolio from "./Portfolio";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });
const handwriting = Architects_Daughter({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap" });

export default async function Home({ searchParams }: { searchParams: Promise<{ map?: string }> }) {
  const params = await searchParams;
  return <div className={`${sans.variable} ${mono.variable} ${handwriting.variable}`}><Portfolio mapMode={params.map !== undefined} /></div>;
}
