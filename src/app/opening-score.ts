/*
 * The opening's music, written as code: ninety beats a minute, no samples. A quiet pad gathers one voice at
 * a time under a few high bells; at the drop every voice starts an octave or two low and slides up into the chord in a
 * single beat, with a double kick inside the slide; from there a tick runs on every sixteenth, the kick beats like a
 * heart, and each new chord is slid into the same way.
 *
 * The picture keeps to the cues below, so what is seen and what is heard land together. Working all this out takes a
 * computer some seconds, so visitors get it ready made: public/opening.m4a is this, rendered once by
 * scripts/render-opening.mjs. Run that again after changing anything here.
 */
export const BEAT = 2 / 3;
const STEP = BEAT / 4;
const DROP = 11 * BEAT;
export const CUE = {
  gather: DROP - 3.5 * BEAT,                         // the orbs start to draw together
  wind: DROP - BEAT,                                // and tighten
  drop: DROP,
  greet: DROP + BEAT,                               // the first chord lands
  hush: DROP + 8 * BEAT,
  meet: DROP + 9 * BEAT,
  leave: DROP + 13 * BEAT,
};
export const END = CUE.leave + 6;

const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** MIDI notes, low to high. The first of each is the bass. `from` is the beat after the drop the slide starts on. */
const CHORDS = [
  { from: 0, to: 4, notes: [43, 50, 59, 62, 67, 69, 74] },               // G, with an A in it
  { from: 4, to: 8, notes: [36, 48, 55, 64, 67, 71, 74] },               // C, with a B and a D
  { from: 8, to: 10, notes: [38, 50, 57, 62, 66, 69, 76] },              // D, with an E
  { from: 10, to: 13, notes: [40, 52, 59, 62, 67, 71, 78] },             // E minor, with a D and an F sharp
  { from: 13, to: 14.6, notes: [31, 43, 55, 59, 62, 67, 74] },           // home
];
/** The pad before the drop: when each voice joins, in seconds, and its note. No third, so it could still go anywhere. */
const WAITING = [[.3, 50], [.8, 62], [1.3, 57], [2.7, 67], [3.7, 64], [4.8, 69]];
/** High bells, in half beats from the start. */
const BELLS = [[2, 86], [5, 93], [6, 91], [8, 86], [9, 88], [11, 98], [12, 93], [14, 86], [15, 91], [17, 95], [18, 93], [19, 98], [20, 91], [21, 98]];
/** Kicks after the drop, in sixteenths. The first two fall inside the slide. */
export const KICKS = [1, 2, 8, 14, 17, 18, 22, 28, 33, 34, 38, 41, 42, 46, 53, 54, 56];

