/*
 * The claim stamp: a rubber seal pressed onto the visitor's stub when they claim it. Drawn with the 2D canvas so the
 * impression on the page and the one in the saved card are the same ink, gaps and all, from one seed.
 */

export type Seal = { x: number; y: number; turn: number; seed: number; number: string; place: string; date: string };

/** The impression's size, in stub units (CSS pixels on the page). */
export const SEAL = 92;
const INK = "#e0457b";
const TAU = Math.PI * 2;

/** mulberry32: a small seeded generator, so a seal can be redrawn exactly. */
function stream(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where it lands on a stub `width` × `height` whose white body starts at `body`: never twice in the same spot. */
export function pressSeal(width: number, height: number, body: number, detail: Omit<Seal, "x" | "y" | "turn" | "seed">): Seal {
  const seed = Math.floor(Math.random() * 2 ** 32), random = stream(seed ^ 0x5eed);
  const reach = SEAL * .36;
  return {
    ...detail, seed,
    // Mostly on the white part, sometimes running off an edge, the way a stamp does when it's done quickly.
    x: reach + random() * (width - reach * 2),
    y: body + reach * .7 + random() * (height - body - reach * 1.4),
    turn: (random() * 2 - 1) * 28 * Math.PI / 180,
  };
}

function ring(ctx: CanvasRenderingContext2D, text: string, radius: number) {
  const glyphs = Array.from(text);
  glyphs.forEach((glyph, index) => {
    ctx.save();
    ctx.rotate(index / glyphs.length * TAU);
    ctx.fillText(glyph, 0, -radius);
    ctx.restore();
  });
}

/** The impression as its own canvas, `scale` device pixels per unit, centred, in ink with rubber's uneven bite. */
export function inkSeal(seal: Seal, mono: string, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(SEAL * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const random = stream(seal.seed);
  ctx.scale(scale, scale);
  ctx.translate(SEAL / 2, SEAL / 2);
  ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";

  // Rims: a heavy outer ring and a fine inner one, the edge of the rubber pressing hardest.
  ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.stroke();
  ctx.lineWidth = .8; ctx.beginPath(); ctx.arc(0, 0, 40.5, 0, TAU); ctx.stroke();
  ctx.lineWidth = .9; ctx.beginPath(); ctx.arc(0, 0, 29.5, 0, TAU); ctx.stroke();

  ctx.font = `6.4px ${mono}`;
  ring(ctx, `CLAIMED · SAHASSHARMA.COM · NO. ${seal.number} · `.toUpperCase(), 35);

  // A small rosette under the band, the same family as the seal on the back of the sheet.
  ctx.save();
  ctx.globalAlpha = .45; ctx.lineWidth = .35; ctx.beginPath();
  for (let i = 0; i <= 720; i++) {
    const t = i / 720 * TAU * 3, x = 15 * Math.cos(t) + 9 * Math.cos(15 / 4.5 * t), y = 15 * Math.sin(t) - 9 * Math.sin(15 / 4.5 * t);
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // The postmark band: the date across the middle, "admit one" above, the visitor's city below.
  ctx.save(); ctx.globalCompositeOperation = "destination-out"; ctx.fillRect(-28, -6.2, 56, 12.4); ctx.restore();
  ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-28.5, -6.6); ctx.lineTo(28.5, -6.6); ctx.moveTo(-28.5, 6.6); ctx.lineTo(28.5, 6.6); ctx.stroke();
  ctx.font = `8.5px ${mono}`; ctx.fillText(seal.date.toUpperCase(), 0, .4);
  ctx.font = `5px ${mono}`;
  ctx.fillText("ADMIT ONE", 0, -14);
  const place = seal.place.toUpperCase();
  ctx.fillText(place.length > 16 ? `${place.slice(0, 15)}.` : place, 0, 14.5);

  // Rubber never inks evenly: one side presses lighter, and the paper's tooth leaves pinholes and dry streaks.
  ctx.globalCompositeOperation = "destination-out";
  const lean = random() * TAU, light = ctx.createLinearGradient(Math.cos(lean) * 46, Math.sin(lean) * 46, -Math.cos(lean) * 46, -Math.sin(lean) * 46);
  light.addColorStop(0, `rgba(0,0,0,${(.45 + random() * .25).toFixed(2)})`); light.addColorStop(.55, "rgba(0,0,0,0)");
  ctx.fillStyle = light; ctx.fillRect(-SEAL / 2, -SEAL / 2, SEAL, SEAL);
  ctx.fillStyle = "#000";
  for (let i = 0; i < 520; i++) {
    const angle = random() * TAU, distance = Math.sqrt(random()) * 46;
    ctx.globalAlpha = .35 + random() * .65;
    ctx.beginPath(); ctx.arc(Math.cos(angle) * distance, Math.sin(angle) * distance, .2 + random() * .75, 0, TAU); ctx.fill();
  }
  ctx.lineWidth = .5;
  for (let i = 0; i < 14; i++) {
    const y = (random() * 2 - 1) * 42, x = (random() * 2 - 1) * 30, length = 6 + random() * 18;
    ctx.globalAlpha = .25 + random() * .35;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + length, y + (random() - .5) * 2); ctx.stroke();
  }
  return canvas;
}
