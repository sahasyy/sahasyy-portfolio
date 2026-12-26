/*
 * What a press sounds like, and what it does in the hand. One voice for the whole site and very few words: "tap" for nearly
 * everything, "select" for something that opens or is picked out, and "on" and "off". They are short, low and quiet, all as
 * loud as each other, and nothing plays a tune.
 *
 * The sounds are from the "zen" pack of UI SFX (https://uisfx.com, CC0 1.0), cut and levelled into one file.
 */
export type Cue = "tap" | "select" | "on" | "off";

/** Where each one lies in the file: from when, and for how long, in milliseconds. */
const CUTS: Record<Cue, readonly [number, number]> = { tap: [4, 48], select: [56, 127], on: [187, 125], off: [316, 122] };
/** The file is louder than it should be heard; this is how loud it is played. */
const LEVEL = 1 / 3;

let file: Promise<ArrayBuffer> | undefined;
/** Has the file at hand, so that the very first press can be heard. */
export const fetchSounds = () => file ??= fetch("/press.wav").then((answer) => { if (!answer.ok) throw new Error(`press.wav: ${answer.status}`); return answer.arrayBuffer(); }).catch((error) => { file = undefined; throw error; });

const KEY = "sahas:interaction-sounds", CHANGE = "sahas:sounds";
export const sounds = {
  on: () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } },
  set(on: boolean) { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* then sounds stay on */ } dispatchEvent(new Event(CHANGE)); },
  listen: (update: () => void) => { addEventListener(CHANGE, update); return () => removeEventListener(CHANGE, update); },
};

let ctx: AudioContext | undefined, out: GainNode | undefined, kit: Record<Cue, AudioBuffer> | undefined, loading: Promise<void> | undefined, rest = 0;
const load = async (player: AudioContext) => {
  const whole = await player.decodeAudioData((await fetchSounds()).slice(0)), line = whole.getChannelData(0), at = (ms: number) => Math.round(ms / 1000 * whole.sampleRate);
  const cut = ([from, length]: readonly [number, number]) => { const part = player.createBuffer(1, at(length), whole.sampleRate); part.copyToChannel(line.slice(at(from), at(from) + part.length), 0); return part; };
  kit = { tap: cut(CUTS.tap), select: cut(CUTS.select), on: cut(CUTS.on), off: cut(CUTS.off) };
};

/** Lets the speaker go again once it has been quiet for a while. */
const settle = () => { clearTimeout(rest); rest = window.setTimeout(() => { if (ctx?.state === "running") void ctx.suspend(); }, 20_000); };
/**
 * Has the speaker ready. The first time takes a browser long enough to be seen as a hitch, so this is called as the pointer
 * comes to something that can be pressed, and again with `start` as a press begins: a page may only make a sound from then on.
 */
export function wake(start = true) {
  if (!sounds.on()) return;
  try {
    if (!ctx) { ctx = new AudioContext({ latencyHint: "interactive" }); out = ctx.createGain(); out.gain.value = LEVEL; out.connect(ctx.destination); }
    if (!kit) (loading ??= load(ctx)).catch(() => { loading = undefined; });   // and try again at the next press
    settle();
    if (start && ctx.state !== "running") return ctx.resume();
  } catch { /* no sound here, and nothing else depends on it */ }
}
const say = (cue: Cue) => {
  if (!ctx || !out || !kit) return;
  const source = ctx.createBufferSource(); source.buffer = kit[cue]; source.connect(out); source.start();
};

/** What a phone's motor does for each, in milliseconds: under ten many never start. An iPhone has no such thing and is asked another way: see Tick. */
const HAND: Record<Cue, number> = { tap: 14, select: 20, on: 18, off: 14 };
export const buzz = (cue: Cue) => { try { navigator.vibrate?.(HAND[cue]); } catch { /* no motor */ } };
/** Answers a press. */
export function feel(cue: Cue) {
  buzz(cue);
  if (!sounds.on()) return;
  const waking = wake(), asked = performance.now();                // from here: setting the speaker up holds the whole page, so what is seen waits with it
  const play = () => { if (ctx?.state === "running" && performance.now() - asked < 350) say(cue); };   // late is worse than never
  if (waking || !kit) Promise.all([waking, loading]).then(play, () => {}); else play();
}