/** Writes the whole piece into a context, starting at its zero. */
export function compose(ctx: BaseAudioContext) {
  const end = ctx.createDynamicsCompressor(), master = ctx.createGain();
  end.threshold.value = -16; end.ratio.value = 3; end.attack.value = .006; end.release.value = .2;
  master.gain.value = 1; master.connect(end); end.connect(ctx.destination);

  // A long soft room: noise dying away, duller as it goes, different in each ear.
  const room = ctx.createConvolver(), tail = ctx.createBuffer(2, Math.round(ctx.sampleRate * 3), ctx.sampleRate);
  for (let ear = 0; ear < 2; ear++) {
    const line = tail.getChannelData(ear); let held = 0;
    for (let i = 0; i < line.length; i++) {
      const t = i / line.length;
      held += (.7 - .55 * t) * (Math.random() * 2 - 1 - held);
      line[i] = held * (1 - t) ** 2.4 * Math.min(1, i / (ctx.sampleRate * .02));
    }
  }
  room.buffer = tail;
  const wet = ctx.createGain(); wet.gain.value = 1.05; room.connect(wet); wet.connect(master);

  const hiss = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate);
  for (let ear = 0; ear < 2; ear++) { const line = hiss.getChannelData(ear); for (let i = 0; i < line.length; i++) line[i] = Math.random() * 2 - 1; }

  // Everything held goes through one filter, shut before the drop and thrown open by it, and ducks a little for each kick.
  const lid = ctx.createBiquadFilter(), duck = ctx.createGain();
  lid.type = "lowpass"; lid.Q.value = .5;
  lid.frequency.setValueAtTime(420, 0); lid.frequency.exponentialRampToValueAtTime(760, CUE.wind); lid.frequency.exponentialRampToValueAtTime(420, DROP - .02);
  lid.frequency.exponentialRampToValueAtTime(2000, DROP + .12); lid.frequency.setTargetAtTime(1250, DROP + BEAT, 1.2);
  lid.frequency.setTargetAtTime(1900, CUE.leave, .15); lid.frequency.setTargetAtTime(260, CUE.leave + 1.4, .9);
  lid.connect(duck); duck.connect(master); duck.connect(room);

  /** One voice of the pad: four saws a hair apart, two to a side, so the two ears never quite agree. */
  const sing = (note: number, at: number, until: number, level: number, { attack = .07, release = .10, slide = 0, width = .95 } = {}) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level, at + attack); gain.gain.setTargetAtTime(0, until, release);
    gain.connect(lid);
    for (const [side, cents] of [[-1, -17], [1, 17], [-1, 9], [1, -6]]) {
      const osc = ctx.createOscillator(), pan = ctx.createStereoPanner();
      osc.type = "sawtooth"; osc.frequency.value = pitch(note); pan.pan.value = side * width;
      if (slide) osc.detune.setValueCurveAtTime(Float32Array.from({ length: 33 }, (_, i) => cents - slide * 100 * (1 - i / 32) ** 1.8), at, BEAT); else osc.detune.value = cents;
      osc.connect(pan); pan.connect(gain); osc.start(at); osc.stop(until + release * 9);
    }
  };
  const bass = (note: number, at: number, until: number, level: number, release: number) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level, at + .09); gain.gain.setTargetAtTime(0, until, release);
    gain.connect(duck);
    for (const [type, share] of [["sine", 1], ["triangle", .5]] as const) {
      const osc = ctx.createOscillator(), part = ctx.createGain();
      osc.type = type; osc.frequency.value = pitch(note); part.gain.value = share;
      osc.detune.setValueCurveAtTime(Float32Array.from({ length: 33 }, (_, i) => -1200 * (1 - i / 32) ** 1.8), at, BEAT);
      osc.connect(part); part.connect(gain); osc.start(at); osc.stop(until + release * 9);
    }
  };
  const bell = (note: number, at: number, level: number, side: number) => {
    const pan = ctx.createStereoPanner(); pan.pan.value = side; pan.connect(room);
    for (const [times, share, last] of [[1, 1, .42], [2.76, .22, .16]]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = pitch(note) * times;
      gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level * share, at + .006); gain.gain.setTargetAtTime(0, at + .006, last);
      osc.connect(gain); gain.connect(pan); osc.start(at); osc.stop(at + last * 9);
    }
  };
  const air = (at: number, length: number, from: number, to: number, peak: number, peakAt: number, out: AudioNode) => {
    const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = hiss; source.loop = true; band.type = "lowpass"; band.Q.value = .8;
    band.frequency.setValueAtTime(from, at); band.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(.0001, at); gain.gain.exponentialRampToValueAtTime(peak, at + peakAt); gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    source.connect(band); band.connect(gain); gain.connect(out); source.start(at); source.stop(at + length + .05);
  };
  const kick = (at: number, level: number) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.setValueAtTime(210, at); osc.frequency.exponentialRampToValueAtTime(66, at + .028); osc.frequency.exponentialRampToValueAtTime(36, at + .12);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level, at + .004); gain.gain.setTargetAtTime(level * .8, at + .01, .03); gain.gain.setTargetAtTime(0, at + .1, .065);
    osc.connect(gain); gain.connect(master); osc.start(at); osc.stop(at + .8);
    duck.gain.setTargetAtTime(.70, at, .008); duck.gain.setTargetAtTime(1, at + .07, .09);
  };
  const tick = (at: number, level: number, side: number) => {
    const source = ctx.createBufferSource(), high = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
    source.buffer = hiss; high.type = "highpass"; high.frequency.value = 4200; low.type = "lowpass"; low.frequency.value = 8200; pan.pan.value = side;
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level, at + .002); gain.gain.setTargetAtTime(0, at + .004, .007);
    source.connect(high); high.connect(low); low.connect(gain); gain.connect(pan); pan.connect(master); source.start(at, (at * 7.3) % 1.8, .08);
  };

  // Before the drop.
  for (const [at, note] of WAITING) sing(note, at, DROP - .10, .0155, { attack: 1.5, release: .06, width: .8 });
  BELLS.forEach(([half, note], i) => bell(note, half * BEAT / 2, .011 + .0006 * i, [-.6, .7, -.2, .5][i % 4]));
  air(CUE.wind - BEAT, 2 * BEAT, 180, 2600, .050, 2 * BEAT - .03, duck);

  // The drop, and the chords after it.
  air(DROP, 1.7, 5200, 300, .085, .05, duck);
  CHORDS.forEach(({ from, to, notes: [low, ...rest] }, which) => {
    const at = DROP + from * BEAT, last = which === CHORDS.length - 1, until = last ? at + 1.6 * BEAT : DROP + to * BEAT;
    bass(low, at, until, .034, last ? .9 : .05);
    rest.forEach((note, i) => sing(note, at, until, .049 - .0034 * i, { slide: [12, 19, 12, 24, 17, 24][i], release: last ? 1.1 : .07 }));
    if (which) air(at, 1.1, 2600, 300, .026, .3, duck);
  });
  for (const step of KICKS) kick(DROP + step * STEP, step < 3 || step > 52 ? .145 : .095);
  for (let step = 4; step < 54; step++) tick(DROP + step * STEP, [.030, .011, .020, .013, .026, .010, .017, .022][step % 8], step % 2 ? .35 : -.35);
  bell(91, CUE.meet, .012, -.4); bell(98, CUE.meet + BEAT / 2, .009, .5);
  bell(86, CUE.leave + BEAT, .013, .3); bell(93, CUE.leave + 1.5 * BEAT, .010, -.5); bell(98, CUE.leave + 2 * BEAT, .008, .6);
  master.gain.setValueAtTime(1, END - 2); master.gain.linearRampToValueAtTime(0, END - .05);
}
