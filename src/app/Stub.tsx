"use client";

import Image from "next/image";
import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import button from "./button.module.css";
import Stamp from "./Stamp";
import { inkSeal, pressSeal, SEAL, type Seal } from "./seal";
import s from "./stub.module.css";

type Stub = { number: string; from: string; on: string; at: string; visits: number; hour: number };
type Answer = { number?: number; claimed?: number; city?: string | null; country?: string | null };

function deviceName() {
  const agent = navigator.userAgent;
  if (/iPhone/.test(agent)) return "iPhone";
  if (/iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(agent)) return "Android";
  if (/Mac/.test(agent)) return "Mac";
  if (/Windows/.test(agent)) return "Windows";
  if (/Linux|CrOS/.test(agent)) return "Linux";
  return "Elsewhere";
}

const ordinal = (value: number) => {
  const suffix = ["th", "st", "nd", "rd"], tail = value % 100;
  return `${value}${suffix[(tail - 20) % 10] || suffix[tail] || suffix[0]}`;
};

// Browser storage can be missing or locked (private windows, blocked site data); the stub still renders without it.
const stored = {
  get: (key: string, area: "local" | "session" = "local") => { try { return (area === "local" ? localStorage : sessionStorage).getItem(key); } catch { return null; } },
  set: (key: string, value: string, area: "local" | "session" = "local") => { try { (area === "local" ? localStorage : sessionStorage).setItem(key, value); } catch { /* not persisted */ } },
};

// The shared counters are a nicety: any failure, or no store configured, reads as "nothing to add".
const ask = (input: string, init?: RequestInit): Promise<Answer> => fetch(input, init).then((response) => response.ok ? response.json() : {}).catch(() => ({}));
const post = (action: "issue" | "claim", signal?: AbortSignal) => ask("/api/stub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }), signal });

/** Fills the stub in for whoever is reading: their visit count, their city and device, the time they arrived. */
function useVisitorStub() {
  const [stub, setStub] = useState<Stub | null>(null);
  const [claimed, setClaimed] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController(), { signal } = controller;
    let visits = Number(stored.get("sahas:visits") ?? 0);
    if (!stored.get("sahas:counted", "session")) { visits += 1; stored.set("sahas:visits", String(visits)); stored.set("sahas:counted", "1", "session"); }
    visits = Math.max(1, visits);
    const now = new Date();
    const at = `${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(now)} · ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(now).replace("Sept", "Sep")}`;
    // Without a real city (the host's location headers), name the visitor's time zone rather than guess a city in it.
    const zone = new Intl.DateTimeFormat("en-US", { timeZoneName: "longGeneric" }).formatToParts(now).find((part) => part.type === "timeZoneName")?.value ?? "Somewhere";
    // Without the shared counter the stub still gets a number of its own: a short serial minted on the first visit.
    let serial = stored.get("sahas:serial");
    if (!serial) { serial = Math.floor(Math.random() * 36 ** 4).toString(36).toUpperCase().padStart(4, "0"); stored.set("sahas:serial", serial); }
    const known = stored.get("sahas:stub");
    const base: Stub = { number: known ? Number(known).toLocaleString("en-US") : serial, from: zone, on: deviceName(), at, visits, hour: now.getHours() + now.getMinutes() / 60 };
    // The ticket waits for its city and number so it never prints placeholders; a slow network gets the local edition.
    const fallback = window.setTimeout(() => setStub((current) => current ?? base), 1800);
    void (async () => {
      const [place, count, issued] = await Promise.all([ask("/api/whereabouts", { signal }), ask("/api/stub", { signal }), known ? Promise.resolve<Answer>({}) : post("issue", signal)]);
      if (signal.aborted) return;
      window.clearTimeout(fallback);
      if (typeof issued.number === "number") stored.set("sahas:stub", String(issued.number));
      const number = typeof issued.number === "number" ? issued.number.toLocaleString("en-US") : base.number;
      setStub({ ...base, number, from: place.city ? `${place.city}${place.country ? `, ${place.country}` : ""}` : base.from });
      if (typeof count.claimed === "number") setClaimed(count.claimed);
    })();
    return () => { window.clearTimeout(fallback); controller.abort(); };
  }, []);
  const claim = useCallback(async () => {
    setClaimed((count) => count === null ? null : count + 1);
    const answer = await post("claim");
    const fresh = typeof answer.claimed === "number" ? answer : await ask("/api/stub");
    if (typeof fresh.claimed === "number") setClaimed(fresh.claimed);
  }, []);
  return { stub, claimed, claim };
}

const never = () => () => {};

