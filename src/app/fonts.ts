import localFont from "next/font/local";

/*
 * Allo, by Josh Puckett (SIL Open Font Licence; the licence sits beside the files), is what everything is read in. The whole
 * font is 385 KB, which was more than all the rest of the page. So it is cut down to what the page has to say: plain letters,
 * figures and punctuation, from regular to bold. How the letters are drawn has not been touched, and they still take the shape
 * meant for the size they are set in.
 */
export const sans = localFont({ src: "../../public/fonts/Allo-Basic.woff2", weight: "400 700", variable: "--font-sans", display: "swap", fallback: ["system-ui", "sans-serif"] });
/** The same with every accented Latin letter, for the names of visitors' cities. It is only fetched where it is used. */
const world = localFont({ src: "../../public/fonts/Allo-Latin.woff2", weight: "400 700", variable: "--font-world", display: "swap", preload: false, fallback: ["system-ui", "sans-serif"] });
/** Ndot is for the name; `block` so that the dots never flash in another face. */
export const ndot = localFont({ src: "../../public/fonts/Ndot-77-JP-Extended-Latin.ttf", variable: "--font-dot", display: "block", fallback: ["ui-monospace", "monospace"] });

export const pageFonts = `${sans.variable} ${world.variable} ${ndot.variable}`;
