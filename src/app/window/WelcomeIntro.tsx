"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import SignalCompanion from "./SignalCompanion";
import styles from "./window.module.css";

type WelcomeIntroProps = {
  fontClasses: string[];
  interfaceFontClass: string;
  nameFontClass: string;
};

type GlyphConfig = {
  sequence: number[];
  finalFont: number;
  speed: number;
  phase: number;
  widthBias: number;
  heightBias: number;
};

type FontTreatment = {
  label: string;
  scaleX: number;
  scaleY: number;
  shiftY: number;
  weight: number;
  style?: "normal" | "italic";
};

const WORD = "WELCOME";
const CYCLE_END = 1550;
const SETTLE_END = 2050;
const EXIT_END = 2580;
const FRAME_INTERVAL = 48;

const FONT_TREATMENTS: FontTreatment[] = [
  { label: "Pixelify Sans", scaleX: 1.02, scaleY: 1.05, shiftY: 0, weight: 650 },
  { label: "Neco", scaleX: 0.91, scaleY: 1.12, shiftY: -1, weight: 600 },
  { label: "Barlow Condensed", scaleX: 0.78, scaleY: 1.35, shiftY: -1, weight: 700 },
  { label: "Bungee Outline", scaleX: 1.02, scaleY: 0.98, shiftY: 0, weight: 400 },
  { label: "Anybody", scaleX: 1.12, scaleY: 0.9, shiftY: 2, weight: 720 },
  { label: "Unbounded", scaleX: 0.9, scaleY: 0.96, shiftY: 1, weight: 520 },
  { label: "Hurricane", scaleX: 0.88, scaleY: 1.24, shiftY: 0, weight: 400 },
];