function useMedia(query: string) {
  const subscribe = useCallback((notify: () => void) => {
    const list = matchMedia(query);
    list.addEventListener("change", notify);
    return () => list.removeEventListener("change", notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}

type Askable = { requestPermission?: () => Promise<string> };
type TiltAccess = "none" | "ask" | "free";
// Only iOS actually asks. Chrome also ships requestPermission now, but it answers without a prompt, so Android needs no veil.
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const tiltAccess = (): TiltAccess => typeof DeviceOrientationEvent === "undefined" ? "none" : apple() && typeof (DeviceOrientationEvent as unknown as Askable).requestPermission === "function" ? "ask" : "free";

/* ---- Motion ---- */

const HALF_W = 118, HALF_H = 146;             // half the paper, the unit the pointer is measured in
const REACH = 120;                            // how far past the paper the pointer keeps hold of it
const LIMIT = 1.8;                            // aim clamp, in half-papers
const LEAN = 10;                              // degrees of tilt per half-paper
const ORBIT = Math.hypot(HALF_W, HALF_H) + 34;
const STIFFNESS = 237.6, DAMPING = 15;        // decays at 7.5/s and rings at ≈13.47 rad/s: one small overshoot, then rest
const SLICE = 1 / 240;                        // fixed integration step, so the spring feels the same at 60 or 120 Hz
const REST_ANGLE = 315;                       // light from the top left until a pointer says otherwise
const MOTION_VARS = ["--rx", "--ry", "--gx", "--gy", "--tilt", "--mx", "--my", "--ang", "--lit", "--hov", "--sx", "--sy"];

const limit = (value: number, bound: number) => Math.max(-bound, Math.min(bound, value));
const signed = (value: number) => { const text = Math.abs(value).toFixed(2); return `${value < 0 && text !== "0.00" ? "−" : "+"}${text}`; };
const pair = (a: number, b: number) => `${signed(a)}  ${signed(b)}`;

type Motion = ReturnType<typeof createMotion>;

/**
 * The paper's physics, outside React: a slightly loose spring for the tilt, a critically damped one for the light,
 * eased glow and hover. Writes custom properties on the stub (and the drawing's live layer) only while something moves.
 */
function createMotion(root: HTMLElement) {
  const p = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, lx: 0, ly: 0, lvx: 0, lvy: 0, lit: 0, glow: 0, hov: 0, ang: REST_ANGLE, turn: 0, held: false, over: false };
  let frame = 0, then = 0;
  let live: { spring: Element; aim: Element; state: Element; light: Element; reads: Text[] } | null = null;

  const step = (dt: number) => {
    const slices = Math.max(1, Math.ceil(dt / SLICE)), h = dt / slices;
    const lightX = p.held ? p.tx : 0, lightY = p.held ? p.ty : 0;
    // "Time constant" read as the time to cover about 60% of the way, i.e. ω = 2/τ.
    const w = 2 / (p.held ? .4 : .8);
    for (let i = 0; i < slices; i++) {
      p.vx += (STIFFNESS * (p.tx - p.x) - DAMPING * p.vx) * h; p.x += p.vx * h;
      p.vy += (STIFFNESS * (p.ty - p.y) - DAMPING * p.vy) * h; p.y += p.vy * h;
      p.lvx += (w * w * (lightX - p.lx) - 2 * w * p.lvx) * h; p.lx += p.lvx * h;
      p.lvy += (w * w * (lightY - p.ly) - 2 * w * p.lvy) * h; p.ly += p.lvy * h;
    }
    p.lit += (p.glow - p.lit) * (1 - Math.exp(-dt / (p.glow > p.lit ? .18 : .26)));
    p.hov += ((p.over ? 1 : 0) - p.hov) * (1 - Math.exp(-dt / .1));
    // The light's bearing turns the short way round and holds still once the light is home, where it has none.
    p.turn = Math.hypot(p.lx, p.ly) > .04 ? ((Math.atan2(p.lx, -p.ly) * 180 / Math.PI - p.ang) % 360 + 540) % 360 - 180 : 0;
    p.ang = ((p.ang + p.turn * (1 - Math.exp(-dt / .08))) % 360 + 360) % 360;
  };

  // Asleep once every channel is within a hair of rest: .005° of tilt, a quarter-pixel of light.
  const calm = () => {
    const lightX = p.held ? p.tx : 0, lightY = p.held ? p.ty : 0;
    return Math.max(Math.abs(p.tx - p.x), Math.abs(p.ty - p.y), Math.abs(p.vx) / 10, Math.abs(p.vy) / 10) < 5e-4
      && Math.max(Math.abs(lightX - p.lx), Math.abs(lightY - p.ly), Math.abs(p.lvx) / 5, Math.abs(p.lvy) / 5, Math.abs(p.glow - p.lit), Math.abs((p.over ? 1 : 0) - p.hov), Math.abs(p.turn) / 50) < 2e-3;
  };

  const write = () => {
    const gx = p.x / LIMIT, gy = p.y / LIMIT, style = root.style;
    style.setProperty("--rx", `${(p.y * LEAN).toFixed(3)}deg`);
    style.setProperty("--ry", `${(-p.x * LEAN).toFixed(3)}deg`);
    style.setProperty("--gx", gx.toFixed(4));
    style.setProperty("--gy", gy.toFixed(4));
    style.setProperty("--tilt", Math.min(1, Math.hypot(gx, gy)).toFixed(4));
    style.setProperty("--mx", `${(50 + p.lx * 50).toFixed(2)}%`);
    style.setProperty("--my", `${(50 + p.ly * 50).toFixed(2)}%`);
    style.setProperty("--ang", `${p.ang.toFixed(2)}deg`);
    style.setProperty("--lit", p.lit.toFixed(3));
    style.setProperty("--hov", p.hov.toFixed(3));
    style.setProperty("--sx", (-p.x * 11).toFixed(2));
    style.setProperty("--sy", (14 - p.y * 7).toFixed(2));
    if (!live) return;
    const ax = (p.tx * HALF_W).toFixed(2), ay = (p.ty * HALF_H).toFixed(2), sx = (p.x * HALF_W).toFixed(2), sy = (p.y * HALF_H).toFixed(2);
    live.spring.setAttribute("x1", ax); live.spring.setAttribute("y1", ay); live.spring.setAttribute("x2", sx); live.spring.setAttribute("y2", sy);
    live.aim.setAttribute("cx", ax); live.aim.setAttribute("cy", ay);
    live.state.setAttribute("cx", sx); live.state.setAttribute("cy", sy);
    const bearing = p.ang * Math.PI / 180;
    live.light.setAttribute("transform", `translate(${(ORBIT * Math.sin(bearing)).toFixed(2)} ${(-ORBIT * Math.cos(bearing)).toFixed(2)})`);
    live.light.setAttribute("opacity", (.25 + .75 * p.lit).toFixed(3));
    const readings = [`${signed(p.y * LEAN)}°`, `${signed(-p.x * LEAN)}°`, pair(p.tx, p.ty), pair(p.x, p.y), pair(p.vx, p.vy), pair(p.lx, p.ly), p.lit.toFixed(2), p.held ? "held" : "let go"];
    live.reads.forEach((node, index) => { if (node.nodeValue !== readings[index]) node.nodeValue = readings[index]; });
  };

  const gather = () => {
    const layer = root.querySelector("[data-live]");
    const [spring, aim, state, light] = ["spring", "aim", "state", "light"].map((name) => layer?.querySelector(`[data-${name}]`));
    const reads = Array.from(root.querySelectorAll("[data-read]"), (node) => node.firstChild).filter((node): node is Text => node instanceof Text);
    live = spring && aim && state && light ? { spring, aim, state, light, reads } : null;
  };

  const tick = (now: number) => {
    const dt = then ? Math.min((now - then) / 1000, .05) : 1 / 60;
    then = now;
    step(dt);
    if (calm()) {
      Object.assign(p, { x: p.tx, y: p.ty, vx: 0, vy: 0, lx: p.held ? p.tx : 0, ly: p.held ? p.ty : 0, lvx: 0, lvy: 0, lit: p.glow, hov: p.over ? 1 : 0 });
      write();
      frame = 0;
      return;
    }
    write();
    frame = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame) return;
    then = 0;
    gather();
    frame = requestAnimationFrame(tick);
  };

  return {
    /** Point the paper at (x, y) in half-papers. `over` is the pointer on the paper itself; `glow` how lit the foil should be. */
    aim(x: number, y: number, over: boolean, glow = over ? 1 : 0) {
      p.tx = x; p.ty = y; p.glow = glow;
      if (!p.held) { p.held = true; root.setAttribute("data-held", ""); }
      if (over !== p.over) { p.over = over; root.toggleAttribute("data-over", over); }
      wake();
    },
    release() {
      if (!p.held) return;
      Object.assign(p, { held: false, over: false, tx: 0, ty: 0, glow: 0 });
      root.removeAttribute("data-held"); root.removeAttribute("data-over");
      wake();
    },
    /** Straight back to rest with no animation, for reduced motion. */
    reset() {
      cancelAnimationFrame(frame); frame = 0;
      Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, lx: 0, ly: 0, lvx: 0, lvy: 0, lit: 0, glow: 0, hov: 0, turn: 0, held: false, over: false });
      root.removeAttribute("data-held"); root.removeAttribute("data-over");
      MOTION_VARS.forEach((name) => root.style.removeProperty(name));
    },
    dispose() { cancelAnimationFrame(frame); frame = 0; },
  };
}

