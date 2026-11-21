"use client";

import { useEffect, useRef, type RefObject } from "react";

/** Where the pointer last was, in client pixels, and whether it is over the field's owner. */
export type Pointer = { x: number; y: number; inside: boolean };
export type Tints = [string, string, string];

/** How far the canvas runs past its owner on each side, as a share of the owner's width and height, so the colour
    dissolves into the page instead of stopping at an edge. The stylesheet's `inset` must match. */
export const BLEED = { x: .08, y: .12 };

const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAGMENT = `
precision highp float;
uniform vec2 uRes; uniform float uTime;
uniform vec2 uPointer; uniform float uPresence;
uniform vec2 uFocus; uniform float uGather;
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(11.7, 5.3); a *= .5; } return v; }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; uv.y = 1. - uv.y;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = uTime * .045;
  // The plane is folded through two slow noise fields, so the colour moves like something poured.
  vec2 q = p + (vec2(fbm(p * 1.1 + vec2(t, -t)), fbm(p * 1.1 + vec2(-t, t) + 9.2)) - .5) * .9;
  float n1 = fbm(q * 1.3 + t), n2 = fbm(q * .8 - t + 3.7), n3 = fbm(q * 1.05 + vec2(-t, t) + 6.1);
  // Colour gathers where the pointer is and where the table asks for it, and thins out everywhere else.
  vec2 toPointer = mix(p, q, .5) - vec2(uPointer.x * aspect, uPointer.y);
  vec2 toFocus = mix(p, q, .35) - vec2(uFocus.x * aspect, uFocus.y);
  float near = exp(-dot(toPointer, toPointer) / .085) * uPresence;
  float pool = exp(-dot(toFocus, toFocus) / .13) * uGather;
  float calm = 1. - .6 * uGather;
  // Three veils, each drifting on its own, laid one over the next. Where two meet they tint each other; mixing the
  // colours themselves would turn a blue and a yellow to grey.
  float a = clamp(smoothstep(.34, .72, n1) * .4 * calm + near * .46 + pool * .8, 0., .92);
  float b = smoothstep(.42, .78, n2) * (.5 * calm + pool * .3);
  float c = smoothstep(.46, .8, n3) * (.46 * calm + pool * .24);
  vec4 colour = vec4(uB * b, b);
  colour = vec4(uC * c, c) + colour * (1. - c);
  colour = vec4(uA * a, a) + colour * (1. - a);
  gl_FragColor = colour * smoothstep(0., .16, uv.x) * smoothstep(0., .16, 1. - uv.x) * smoothstep(0., .15, uv.y) * smoothstep(0., .15, 1. - uv.y);
}`;

const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

/**
 * A soft wash of colour behind its owner that fills the space between things: it drifts on its own, leans toward the
 * pointer, and pools at `focus` (in the owner's own 0-1 coordinates) as `gather` rises. Colours and positions ease
 * toward what they are given, so every change arrives as motion.
 */