function mulberry32(seed: number) {
  return () => {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(values: number[], random: () => number) {
  const shuffled = [...values];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

function buildGlyphConfigs(seed: number): GlyphConfig[] {
  const random = mulberry32(seed);
  const fontIndexes = FONT_TREATMENTS.map((_, index) => index);
  const finalFonts = shuffle(fontIndexes, random);

  return WORD.split("").map((_, letterIndex) => {
    const sequence: number[] = [];

    for (let pass = 0; pass < 8; pass += 1) {
      const permutation = shuffle(fontIndexes, random);
      if (sequence.at(-1) === permutation[0]) {
        [permutation[0], permutation[1]] = [permutation[1], permutation[0]];
      }
      sequence.push(...permutation);
    }

    return {
      sequence,
      finalFont: finalFonts[letterIndex],
      speed: 44 + Math.floor(random() * 58),
      phase: Math.floor(random() * 170),
      widthBias: 0.94 + random() * 0.13,
      heightBias: 0.96 + random() * 0.09,
    };
  });
}

function hashJitter(letterIndex: number, frame: number) {
  return Math.sin(letterIndex * 91.17 + frame * 31.73) * 0.8;
}

const DEFAULT_CONFIGS = buildGlyphConfigs(20260921);

export default function WelcomeIntro({ fontClasses, interfaceFontClass, nameFontClass }: WelcomeIntroProps) {
  const [runId, setRunId] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [configs, setConfigs] = useState(DEFAULT_CONFIGS);

  useEffect(() => {
    let animationFrame = 0;
    let fontTimeout = 0;
    let cancelled = false;

    const fontReady = document.fonts?.ready ?? Promise.resolve();
    const fontFallback = new Promise<void>((resolve) => {
      fontTimeout = window.setTimeout(resolve, 1200);
    });

    Promise.race([fontReady, fontFallback]).then(() => {
      if (cancelled) return;

      const seedBuffer = new Uint32Array(1);
      crypto.getRandomValues(seedBuffer);
      setConfigs(buildGlyphConfigs(seedBuffer[0] ^ runId));

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setElapsed(EXIT_END);
        return;
      }

      const startedAt = performance.now();
      let lastFrame = -1;

      const animate = (now: number) => {
        const nextElapsed = Math.min(now - startedAt, EXIT_END);
        const frame = Math.floor(nextElapsed / FRAME_INTERVAL);

        if (frame !== lastFrame || nextElapsed === EXIT_END) {
          setElapsed(nextElapsed);
          lastFrame = frame;
        }

        if (nextElapsed < EXIT_END) {
          animationFrame = requestAnimationFrame(animate);
        }
      };

      animationFrame = requestAnimationFrame(animate);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
      window.clearTimeout(fontTimeout);
    };
  }, [runId]);

  const isCycling = elapsed < CYCLE_END;
  const isSettled = elapsed >= CYCLE_END;
  const isExiting = elapsed >= SETTLE_END && elapsed < EXIT_END;
  const isComplete = elapsed >= EXIT_END;
  const progress = Math.min(100, Math.round((elapsed / SETTLE_END) * 100));
  const animationFrame = Math.floor(elapsed / FRAME_INTERVAL);

  const replay = () => {
    setElapsed(0);
    setRunId((value) => value + 1);
  };

  return (
    <main className={`${styles.page} ${interfaceFontClass}`}>
      <section className={styles.revealStage} aria-label="Welcome sequence destination">
        <Link href="/" className={styles.currentSiteLink}>
          Current site
        </Link>
        <button type="button" className={styles.replayButton} onClick={replay}>
          New permutation
        </button>
        <SignalCompanion />
        <p className={`${styles.brandName} ${nameFontClass}`}>Sahas Sharma</p>
        <p className={styles.prototypeNote}>Opening study 01 / complete visual reset in progress</p>
      </section>

      <section
        className={`${styles.loader} ${isExiting ? styles.loaderExiting : ""} ${isComplete ? styles.loaderComplete : ""}`}
        aria-hidden={isComplete}
      >
        <header className={styles.loaderMeta}>
          <span>Welcome sequence</span>
          <span>{String(progress).padStart(3, "0")}%</span>
        </header>

        <h1 className={styles.screenReaderOnly}>Welcome</h1>
        <div className={`${styles.word} ${isSettled ? styles.wordSettled : ""}`} aria-hidden="true">
          {WORD.split("").map((letter, letterIndex) => {
            const config = configs[letterIndex];
            const sequenceIndex = Math.floor((elapsed + config.phase) / config.speed) % config.sequence.length;
            const fontIndex = isCycling ? config.sequence[sequenceIndex] : config.finalFont;
            const treatment = FONT_TREATMENTS[fontIndex];
            const jitter = isCycling ? hashJitter(letterIndex, animationFrame) : 0;
            const glyphStyle = {
              "--glyph-scale-x": treatment.scaleX * config.widthBias,
              "--glyph-scale-y": treatment.scaleY * config.heightBias,
              "--glyph-shift-y": `${treatment.shiftY + jitter}px`,
              "--glyph-tilt": `${isCycling ? jitter * 0.35 : 0}deg`,
              fontWeight: treatment.weight,
              fontStyle: treatment.style ?? "normal",
            } as CSSProperties;

            return (
              <span className={styles.glyphCell} key={`${letter}-${letterIndex}`}>
                <span
                  className={`${styles.glyph} ${fontClasses[fontIndex]}`}
                  style={glyphStyle}
                  title={treatment.label}
                >
                  {letter}
                </span>
              </span>
            );
          })}
        </div>

        <footer className={styles.loaderFooter}>
          <span>Seven letters / seven voices</span>
          <span className={styles.progressTrack} aria-hidden="true">
            <span style={{ transform: `scaleX(${progress / 100})` }} />
          </span>
          <span>Each entry resolves differently</span>
        </footer>

        <button
          type="button"
          className={styles.skipButton}
          onClick={() => setElapsed(EXIT_END)}
          tabIndex={isComplete ? -1 : 0}
        >
          Skip
        </button>
      </section>
    </main>
  );
}