// Screen axes from device axes: x is "the screen's right side dips", y is "its bottom dips".
function facing(beta: number, gamma: number): [number, number] {
  const angle = screen.orientation?.angle ?? 0;
  if (angle === 90) return [beta, gamma];
  if (angle === 180) return [-gamma, -beta];
  if (angle === 270) return [-beta, -gamma];
  return [gamma, beta];
}

/* ---- The drawing ---- */

type Frame = { w: number; h: number; l: number; t: number };

const DRAWING_QUERY = "(hover: hover) and (pointer: fine) and (min-width: 1100px)";
const READOUTS = ["θx", "θy", "aim", "x", "ẋ", "light", "lit", "grip"];
const AT_REST = ["+0.00°", "+0.00°", pair(0, 0), pair(0, 0), pair(0, 0), pair(0, 0), "0.00", "let go"];
const RETICLE_AT_REST = `translate(${(ORBIT * Math.sin(REST_ANGLE * Math.PI / 180)).toFixed(2)} ${(-ORBIT * Math.cos(REST_ANGLE * Math.PI / 180)).toFixed(2)})`;
const RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = i * Math.PI / 4, cos = Math.cos(a), sin = Math.sin(a);
  return `M${(8.5 * cos).toFixed(2)} ${(8.5 * sin).toFixed(2)}L${(11.5 * cos).toFixed(2)} ${(11.5 * sin).toFixed(2)}`;
}).join("");