export default function GradientField({ tints, focus, gather, pointer, className }: { tints: Tints; focus: [number, number]; gather: number; pointer: RefObject<Pointer>; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const want = useRef({ tints, focus, gather });
  const nudge = useRef<() => void>(() => {});
  useEffect(() => { want.current = { tints, focus, gather }; nudge.current(); }, [tints, focus, gather]);

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let gl: WebGLRenderingContext | null = null, uniform: Record<string, WebGLUniformLocation | null> = {};
    let frame = 0, visible = false, last = 0, clock = 0;
    // What is drawn now; each frame it moves part of the way to what is wanted.
    const now = { colours: want.current.tints.flatMap(rgb), focus: [...want.current.focus], gather: want.current.gather, pointer: [.5, .5], presence: 0 };

    const setup = () => {
      gl = node.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
      if (!gl) { node.dataset.flat = ""; return; }
      const program = gl.createProgram()!;
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
      }
      gl.bindAttribLocation(program, 0, "p");
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl = null; node.dataset.flat = ""; return; }
      gl.useProgram(program);
      // One triangle that covers the whole canvas.
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      uniform = Object.fromEntries(["uRes", "uTime", "uPointer", "uPresence", "uFocus", "uGather", "uA", "uB", "uC"].map((name) => [name, gl!.getUniformLocation(program, name)]));
    };

    // Half a canvas pixel per CSS pixel: the field has no edges to keep sharp, and it costs a quarter as much.
    const resize = () => {
      const width = Math.max(2, Math.round(node.clientWidth / 2)), height = Math.max(2, Math.round(node.clientHeight / 2));
      if (node.width !== width || node.height !== height) { node.width = width; node.height = height; }
    };

    // The owner's coordinates, moved into the canvas's own, which is larger by the bleed.
    const place = ([x, y]: number[]) => [(BLEED.x + x) / (1 + 2 * BLEED.x), (BLEED.y + y) / (1 + 2 * BLEED.y)];

    const draw = (ease: number, pointerEase: number) => {
      if (!gl) return;
      const goal = want.current, colours = goal.tints.flatMap(rgb), at = pointer.current;
      now.colours = now.colours.map((value, index) => value + (colours[index] - value) * ease);
      now.focus = now.focus.map((value, index) => value + (goal.focus[index] - value) * ease);
      now.gather += (goal.gather - now.gather) * ease;
      if (at.inside) {
        const box = node.getBoundingClientRect();
        const target = [(at.x - box.left) / box.width, (at.y - box.top) / box.height];
        now.pointer = now.pointer.map((value, index) => value + (target[index] - value) * pointerEase);
      }
      now.presence += ((at.inside ? 1 : 0) - now.presence) * pointerEase;
      gl.viewport(0, 0, node.width, node.height);
      gl.uniform2f(uniform.uRes, node.width, node.height);
      gl.uniform1f(uniform.uTime, clock);
      gl.uniform2fv(uniform.uPointer, now.pointer);
      gl.uniform1f(uniform.uPresence, now.presence);
      gl.uniform2fv(uniform.uFocus, place(now.focus));
      gl.uniform1f(uniform.uGather, now.gather);
      gl.uniform3fv(uniform.uA, now.colours.slice(0, 3)); gl.uniform3fv(uniform.uB, now.colours.slice(3, 6)); gl.uniform3fv(uniform.uC, now.colours.slice(6, 9));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const tick = (time: number) => {
      const step = Math.min(.05, (time - last) / 1000 || 0);
      last = time; clock += step;
      draw(1 - Math.exp(-step * 3.2), 1 - Math.exp(-step * 5));
      frame = requestAnimationFrame(tick);
    };
    const run = () => {
      cancelAnimationFrame(frame); frame = 0;
      if (visible && !document.hidden && !still.matches) { last = performance.now(); frame = requestAnimationFrame(tick); }
    };
    // With no clock running (reduced motion, or off screen), a change still lands: drawn once, where it ends up.
    nudge.current = () => { if (!frame) draw(1, 1); };

    setup(); resize(); draw(1, 1);
    const sized = new ResizeObserver(() => { resize(); if (!frame) draw(1, 1); });
    sized.observe(node);
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }, { rootMargin: "80px" });
    seen.observe(node);
    const lost = (event: Event) => { event.preventDefault(); cancelAnimationFrame(frame); frame = 0; gl = null; };
    const restored = () => { setup(); draw(1, 1); run(); };
    node.addEventListener("webglcontextlost", lost);
    node.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", run);
    still.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(frame); sized.disconnect(); seen.disconnect(); nudge.current = () => {};
      node.removeEventListener("webglcontextlost", lost); node.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", run); still.removeEventListener("change", run);
    };
  }, [pointer]);

  return <canvas ref={canvas} className={className} aria-hidden="true" data-dw-skip="" />;
}
