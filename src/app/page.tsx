import Portfolio from "./Portfolio";
import { sheetFonts } from "./fonts";

export default async function Home({ searchParams }: { searchParams: Promise<{ map?: string }> }) {
  const params = await searchParams;
  return <div className={sheetFonts}><Portfolio mapMode={params.map !== undefined} /></div>;
}
