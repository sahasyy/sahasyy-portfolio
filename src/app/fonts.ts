import { Architects_Daughter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });
const handwriting = Architects_Daughter({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap" });

/** The drafting sheet's three faces: sans for reading, mono for annotation, a hand for margin notes. */
export const sheetFonts = `${sans.variable} ${mono.variable} ${handwriting.variable}`;
