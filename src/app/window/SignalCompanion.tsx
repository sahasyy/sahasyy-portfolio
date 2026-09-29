"use client";

import { memo, useState } from "react";
import OrbCompanion, { type CompanionState } from "./OrbCompanion";
import styles from "./companion.module.css";

const STATES: CompanionState[] = ["idle", "listening", "thinking", "speaking"];
const LABELS: Record<CompanionState, string> = {
  idle: "Idle",
  listening: "Listen",
  thinking: "Think",
  speaking: "Speak",
};

function SignalCompanion() {
  const [state, setState] = useState<CompanionState>("idle");

  return (
    <aside className={styles.preview} aria-label="Companion expression preview">
      <button
        type="button"
        className={styles.characterButton}
        onClick={() => setState(STATES[(STATES.indexOf(state) + 1) % STATES.length])}
        aria-label={`Companion: ${state}. Preview the next expression.`}
      >
        <OrbCompanion state={state} />
      </button>

      <div className={styles.states} role="group" aria-label="Preview expressions">
        {STATES.map((option) => (
          <button
            type="button"
            className={styles.stateButton}
            onClick={() => setState(option)}
            aria-pressed={state === option}
            key={option}
          >
            {LABELS[option]}
          </button>
        ))}
      </div>
    </aside>
  );
}

export default memo(SignalCompanion);
