"use client";

import { useSyncExternalStore } from "react";
import Glide from "./Glide";
import Range from "./Range";
import River from "./River";

/** For choosing between the two, on this computer only: the switch at the foot of the window. To be deleted once one is picked. */
const KEY = "foot", CHANGED = "foot-changed";
const listen = (tell: () => void) => { addEventListener(CHANGED, tell); return () => removeEventListener(CHANGED, tell); };
const chosen = () => new URLSearchParams(location.search).get(KEY) ?? sessionStorage.getItem(KEY) ?? "river";
const pick = (foot: string) => { sessionStorage.setItem(KEY, foot); if (location.search) history.replaceState(null, "", location.pathname + location.hash); dispatchEvent(new Event(CHANGED)); };

export default function FootPick() {
  const river = useSyncExternalStore(listen, chosen, () => "") === "river";
  if (process.env.NODE_ENV === "production") return <Range />;
  return <>
    {river ? <River /> : <Range />}
    <div style={{ position: "fixed", zIndex: 20, bottom: 18, left: "50%", translate: "-50%", padding: 5, borderRadius: 99, background: "#fffd", boxShadow: "0 2px 18px #181a5e2e" }}>
      <Glide role="group" aria-label="Footer">
        <button type="button" aria-pressed={!river} onClick={() => pick("mountains")}>Mountains</button>
        <button type="button" aria-pressed={river} onClick={() => pick("river")}>River</button>
      </Glide>
    </div>
  </>;
}
