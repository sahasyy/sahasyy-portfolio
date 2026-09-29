"use client";

import { useEffect, useRef } from "react";
import { MODE_FRAMES } from "thinking-orbs/engine";
import styles from "./companion.module.css";

export type CompanionState = "idle" | "listening" | "thinking" | "speaking";

const EXPRESSIONS: Record<CompanionState, { eyes: string; mouth: string }> = {
  idle: { eyes: "|   |", mouth: "_" },
  listening: { eyes: "o   o", mouth: "_" },
  thinking: { eyes: "-   -", mouth: "." },
  speaking: { eyes: "^   ^", mouth: "o" },
};

const MOTION = {
  idle: { speed: 0.16, wave: 0.012, twist: 0, stretch: 0 },
  listening: { speed: 0.22, wave: 0.06, twist: 0.025, stretch: 0.04 },
  thinking: { speed: 0.95, wave: 0.025, twist: 0.24, stretch: -0.025 },
  speaking: { speed: 0.42, wave: 0.095, twist: 0.04, stretch: 0.015 },
};

export default function OrbCompanion({ state = "idle" }: { state?: CompanionState }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const characterRef = useRef<HTMLSpanElement>(null);
  const stateRef = useRef(state);
  const refreshRef = useRef<(() => void) | null>(null);
  const expression = EXPRESSIONS[state];

  useEffect(() => {
    stateRef.current = state;
    refreshRef.current?.();
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const character = characterRef.current;
    if (!canvas || !character) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ink = getComputedStyle(character).color;
    const motion = { ...MOTION[stateRef.current] };
    let size = 280;
    let dpr = 1;
    let raf = 0;
    let visible = false;
    let lastTime = 0;
    let elapsed = 0.6;
    let rotation = 0.6;

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = ink;

      // Keep one sphere topology through all states so its particles never reset.
      const frame = MODE_FRAMES.globe(size, rotation, {
        latRings: 18,
        lonDensity: 48,
        rBase: 0.8,
        rDepth: 1.45,
        rBoost: 0.25,
        scanMul: 0.3,
      });
      const breath = 1 + Math.sin(elapsed * 1.4) * 0.018;

      for (const dot of frame.dots) {
        const x = (dot.x - size / 2) / size;
        const y = (dot.y - size / 2) / size;
        const angle = motion.twist * Math.sin(y * 9 + elapsed * 1.6);
        const ripple = 1 + motion.wave * Math.sin(y * 13 - elapsed * 3.8);
        const px = (x * Math.cos(angle) - y * Math.sin(angle)) * ripple * breath;
        const py = (x * Math.sin(angle) + y * Math.cos(angle)) * breath * (1 + motion.stretch);

        // Clear a soft pocket in the particle field for the ASCII expression.
        const faceDistance = Math.hypot(px / 0.19, (py + 0.01) / 0.155);
        const faceOpacity = Math.min(1, Math.max(0, (faceDistance - 0.76) / 0.55));
        const depth = Math.min(1, Math.max(0, (dot.z + 1) / 2));
        ctx.globalAlpha = (0.16 + depth * 0.84) * faceOpacity;
        ctx.beginPath();
        ctx.arc(size / 2 + px * size, size / 2 + py * size, dot.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const animate = (now: number) => {
      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.04) : 0;
      lastTime = now;
      const target = MOTION[stateRef.current];
      const blend = 1 - Math.exp(-dt * 5);
      for (const key of Object.keys(motion) as (keyof typeof motion)[]) {
        motion[key] += (target[key] - motion[key]) * blend;
      }
      elapsed += dt;
      rotation += dt * motion.speed;
      draw();
      raf = requestAnimationFrame(animate);
    };

    const syncAnimation = () => {
      cancelAnimationFrame(raf);
      lastTime = 0;
      const running = visible && !document.hidden && !reducedMotion.matches;
      character.dataset.animating = String(running);
      if (reducedMotion.matches) Object.assign(motion, MOTION[stateRef.current]);
      draw();
      if (running) raf = requestAnimationFrame(animate);
    };

    const resize = () => {
      size = Math.max(1, canvas.getBoundingClientRect().width);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      draw();
    };

    const resizeObserver = new ResizeObserver(resize);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncAnimation();
    });
    refreshRef.current = () => {
      if (reducedMotion.matches) syncAnimation();
    };
    resize();
    resizeObserver.observe(canvas);
    intersectionObserver.observe(character);
    reducedMotion.addEventListener("change", syncAnimation);
    document.addEventListener("visibilitychange", syncAnimation);

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      reducedMotion.removeEventListener("change", syncAnimation);
      document.removeEventListener("visibilitychange", syncAnimation);
      refreshRef.current = null;
    };
  }, []);

  return (
    <span ref={characterRef} className={styles.character} data-state={state} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.orbBody} />
      <span className={styles.asciiFace}>
        <span className={styles.asciiEyes}>{expression.eyes}</span>
        <span className={styles.asciiMouth}>{expression.mouth}</span>
      </span>
    </span>
  );
}