/** The study behind the paper: its reach, its rest position, its measurements, and the spring live. */
const Drawing = memo(function Drawing({ frame: { w, h, l, t } }: { frame: Frame }) {
  const right = l + 2 * HALF_W, bottom = t + 2 * HALF_H, cx = l + HALF_W, cy = t + HALF_H;
  const reach = { l: l - REACH, t: t - REACH, r: right + REACH, b: bottom + REACH };
  const c = 14, top = reach.t + 12, readX = reach.r + 28;
  const corners = `M${reach.l + c} ${reach.t}H${reach.l}V${reach.t + c}M${reach.r - c} ${reach.t}H${reach.r}V${reach.t + c}M${reach.l + c} ${reach.b}H${reach.l}V${reach.b - c}M${reach.r - c} ${reach.b}H${reach.r}V${reach.b - c}`;
  const dimensions = `M${l} ${t - 28}H${right}M${l} ${t - 33}v10M${right} ${t - 33}v10M${l - 28} ${t}V${bottom}M${l - 33} ${t}h10M${l - 33} ${bottom}h10`;
  return <svg className={s.drawing} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false">
    <g className={s.lines} filter="url(#pencil)">
      <rect x={reach.l} y={reach.t} width={reach.r - reach.l} height={reach.b - reach.t} strokeDasharray="6 5" />
      <path d={corners} />
      <rect x={l} y={t} width={2 * HALF_W} height={2 * HALF_H} rx="6" strokeDasharray="1 3" transform={`rotate(-2 ${cx} ${cy})`} />
      <g opacity=".5"><path d={`M${reach.l} ${cy}H${reach.r}M${cx} ${reach.t}V${reach.b}`} /><circle cx={cx} cy={cy} r={ORBIT} strokeDasharray="1 4" /></g>
      <path d={dimensions} opacity=".8" />
    </g>
    <g className={s.text}>
      <text x={reach.l} y={reach.t - 9}>reach · 120 px · get close and it leans your way</text>
      <text x={reach.l + 6} y={cy - 6}>−1.8</text>
      <text x={reach.r - 6} y={cy - 6} textAnchor="end">x +1.8</text>
      <text x={cx + 6} y={reach.t + 14}>y −1.8</text>
      <text x={cx + 6} y={reach.b - 6}>+1.8</text>
      <g className={s.unit}>
        <text x={l - 5} y={cy - 5} textAnchor="end">−1</text><text x={right + 5} y={cy - 5}>+1</text>
        <text x={cx + 5} y={t - 5}>−1</text><text x={cx + 5} y={bottom + 12}>+1</text>
      </g>
      <g opacity=".8">
        <text x={cx} y={t - 34} textAnchor="middle">236</text>
        <text transform={`translate(${l - 34} ${cy}) rotate(-90)`} textAnchor="middle">292</text>
      </g>
      {w - readX >= 150 && READOUTS.map((label, index) => <text key={label} x={readX} y={top + index * 14}>
        <tspan className={s.key}>{label}</tspan><tspan className={s.read} x={readX + 44} data-read="">{AT_REST[index]}</tspan>
      </text>)}
    </g>
    <g data-live="" className={s.live} transform={`translate(${cx} ${cy})`}>
      <line data-spring="" x1="0" y1="0" x2="0" y2="0" strokeDasharray="3 2" />
      <circle data-aim="" cx="0" cy="0" r="4.5" />
      <circle data-state="" className={s.dot} cx="0" cy="0" r="2.6" />
      <g data-light="" transform={RETICLE_AT_REST} opacity=".25"><circle r="6" /><path d={RAYS} /></g>
    </g>
  </svg>;
});

/* ---- Printing ---- */

type Faces = { sans: string; mono: string; script: string };

// next/font names its families per build, so read them off the sheet rather than hard-coding them.
function readFaces(element: Element): Faces {
  const css = getComputedStyle(element);
  const face = (name: string, fallback: string) => { const family = css.getPropertyValue(name).trim(); return family ? `${family}, ${fallback}` : fallback; };
  return { sans: face("--font-sans", "sans-serif"), mono: face("--font-mono", "monospace"), script: face("--font-script", "cursive") };
}

const spacing = (ctx: CanvasRenderingContext2D, px: number) => { if ("letterSpacing" in ctx) ctx.letterSpacing = `${px}px`; };

// Where CSS would put the baseline in a line box `height` tall that starts at `top`.
const baselineIn = (ctx: CanvasRenderingContext2D, top: number, height: number, size: number) => {
  const metrics = ctx.measureText("Hg"), ascent = metrics.fontBoundingBoxAscent || size * .8, descent = metrics.fontBoundingBoxDescent || size * .2;
  return top + (height - ascent - descent) / 2 + ascent;
};

const fit = (ctx: CanvasRenderingContext2D, text: string, width: number) => {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
};

