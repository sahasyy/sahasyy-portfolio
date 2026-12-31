import Opening from "./Opening";
import { DECIDE } from "./opening-blank";
import Portfolio from "./Portfolio";
import { pageFonts } from "./fonts";

export default function Home() {
  return <div className={pageFonts}><script dangerouslySetInnerHTML={{ __html: DECIDE }} /><Opening /><Portfolio /></div>;
}
