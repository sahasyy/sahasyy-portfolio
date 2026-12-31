import { sounds } from "./answer";
import { CUE, END } from "./opening-score";

/**
 * Browsers keep the music for a month (next.config.ts). So its address says when the drop is: somebody who was here before
 * that moved is then sent the new one, and never hears the old one under a picture that no longer goes with it.
 */
const MUSIC = `/opening.m4a?drop=${Math.round(CUE.drop * 1000)}&end=${Math.round(END * 1000)}`;

/*
 * Plays the opening's music (written in opening-score.ts, rendered to a file). It starts by itself where the browser lets
 * a page make sound unasked; where it doesn't, `wake` from inside any press brings it in at that very moment of the piece.
 * `where` says how far in the picture is. Where somebody has turned the sounds off, it plays on at no volume.
 */
export function createSound(where: () => number) {
  let ctx: AudioContext | null = null, piece: AudioBuffer | null = null, source: AudioBufferSourceNode | null = null, out: GainNode | null = null, away: GainNode | null = null, started = 0, playing = false, was = -1, moved = 0;
  const begin = () => {
    if (!ctx || !piece || playing || ctx.state !== "running") return;
    const from = Math.max(0, where()); if (from > CUE.leave + 1) return;
    const now = ctx.currentTime; source = ctx.createBufferSource();
    out = ctx.createGain(); out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(sounds.on() ? 1 : 0, now + (from > 1 ? .35 : .02));
    source.buffer = piece; source.connect(out); away ??= ctx.createGain(); out.connect(away); away.connect(ctx.destination); source.start(now, from);
    started = now - from; playing = true;
  };
  const wake = () => { if (ctx?.state === "suspended") ctx.resume().catch(() => {}); };
  const deaf = sounds.listen(() => {
    if (out) { const now = out.context.currentTime; out.gain.cancelScheduledValues(now); out.gain.setTargetAtTime(sounds.on() ? 1 : 0, now, .05); }
    if (sounds.on()) wake();
  });
  try {
    ctx = new AudioContext({ latencyHint: "balanced" });
    const player = ctx;
    fetch(MUSIC).then((file) => file.arrayBuffer()).then((data) => player.decodeAudioData(data)).then((done) => { piece = done; begin(); }).catch(() => {});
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
    wake,
    pause(hidden: boolean) { if (ctx && playing) void (hidden ? ctx.suspend() : ctx.resume()); },
    /**
     * Die away over this many seconds, then let go. Zero lets what is left of the piece run out first. The dying away has a
     * knob of its own: on the one that is still turning the music up, or off, it would jump. And it is all but silent well
     * before the end, as letting go of something that can still be heard is a click.
     */
    close(fade = 0) {
      const old = ctx; ctx = null; if (fade || !old) deaf();
      if (!old) return;
      if (fade) away?.gain.setTargetAtTime(0, old.currentTime, fade / 8);
      setTimeout(() => { deaf(); if (old.state !== "closed") void old.close(); }, (fade || END - CUE.leave) * 1000);
    },
  };
}
