import { CUE, END } from "./opening-score";

/*
 * Plays the opening's music (written in opening-score.ts, rendered to a file). It starts by itself where the browser lets
 * a page make sound unasked; where it doesn't, `wake` from inside any press brings it in at that very moment of the piece.
 * `where` says how far in the picture is.
 */
export function createSound(where: () => number) {
  let ctx: AudioContext | null = null, piece: AudioBuffer | null = null, source: AudioBufferSourceNode | null = null, out: GainNode | null = null, started = 0, playing = false, was = -1, moved = 0;
  const begin = () => {
    if (!ctx || !piece || playing || ctx.state !== "running") return;
    const from = Math.max(0, where()); if (from > CUE.leave + 1) return;
    const now = ctx.currentTime; source = ctx.createBufferSource();
    out = ctx.createGain(); out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(1, now + (from > 1 ? .35 : .02));
    source.buffer = piece; source.connect(out); out.connect(ctx.destination); source.start(now, from);
    started = now - from; playing = true;
  };
  try {
    ctx = new AudioContext({ latencyHint: "balanced" });
    const player = ctx;
    fetch("/opening.m4a").then((file) => file.arrayBuffer()).then((data) => player.decodeAudioData(data)).then((done) => { piece = done; begin(); }).catch(() => {});
    ctx.addEventListener("statechange", begin);
    ctx.resume().catch(() => {});
  } catch { ctx = null; }
  return {
    /** Is the browser holding the sound back until there has been a press? */
    get held() { return ctx?.state === "suspended" && !playing; },
    /** How far in the ear is, or null while there is nothing to hear. The picture follows this. */
    heard() {
      if (!ctx || !playing || ctx.state !== "running") return null;
      // A browser may say it is playing a good second before it is. Its clock stands still until then.
      if (ctx.currentTime !== was) { was = ctx.currentTime; moved = performance.now(); } else if (performance.now() - moved > 250) return null;
      return was - started - (ctx.outputLatency || 0);
    },
    /** Take the piece up again from where the picture is now. */
    again() { source?.stop(); playing = false; begin(); },
    wake() { if (ctx?.state === "suspended") ctx.resume().catch(() => {}); },
    pause(hidden: boolean) { if (ctx && playing) void (hidden ? ctx.suspend() : ctx.resume()); },
    /** Die away over this many seconds, then let go. Zero lets what is left of the piece run out first. */
    close(fade = 0) {
      const old = ctx; ctx = null; if (!old) return;
      if (fade && out) out.gain.setTargetAtTime(0, old.currentTime, fade / 4);
      setTimeout(() => { if (old.state !== "closed") void old.close(); }, (fade || END - CUE.leave) * 1000);
    },
  };
}
