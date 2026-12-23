import Opening from "./Opening";
import { DECIDE } from "./opening-blank";
import Portfolio from "./Portfolio";
import { sheetFonts } from "./fonts";

export default function Home() {
  return <div className={sheetFonts}><script dangerouslySetInnerHTML={{ __html: DECIDE }} /><Opening /><Portfolio /></div>;
}