/** The paper's outline: 6px corners, and the two notches at the perforation. */
function paperOutline() {
  const w = 2 * HALF_W, h = 2 * HALF_H, r = 6, notch = 150, path = new Path2D();
  path.moveTo(r, 0); path.lineTo(w - r, 0); path.arcTo(w, 0, w, r, r);
  path.lineTo(w, notch - 6); path.arc(w, notch, 6, -Math.PI / 2, Math.PI / 2, true);
  path.lineTo(w, h - r); path.arcTo(w, h, w - r, h, r);
  path.lineTo(r, h); path.arcTo(0, h, 0, h - r, r);
  path.lineTo(0, notch + 6); path.arc(0, notch, 6, Math.PI / 2, -Math.PI / 2, true);
  path.lineTo(0, r); path.arcTo(0, 0, r, 0, r);
  path.closePath();
  return path;
}

/** The stub's face, in its own 236 × 292 units, following the page's layout line for line. */
function drawFace(ctx: CanvasRenderingContext2D, stub: Stub, note: string, faces: Faces, photo: HTMLImageElement) {
  const w = 2 * HALF_W, art = 150, ink = "#0f2f5c";
  const cover = Math.max(w / photo.naturalWidth, art / photo.naturalHeight), pw = photo.naturalWidth * cover, ph = photo.naturalHeight * cover;
  ctx.drawImage(photo, (w - pw) / 2, (art - ph) * .4, pw, ph);
  const shade = ctx.createLinearGradient(0, 0, 0, art);
  shade.addColorStop(0, "rgba(10, 30, 60, .5)"); shade.addColorStop(.34, "rgba(10, 30, 60, .12)"); shade.addColorStop(.55, "rgba(10, 30, 60, 0)");
  ctx.fillStyle = shade; ctx.fillRect(0, 0, w, art);

  ctx.fillStyle = "#fff"; ctx.font = `9px ${faces.mono}`; spacing(ctx, 9 * .16);
  const routeLine = baselineIn(ctx, 10, 10.8, 9);
  ctx.textAlign = "left"; ctx.fillText("ADMIT ONE", 14, routeLine);
  ctx.textAlign = "right"; ctx.fillText("NAGPUR → DALLAS", w - 14 + 9 * .16, routeLine);
  ctx.textAlign = "left";

  ctx.save();
  ctx.strokeStyle = "rgba(15, 47, 92, .35)"; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(0, art + .5); ctx.lineTo(w, art + .5); ctx.stroke();
  ctx.restore();

  ctx.fillStyle = ink;
  ctx.font = `700 28px ${faces.sans}`; spacing(ctx, -28 * .04);
  const numberLine = baselineIn(ctx, 163, 28, 28);
  ctx.font = `10px ${faces.mono}`; spacing(ctx, 1.2);
  const no = ctx.measureText("No.").width;
  ctx.globalAlpha = .6; ctx.fillText("No.", 14, numberLine); ctx.globalAlpha = 1;
  ctx.font = `700 28px ${faces.sans}`; spacing(ctx, -28 * .04);
  ctx.fillText(stub.number, 14 + no + 7, numberLine);

  ctx.font = `10px ${faces.mono}`; spacing(ctx, .6);
  const rows = [["FROM", stub.from], ["ON", stub.on], ["AT", stub.at], ["VISIT", ordinal(stub.visits)]];
  const key = Math.max(...rows.map(([label]) => ctx.measureText(label).width)), valueX = 14 + key + 12;
  rows.forEach(([label, value], index) => {
    const line = baselineIn(ctx, 200 + index * 16, 13, 10);
    ctx.globalAlpha = .55; ctx.fillText(label, 14, line); ctx.globalAlpha = 1;
    ctx.fillText(fit(ctx, value.toUpperCase(), w - 24 - valueX), valueX, line);
  });

  ctx.save();
  ctx.font = `500 16px ${faces.script}`; spacing(ctx, 0);
  ctx.translate(14, 253 + 8.8); ctx.rotate(-1.5 * Math.PI / 180);
  ctx.globalAlpha = .8; ctx.fillText(note, 0, baselineIn(ctx, 253, 17.6, 16) - 253 - 8.8);
  ctx.restore();

  ctx.save();
  ctx.font = `6px ${faces.mono}`; spacing(ctx, 6 * .14); ctx.fillStyle = "rgba(15, 47, 92, .5)";
  ctx.translate(w - 9, 221.5); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("ISSUED BY SAHASSHARMA.COM", 0, 0);
  ctx.restore();

  ctx.fillStyle = "rgba(255, 255, 255, .9)"; ctx.fillRect(0, 0, w, 1);
  ctx.fillStyle = "rgba(15, 47, 92, .25)"; ctx.fillRect(0, 2 * HALF_H - 1, w, 1);
}

