import { Architects_Daughter, Caveat, Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
// Architekt sets every small label, caption and readout. It keeps the old `--font-mono` token so nothing else
// has to change; glyphs it lacks (primes, minus, arrows) fall through to the system mono.
const architekt = localFont({ src: "../../public/fonts/781bc78d102a85d51a4e41734c2fe072.ttf", variable: "--font-mono", display: "swap", fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"] });
// Ndot is for the name alone; `block` so the dot-matrix never flashes in a fallback face.
const ndot = localFont({ src: "../../public/fonts/Ndot-77-JP-Extended-Latin.ttf", variable: "--font-dot", display: "block", fallback: ["ui-monospace", "monospace"] });
const handwriting = Architects_Daughter({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap" });
const script = Caveat({ subsets: ["latin"], weight: "500", variable: "--font-script", display: "swap" });

/** The sheet's faces: sans for reading, Architekt for annotation, Ndot for the name, a hand for notes, a script for the stub. */
export const sheetFonts = `${sans.variable} ${architekt.variable} ${ndot.variable} ${handwriting.variable} ${script.variable}`;
