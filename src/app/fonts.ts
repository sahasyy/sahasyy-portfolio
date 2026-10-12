import { Architects_Daughter, Caveat, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });
const handwriting = Architects_Daughter({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap" });
const script = Caveat({ subsets: ["latin"], weight: "500", variable: "--font-script", display: "swap" });

/** The drafting sheet's faces: sans for reading, mono for annotation, a hand for margin notes, a script for the stub. */
export const sheetFonts = `${sans.variable} ${mono.variable} ${handwriting.variable} ${script.variable}`;
