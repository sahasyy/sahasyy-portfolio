import { Architects_Daughter } from "next/font/google";
import localFont from "next/font/local";

// The reading face, for every paragraph, button and line of body copy: Allo, by Josh Puckett (SIL Open Font Licence;
// the licence sits beside the file). This is the variable font with its roundness fixed at the default, so one file
// carries every weight.
const sans = localFont({ src: "../../public/fonts/AlloVariableFriendly.woff2", weight: "100 900", variable: "--font-sans", display: "swap", fallback: ["system-ui", "sans-serif"] });
// Architekt sets the headings and every small label, caption and readout. It keeps the old `--font-mono` token so nothing else
// has to change; glyphs it lacks (primes, minus, arrows) fall through to the system mono.
const architekt = localFont({ src: "../../public/fonts/781bc78d102a85d51a4e41734c2fe072.ttf", variable: "--font-mono", display: "swap", fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"] });
// Ndot is for the name and a few special places (the identity card); `block` so the dot-matrix never flashes in a fallback face.
const ndot = localFont({ src: "../../public/fonts/Ndot-77-JP-Extended-Latin.ttf", variable: "--font-dot", display: "block", fallback: ["ui-monospace", "monospace"] });
// A hand, only for things that are written on: the prints' captions, the intro's margin notes, the card's signature.
const handwriting = Architects_Daughter({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap" });

/** The sheet's faces: Allo for reading, Architekt for headings, Ndot for the name, and a hand for what is written on. */
export const sheetFonts = `${sans.variable} ${architekt.variable} ${ndot.variable} ${handwriting.variable}`;
