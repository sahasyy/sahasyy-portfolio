"use client";

import { useEffect, useRef } from "react";
import s from "./portfolio.module.css";
import { DOT, GRID } from "./world-grid";

/*
 * The foot of every tab: the Teton Range behind a meadow and a stand of pines, in the map's own square dots. It is a real
 * photograph (National Park Service, public domain: flickr.com/photos/144302732@N07/48876975761) with the sky cut away
 * and the light set to ours, kept small and clear where the sky was in public/tetons.webp. The sunrise is ours too.
 *
 * It reaches from one edge of the window to the other at any width, and a dot is always the size of one on the map. So
 * the picture is not stretched: it is set in dots again for the width there is, each one the average of what lies under
 * it. The grid stands on the middle of the page, where the map's does, and the picture grows across it.
 */
type Picture = { w: number; h: number; sums: Float64Array };

/** The picture as running totals, from which the average of any box, of any size, is four look-ups. */
async function read(): Promise<Picture | null> {
  const image = new Image();
  image.src = "/tetons.webp";
  await image.decode();
  const w = image.naturalWidth, h = image.naturalHeight, sheet = document.createElement("canvas"), pen = sheet.getContext("2d", { willReadFrequently: true });
  sheet.width = w; sheet.height = h;
  if (!pen) return null;
  pen.drawImage(image, 0, 0);
  const { data } = pen.getImageData(0, 0, w, h), line = (w + 1) * 4, sums = new Float64Array(line * (h + 1)), row = new Float64Array(4);
  for (let y = 0; y < h; y++) {
    row.fill(0);
    for (let x = 0; x < w; x++) {
      const from = (y * w + x) * 4, to = (y + 1) * line + (x + 1) * 4, land = data[from + 3] / 255;
      for (let c = 0; c < 4; c++) { row[c] += c < 3 ? data[from + c] * land : land; sums[to + c] = sums[to - line + c] + row[c]; }
    }
  }
  return { w, h, sums };
}

export default function Range() {
  const land = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), column = useRef<HTMLElement>(null), whole = useRef<HTMLElement>(null);

  useEffect(() => {
    const box = land.current, sheet = canvas.current, pen = sheet?.getContext("2d");
    if (!box || !sheet || !pen) return;
    const cells = document.createElement("canvas"), dots = cells.getContext("2d");
    let picture: Picture | null = null, gone = false;

    const draw = () => {
      if (!picture || !dots || !column.current || !whole.current) return;
      const { width, height } = box.getBoundingClientRect(), cell = column.current.getBoundingClientRect().width / GRID.cols, across = whole.current.getBoundingClientRect().width;
      if (!width || !height || !cell) return;
      const ratio = Math.min(devicePixelRatio || 1, 3), { w, h, sums } = picture, scale = w / across;
      // The grid is counted out from the middle of the page, and the picture is centred on it.
      const left = Math.ceil(width / 2 / cell), cols = left * 2, rows = Math.ceil(height / cell), line = (w + 1) * 4;
      const grid = dots.createImageData(cols, rows), side = cell * scale, corners = (cols + 1) * 4;
      // The totals at one line of corners, across the whole width. Each line is read once, and serves the row above it and the row below.
      const along = (y: number, into: Float64Array) => {
        const cy = Math.min(h, y), iy = Math.min(h - 1, Math.floor(cy)), fy = cy - iy, top = iy * line;
        for (let c = 0; c <= cols; c++) {
          const cx = Math.max(0, Math.min(w, w / 2 + (c - left) * side)), ix = Math.min(w - 1, Math.floor(cx)), fx = cx - ix, at = top + ix * 4;
          for (let k = 0; k < 4; k++) into[c * 4 + k] = (sums[at + k] * (1 - fx) + sums[at + 4 + k] * fx) * (1 - fy) + (sums[at + line + k] * (1 - fx) + sums[at + line + 4 + k] * fx) * fy;
        }
      };
      let above = new Float64Array(corners), below = new Float64Array(corners);
      along(0, above);
      for (let r = 0, to = 0; r < rows; r++) {
        along((r + 1) * side, below);
        for (let c = 0; c < corners - 4; c += 4, to += 4) {
          const under = (k: number) => below[c + 4 + k] - below[c + k] - above[c + 4 + k] + above[c + k], land = under(3);
          if (land < side * side / 2) continue;                      // more sky than mountain
          for (let k = 0; k < 3; k++) grid.data[to + k] = under(k) / land;
          grid.data[to + 3] = 255;
        }
        [above, below] = [below, above];
      }
      cells.width = cols; cells.height = rows;
      dots.putImageData(grid, 0, 0);

      // Every cell in full, and then the gaps between them taken out, which leaves the squares.
      const size = cell * ratio, start = width / 2 * ratio - left * size, gap = (1 - DOT) * size, first = -gap / 2;
      sheet.width = Math.round(width * ratio); sheet.height = Math.round(height * ratio);
      pen.imageSmoothingEnabled = false;
      pen.drawImage(cells, start, 0, cols * size, rows * size);
      pen.globalCompositeOperation = "destination-out";
      for (let c = 0; c <= cols; c++) pen.fillRect(start + c * size + first, 0, gap, sheet.height);
      for (let r = 0; r <= rows; r++) pen.fillRect(0, r * size + first, sheet.width, gap);
    };

    // Set again before the window is next painted, so while it is being dragged wider the edges never show.
    const sizes = new ResizeObserver(draw);
    sizes.observe(box);
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      read().then((found) => { if (gone) return; picture = found; draw(); if (found) sheet.dataset.ready = ""; }).catch(() => {});
    }, { rootMargin: "900px" });
    near.observe(box);
    return () => { gone = true; sizes.disconnect(); near.disconnect(); };
  }, []);

  return <footer className={s.range}>
    <div ref={land} className={s.land} data-range="">
      <i ref={column} className={s.container} />
      <i ref={whole} className={s.whole} />
      <canvas ref={canvas} role="img" aria-label="The Teton Range behind a meadow and pine trees, drawn in the same dots as the map" />
    </div>
  </footer>;
}