/** A 1080 × 1080 share card (drawn at 2×): the stub, with its claim stamp, on accent paper with a two-line caption. */
async function printStub(stub: Stub, note: string, faces: Faces, seal: Seal | null): Promise<Blob> {
  const photo = new window.Image();
  // onload rather than decode(): decode() can stall in a background tab, and drawImage decodes on demand anyway.
  const loaded = new Promise((resolve, reject) => { photo.onload = resolve; photo.onerror = reject; });
  photo.src = "/dallas.jpg";
  await Promise.all([loaded, document.fonts.load(`700 28px ${faces.sans}`), document.fonts.load(`10px ${faces.mono}`), document.fonts.load(`500 16px ${faces.script}`)]);
  const size = 1080, density = 2, canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * density;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas.");
  ctx.scale(density, density);
  ctx.fillStyle = "#2e6fff"; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "rgba(255, 255, 255, .07)";
  for (let y = 0; y < size; y += 8) ctx.fillRect(0, y, size, 2);

  ctx.save();
  ctx.translate(size / 2, 478); ctx.rotate(-2 * Math.PI / 180); ctx.scale(2.3, 2.3); ctx.translate(-HALF_W, -HALF_H);
  const outline = paperOutline();
  // Canvas shadows ignore the transform, so blur and drop are in output pixels: a tight contact shadow, then a soft cast.
  for (const [blur, drop, alpha] of [[3, 2, .32], [64, 30, .3]]) {
    ctx.save();
    ctx.shadowColor = `rgba(4, 16, 48, ${alpha})`; ctx.shadowBlur = blur * density; ctx.shadowOffsetY = drop * density;
    ctx.fillStyle = "#f7f9fc"; ctx.fill(outline);
    ctx.restore();
  }
  ctx.clip(outline);
  drawFace(ctx, stub, note, faces, photo);
  if (seal) {
    // The same impression as on the page, inked over the face the way the page blends it.
    ctx.translate(seal.x, seal.y); ctx.rotate(seal.turn);
    ctx.globalCompositeOperation = "multiply"; ctx.globalAlpha = .92;
    ctx.drawImage(inkSeal(seal, faces.mono, 2.3 * density * 1.5), -SEAL / 2, -SEAL / 2, SEAL, SEAL);
  }
  ctx.restore();

  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date()).replace("Sept", "Sep").toLowerCase();
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `22px ${faces.mono}`; spacing(ctx, .5);
  ctx.fillText("sahassharma.com", size / 2, 900);
  ctx.globalAlpha = .72;
  ctx.fillText(`stub no. ${stub.number} · ${date}`, size / 2, 936);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The stub could not be encoded.")), "image/png"));
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** The thud of a rubber stamp: a low knock with a short slap of paper on top, scheduled for the moment of impact. */
function thud(delay: number) {
  try {
    const audio = new AudioContext(), at = audio.currentTime + delay;
    const knock = audio.createOscillator(), body = audio.createGain();
    knock.frequency.setValueAtTime(150, at); knock.frequency.exponentialRampToValueAtTime(46, at + .12);
    body.gain.setValueAtTime(.0001, at); body.gain.exponentialRampToValueAtTime(.16, at + .005); body.gain.exponentialRampToValueAtTime(.0001, at + .17);
    knock.connect(body).connect(audio.destination); knock.start(at); knock.stop(at + .2);
    const grain = audio.createBuffer(1, Math.floor(audio.sampleRate * .05), audio.sampleRate), samples = grain.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
    const slap = audio.createBufferSource(), band = audio.createBiquadFilter(), level = audio.createGain();
    slap.buffer = grain; band.type = "bandpass"; band.frequency.value = 1700; band.Q.value = .7; level.gain.value = .09;
    slap.connect(band).connect(level).connect(audio.destination); slap.start(at);
    window.setTimeout(() => void audio.close(), (delay + .5) * 1000);
  } catch { /* no audio, no thud */ }
}

/** The claim stamp coming down on the paper: its shadow closes in, the ink lands, and the shadow lifts away. */
function SealMark({ seal }: { seal: Seal }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current, ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    const density = Math.min(3, window.devicePixelRatio || 1) * 1.5;
    node.width = node.height = Math.ceil(SEAL * density);
    ctx.drawImage(inkSeal(seal, readFaces(node).mono, density), 0, 0);
  }, [seal]);
  const place = { left: seal.x, top: seal.y, "--turn": `${seal.turn.toFixed(4)}rad` } as CSSProperties;
  return <>
    <span className={s.sealShadow} style={place} aria-hidden="true" />
    <canvas ref={canvas} className={s.seal} style={place} role="img" aria-label={`Stamped claimed, number ${seal.number}, ${seal.date}`} />
  </>;
}

/* ---- Marks ---- */

const TicketMark = () => <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
  <path d="M1.5 1.5h13v2.75a1.75 1.75 0 0 0 0 3.5v2.75h-13V7.75a1.75 1.75 0 0 0 0-3.5Z" /><path d="M10.5 2.2v7.6" strokeDasharray="1.4 1.5" />
</svg>;
const ClaimedMark = () => <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 6.3 6.6 9.2 12.5 2.8" /></svg>;
const SavedMark = () => <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="#3ddc84" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.4 6.3 4.9 8.7 9.6 3.3" /></svg>;
const TroubleMark = () => <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="#ffb35c" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true"><circle cx="6" cy="6" r="5" /><path d="M6 3.3v3.2" /><circle cx="6" cy="8.7" r=".35" fill="#ffb35c" /></svg>;

type Toast = { text: string; tone: "saved" | "trouble"; font: string; shown: boolean };

