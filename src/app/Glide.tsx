"use client";

import { Liquid } from "liquid-gooey";
import { useEffect, useId, useRef, useState, type HTMLAttributes, type RefObject } from "react";
import g from "./glide.module.css";

type Label = { text: string; x: number; y: number };
type Spot = { x: number; y: number; w: number; h: number };

/**
 * A row of choices with one drop of liquid glass under the chosen one. Whichever child is marked aria-current or
 * aria-pressed="true" has it; when the mark moves, the drop runs after it. The liquid is liquid-gooey, from libraries.dev;
 * the glass follows Apple's, by way of rdev/liquid-glass-react.
 */
export default function Glide({ children, className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  const root = useRef<HTMLDivElement>(null), pill = useRef<HTMLElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [labels, setLabels] = useState<Label[]>([]);

  useEffect(() => {
    const group = root.current;
    if (!group) return;
    const find = () => {
      const on = group.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]');
      if (!on?.offsetWidth) { setSpot(null); return; }
      const next = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
      setSpot((now) => now && now.x === next.x && now.y === next.y && now.w === next.w && now.h === next.h ? now : next);
      setLabels((now) => { const read = written(group); return JSON.stringify(now) === JSON.stringify(read) ? now : read; });
    };
    // The first look comes from the observer itself, and again whenever a label changes width (a font arriving, a phone turning).
    const sizes = new ResizeObserver(find);
    sizes.observe(group);
    group.querySelectorAll("a, button").forEach((choice) => sizes.observe(choice));
    const marks = new MutationObserver(find);
    marks.observe(group, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed"] });
    // The light on the rim comes from wherever the mouse is.
    const shine = ({ pointerType, clientX, clientY }: PointerEvent) => {
      if (pointerType !== "mouse" || !pill.current) return;
      const box = pill.current.getBoundingClientRect();
      group.style.setProperty("--light", `${Math.round(Math.atan2(clientY - box.y - box.height / 2, clientX - box.x - box.width / 2) * 180 / Math.PI + 90)}deg`);
    };
    group.addEventListener("pointermove", shine, { passive: true });
    return () => { sizes.disconnect(); marks.disconnect(); group.removeEventListener("pointermove", shine); };
  }, []);

  // Set off, it swells a little off the page, and settles as it lands.
  const place = spot && `${spot.x},${spot.y}`, was = useRef(place);
  useEffect(() => {
    if (place && was.current && place !== was.current && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      pill.current?.animate({ scale: ["1", "1.05 1.16", "1"] }, { duration: 520, easing: "cubic-bezier(.3, .7, .3, 1)" });
    was.current = place;
  }, [place]);

  return <div ref={root} className={`${g.glide} ${className}`} {...rest}>
    <Liquid className={g.liquid} fill="var(--pill, #eceefe)" blur={5}>
      {spot && <Liquid.Item effect="move" move={{ springiness: .62, wobble: .28, trail: .5 }}>
        <i ref={pill} className={g.pill} aria-hidden="true" style={{ width: spot.w, height: spot.h, transform: `translate(${spot.x}px, ${spot.y}px)` }} />
      </Liquid.Item>}
      {children}
      {spot && <Glass group={root} labels={labels} />}
    </Liquid>
  </div>;
}

/** What each choice says, and where the line it stands on begins. */
function written(group: HTMLElement): Label[] {
  const pen = document.createElement("canvas").getContext("2d");
  return [...group.querySelectorAll<HTMLElement>("a, button")].map((choice) => {
    const style = getComputedStyle(choice), px = (value: string) => parseFloat(value) || 0;
    if (pen) pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const { fontBoundingBoxAscent: up = 0, fontBoundingBoxDescent: down = 0 } = pen?.measureText("x") ?? {};
    return { text: choice.textContent ?? "", x: choice.offsetLeft + px(style.paddingLeft), y: choice.offsetTop + px(style.paddingTop) + (px(style.lineHeight) + up - down) / 2 };
  });
}

/** How far in from its rim the glass is curved, and how far the light is thrown there at most, in pixels. */
const CURVE = 13, THROW = 12;
/** Each color of light is thrown a little less than the one before it, which is what leaves a fringe. */
const RAYS = [["r", 1, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"], ["g", .94, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"], ["b", .88, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"]] as const;

/**
 * Which way the glass throws the light, as a picture: red is sideways, green is up and down, and middle grey is not at all.
 * It is flat in the middle and curved at the rim, where it shows what is farther in, and more so round the two ends than
 * along the sides, which lie close to the letters. Drawn once, for a drop of the usual shape, and stretched to fit the others.
 */
let map: string | undefined;
function curve() {
  if (map !== undefined) return map;
  const w = 200, h = 80, canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
  canvas.width = w; canvas.height = h;
  if (!pen) return map = "";
  const picture = pen.createImageData(w, h), r = h / 2;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const dx = x + .5 - w / 2, dy = y + .5 - r, over = Math.sign(dx) * Math.max(0, Math.abs(dx) - (w / 2 - r)), out = Math.hypot(over, dy) || 1;
    const bend = 127.5 * Math.min(1, Math.max(0, 1 - (r - out) / 2 / CURVE)) ** 2 * (.3 + .7 * Math.abs(over) / out);
    picture.data.set([127.5 - bend * over / out, 127.5 - bend * dy / out, 128, 255], i);
  }
  pen.putImageData(picture, 0, 0);
  return map = canvas.toDataURL();
}

/**
 * The glass itself, which lies exactly on the liquid: the body and its rim under the labels, and, for as long as it is on
 * the move, a lens over them, through which the labels it passes are seen bent, the more so the faster it goes. The lens
 * has to be a small drawing with labels of its own: Safari can bend what is drawn in SVG, and nothing else.
 */
function Glass({ group, labels }: { group: RefObject<HTMLDivElement | null>; labels: Label[] }) {
  const id = useId(), body = useRef<HTMLElement>(null), lens = useRef<HTMLElement>(null);
  const [bend] = useState(curve);

  useEffect(() => {
    const liquid = group.current?.querySelector("[data-gooey-svg]"), over = lens.current, under = body.current;
    if (!liquid || !over || !under) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)"), drawing = over.querySelector("svg"), row = over.querySelector("[data-row]"), fitted = over.querySelectorAll("[data-fit]"), rays = over.querySelectorAll("feDisplacementMap");
    let rest = 0, last = "", x = 0, then = 0, force = 0;
    const follow = () => {
      const drop = liquid.querySelector("rect"), at = drop && /translate\(([-\d.e]+)px, ([-\d.e]+)px\)/.exec(drop.style.transform);
      if (!drop || !at) return;
      const w = drop.getAttribute("width") ?? "0", h = drop.getAttribute("height") ?? "0", now = `${drop.style.transform} ${w} ${h}`;
      if (now === last) return;
      for (const layer of [under, over]) { layer.style.transform = drop.style.transform; layer.style.width = `${w}px`; layer.style.height = `${h}px`; }
      for (const part of [drawing, ...fitted]) { part?.setAttribute("width", w); part?.setAttribute("height", h); }
      row?.setAttribute("transform", `translate(${-at[1]} ${-at[2]})`);
      const time = performance.now(), passed = Math.min(50, Math.max(1, time - then)), speed = then ? Math.abs(+at[1] - x) / passed : 0;
      then = time; x = +at[1];
      if (last && !still.matches) {
        const aim = Math.min(1, speed / .32);
        force += (aim - force) * (1 - Math.exp(-passed / (aim > force ? 30 : 70)));
        rays.forEach((ray, i) => ray.setAttribute("scale", (THROW * 2 * RAYS[i][1] * force).toFixed(2)));
        over.dataset.moving = ""; window.clearTimeout(rest);
        rest = window.setTimeout(() => { delete over.dataset.moving; then = force = 0; }, 90);
      }
      last = now;
    };
    const watch = new MutationObserver(follow);
    watch.observe(liquid, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "width", "height"] });
    follow();
    return () => { watch.disconnect(); window.clearTimeout(rest); };
  }, [group]);

  return <>
    <i ref={body} className={g.glass} aria-hidden="true" />
    <i ref={lens} className={`${g.glass} ${g.lens}`} aria-hidden="true">
      <svg>
        <defs>
          <linearGradient id={`${id}-body`} x2="0" y2="1"><stop className={g.top} /><stop className={g.middle} offset=".5" /><stop className={g.foot} offset="1" /></linearGradient>
          <filter id={`${id}-bend`} filterUnits="userSpaceOnUse" x="0" y="0" data-fit="" colorInterpolationFilters="sRGB">
            <feImage href={bend} x="0" y="0" data-fit="" preserveAspectRatio="none" result="way" />
            {RAYS.map(([ray, share, only]) => <FeRay key={ray} ray={ray} scale={THROW * 2 * share} only={only} />)}
            <feBlend in="g" in2="b" mode="screen" result="gb" /><feBlend in="r" in2="gb" mode="screen" /><feGaussianBlur stdDeviation=".2" />
          </filter>
        </defs>
        <g filter={`url(#${id}-bend)`}>
          <rect data-fit="" fill={`url(#${id}-body)`} />
          <g data-row="">{labels.map(({ text, x, y }) => <text key={text} x={x} y={y}>{text}</text>)}</g>
        </g>
      </svg>
    </i>
  </>;
}
const FeRay = ({ ray, scale, only }: { ray: string; scale: number; only: string }) => <>
  <feDisplacementMap in="SourceGraphic" in2="way" scale={scale} xChannelSelector="R" yChannelSelector="G" />
  <feColorMatrix values={only} result={ray} />
</>;
