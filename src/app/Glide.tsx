"use client";

import { Liquid } from "liquid-gooey";
import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import g from "./glide.module.css";

/**
 * A row of choices with one liquid pill under the chosen one (liquid-gooey, from libraries.dev). Whichever child is
 * marked aria-current or aria-pressed="true" has the pill; when the mark moves, the pill runs after it.
 */
export default function Glide({ children, className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  const root = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  useEffect(() => {
    const group = root.current;
    if (!group) return;
    const find = () => {
      const on = group.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]');
      if (!on?.offsetWidth) { setSpot(null); return; }
      const next = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
      setSpot((now) => now && now.x === next.x && now.y === next.y && now.w === next.w && now.h === next.h ? now : next);
    };
    // The first look comes from the observer itself, and again whenever a label changes width (a font arriving, a phone turning).
    const sizes = new ResizeObserver(find);
    sizes.observe(group);
    group.querySelectorAll("a, button").forEach((choice) => sizes.observe(choice));
    const marks = new MutationObserver(find);
    marks.observe(group, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed"] });
    return () => { sizes.disconnect(); marks.disconnect(); };
  }, []);

  return <div ref={root} className={`${g.glide} ${className}`} {...rest}>
    <Liquid className={g.liquid} fill="var(--pill, #eceefe)" blur={5}>
      {spot && <Liquid.Item effect="move" move={{ springiness: .62, wobble: .28, trail: .5 }}>
        <i className={g.pill} aria-hidden="true" style={{ width: spot.w, height: spot.h, transform: `translate(${spot.x}px, ${spot.y}px)` }} />
      </Liquid.Item>}
      {children}
    </Liquid>
  </div>;
}