/** The stub at the foot of the sheet: tilt it, claim it, keep it. */
export default function Keepsake() {
  const { stub, claimed, claim } = useVisitorStub();
  const note = !stub || stub.visits <= 1 ? "Thanks for stopping by." : `Back for the ${ordinal(stub.visits)} time. Thanks.`;
  const drawn = useMedia(DRAWING_QUERY);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const phone = useMedia("(hover: none) and (pointer: coarse)");
  const access = useSyncExternalStore(never, tiltAccess, () => "none" as const);
  const client = useSyncExternalStore(never, () => true, () => false);
  const [permission, setPermission] = useState<"unasked" | "granted" | "declined">("unasked");
  const [frame, setFrame] = useState<Frame | null>(null);
  const [entrance, setEntrance] = useState<"static" | "pending" | "shown">("static");
  const [inView, setInView] = useState(false);
  const [phase, setPhase] = useState<"idle" | "printing" | "claimed">("idle");
  const [toast, setToast] = useState<Toast | null>(null);
  const [seal, setSeal] = useState<Seal | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLDivElement>(null);
  const motion = useRef<Motion | null>(null);
  const timers = useRef<number[]>([]);
  const turning = phone && !still && (access === "free" || (access === "ask" && permission === "granted"));
  const veil = phone && !still && access === "ask" && permission === "unasked";

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const paper = createMotion(element);
    motion.current = paper;
    return () => { paper.dispose(); motion.current = null; };
  }, []);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const watch = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    // Fade up once it is properly on screen. If it is already there when the page loads, leave it be rather than blink it out.
    let first = true;
    const arrival = new IntersectionObserver(([entry]) => {
      if (first && !entry.isIntersecting) setEntrance("pending");
      else if (!first && entry.isIntersecting) setEntrance("shown");
      if (entry.isIntersecting) arrival.disconnect();
      first = false;
    }, { rootMargin: "0px 0px -6% 0px" });
    watch.observe(element); arrival.observe(element);
    return () => { watch.disconnect(); arrival.disconnect(); };
  }, []);

  useEffect(() => {
    const element = root.current, paper = ticket.current;
    if (!drawn || !element || !paper) return;
    const sizes = new ResizeObserver(() => {
      const next = { w: element.clientWidth, h: element.clientHeight, l: paper.offsetLeft, t: paper.offsetTop };
      setFrame((last) => last && last.w === next.w && last.h === next.h && last.l === next.l && last.t === next.t ? last : next);
    });
    sizes.observe(element);
    return () => sizes.disconnect();
  }, [drawn]);

  useEffect(() => {
    const element = root.current, paper = ticket.current, physics = motion.current;
    if (!element || !paper || !physics) return;
    if (still) { physics.reset(); return; }
    if (!inView) return;
    let pointer: { x: number; y: number } | null = null;
    // Measured from the paper's untransformed layout box, so its own tilt never feeds back into the aim.
    const sense = () => {
      if (!pointer) return;
      const box = element.getBoundingClientRect();
      const dx = pointer.x - (box.left + paper.offsetLeft + HALF_W), dy = pointer.y - (box.top + paper.offsetTop + HALF_H);
      if (Math.abs(dx) > HALF_W + REACH || Math.abs(dy) > HALF_H + REACH) return physics.release();
      physics.aim(limit(dx / HALF_W, LIMIT), limit(dy / HALF_H, LIMIT), Math.abs(dx) <= HALF_W && Math.abs(dy) <= HALF_H);
    };
    // With the phone's tilt steering, a finger on the glass is just scrolling.
    const ours = (event: PointerEvent) => !(turning && event.pointerType === "touch");
    const move = (event: PointerEvent) => { if (!ours(event)) return; pointer = { x: event.clientX, y: event.clientY }; sense(); };
    const lift = (event: PointerEvent) => { if (ours(event) && event.pointerType !== "mouse") { pointer = null; physics.release(); } };
    const away = (event: PointerEvent) => { if (event.pointerType === "mouse" && !event.relatedTarget) { pointer = null; physics.release(); } };
    const blur = () => { if (pointer) { pointer = null; physics.release(); } };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerdown", move, { passive: true });
    document.addEventListener("pointerup", lift);
    document.addEventListener("pointercancel", lift);
    document.addEventListener("pointerout", away);
    window.addEventListener("scroll", sense, { passive: true });
    window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", move);
      document.removeEventListener("pointerup", lift);
      document.removeEventListener("pointercancel", lift);
      document.removeEventListener("pointerout", away);
      window.removeEventListener("scroll", sense);
      window.removeEventListener("blur", blur);
      physics.release();
    };
  }, [still, inView, turning]);

  useEffect(() => {
    const physics = motion.current;
    if (!turning || !inView || !physics) return;
    let rest: { x: number; y: number } | null = null, then = 0;
    const turn = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      const [x, y] = facing(event.beta, event.gamma);
      // Level is however the phone is being held: it drifts there over a few seconds, so only fresh tilts move the stub.
      if (!rest) rest = { x, y };
      else { const follow = 1 - Math.exp(-(event.timeStamp - then) / 4000); rest.x += (x - rest.x) * follow; rest.y += (y - rest.y) * follow; }
      then = event.timeStamp;
      const tx = limit((x - rest.x) / 20, 1), ty = limit((y - rest.y) / 20, 1);
      physics.aim(tx, ty, false, Math.min(1, Math.hypot(tx, ty)));
    };
    window.addEventListener("deviceorientation", turn);
    return () => { window.removeEventListener("deviceorientation", turn); physics.release(); };
  }, [turning, inView]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const notify = (text: string, tone: Toast["tone"], font: string) => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.length = 0;
    setToast({ text, tone, font, shown: true });
    timers.current.push(window.setTimeout(() => setToast((current) => current && { ...current, shown: false }), 3200));
  };

  const claimStub = async () => {
    const element = root.current;
    if (phase !== "idle" || !stub || !element) return;
    setPhase("printing");
    const faces = readFaces(element);
    // A fresh impression every claim, somewhere new on the paper. It lands 240ms in: a thud, and the paper gives a little.
    const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date()).replace("Sept", "Sep");
    const pressed = pressSeal(2 * HALF_W, 2 * HALF_H, 150, { number: stub.number, place: stub.from, date });
    setSeal(pressed);
    if (!still) {
      thud(.24);
      timers.current.push(window.setTimeout(() => motion.current?.aim(limit((pressed.x - HALF_W) / HALF_W * .7, LIMIT), limit((pressed.y - HALF_H) / HALF_H * .7, LIMIT), true, .5), 240));
      timers.current.push(window.setTimeout(() => motion.current?.release(), 360));
    }
    try {
      // Let the stamp land before the save dialog can appear, and give "Printing…" a beat even when the canvas is quick.
      const [card] = await Promise.all([printStub(stub, note, faces, pressed), pause(still ? 450 : 900)]);
      const name = `sahas-stub-${stub.number.replace(/\D/g, "") || "000"}.png`;
      save(card, name);
      setPhase("claimed");
      notify(`Saved · ${name}`, "saved", faces.mono);
      void claim();
    } catch {
      setPhase("idle");
      notify("Couldn't print the stub. Try again.", "trouble", faces.mono);
    }
  };

  const askForTilt = () => {
    const pending = (DeviceOrientationEvent as unknown as Askable).requestPermission?.();
    if (!pending) return setPermission("granted");
    pending.then((answer) => setPermission(answer === "granted" ? "granted" : "declined"), () => setPermission("declined"));
  };

  return <>
    <div ref={root} className={s.stub} data-entrance={entrance} data-ready={stub ? "" : undefined}>
      {stub && <Stamp hour={stub.hour} />}
      {drawn && frame && <Drawing frame={frame} />}
      <div ref={ticket} className={s.ticket}>
        {stub && <div className={s.paper} role="group" aria-label="Your visitor stub">
          <div className={s.art}>
            <div className={s.photo}><Image src="/dallas.jpg" alt="Sahas under a neon sign in Dallas" fill sizes="264px" /></div>
            <p className={s.route}><span>Admit one</span><span>Nagpur <span aria-hidden="true">→</span><span className={s.hidden}>to</span> Dallas</span></p>
          </div>
          <div className={s.body}>
            <p className={s.number}><small>No.</small>{stub.number}</p>
            <dl className={s.rows}><dt>From</dt><dd>{stub.from}</dd><dt>On</dt><dd>{stub.on}</dd><dt>At</dt><dd>{stub.at}</dd><dt>Visit</dt><dd>{ordinal(stub.visits)}</dd></dl>
            <p className={s.note}>{note}</p>
            <span className={s.issuer}>Issued by sahassharma.com</span>
          </div>
          {seal && <SealMark key={seal.seed} seal={seal} />}
          <span className={s.sheen} /><span className={s.foil} /><span className={s.rim} /><span className={s.face} />
          {veil && <button type="button" className={s.veil} onClick={askForTilt}>Tap to let the stub tilt with your phone</button>}
        </div>}
      </div>
      <p className={s.copy}>You read all the way to the bottom. This stub has your number on it; claim it and it is yours to keep.</p>
      <button type="button" className={`${button.btn} ${s.claim}`} data-phase={phase} aria-disabled={phase !== "idle" || !stub} onClick={claimStub}>
        {phase === "printing" ? "Printing…" : phase === "claimed" ? <>Claimed <ClaimedMark /></> : <>Claim stub <TicketMark /></>}
      </button>
      {claimed !== null && <p className={s.count}>{claimed === 0 ? "None claimed yet. Yours could be the first." : `${claimed.toLocaleString("en-US")} ${claimed === 1 ? "stub" : "stubs"} claimed so far`}</p>}
    </div>
    {/* The toast keeps its words while it fades out; screen readers hear them from a separate status line instead. */}
    {client && createPortal(<>
      <div className={s.toast} aria-hidden="true" data-shown={toast?.shown ? "" : undefined} style={toast ? { fontFamily: toast.font } : undefined}>
        {toast && <>{toast.tone === "saved" ? <SavedMark /> : <TroubleMark />}<span>{toast.text}</span></>}
      </div>
      <p className={s.hidden} role="status">{toast?.shown ? toast.text : ""}</p>
    </>, document.body)}
  </>;
}
