// Generated once from public/world-dots.svg (Natural Earth 1:110m land, public domain).
// 128×57 cells on a Miller cylindrical projection (Mercator-style, but it fits 77.5°N to ~55°S
// into 57 square rows). Each row is 128 bits as hex, most significant bit = westernmost cell.

export const GRID = { cols: 128, rows: 57, top: 77.5 } as const;
/** The side of one dot, as a share of its cell. Everything drawn on this grid uses it: the land, and the headshot. */
export const DOT = .44;

const UNIT = (2 * Math.PI) / GRID.cols;
const miller = (lat: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * (lat * Math.PI / 180)));
const Y_TOP = miller(GRID.top);

/** Latitude/longitude to grid units (x east, y down) on the same projection the land was sampled with. */
export const project = (lat: number, lon: number) => ({ x: (lon + 180) / 360 * GRID.cols, y: (Y_TOP - miller(lat)) / UNIT });

const LAND = [
  "000001c273ffff800600000000000000",
  "000001cbf01fff8000000400ff807c00",
  "000001cbf01fff8000000401ff807c00",
  "00000dcef007ff0000001047fffc2000",
  "000009eef007ff000000004ffffe2000",
  "03f801f33f07ff0000e000ffffffff88",
  "83ffffffff87f80007fe7fdfffffffff",
  "83ffffffef87f00007fe7fdfffffffff",
  "67ffffffaf8380f00ff5ffffffffffff",
  "07fffffe0e0380003ffffffffffffffe",
  "07fffffe0e0180003efffffffffffffe",
  "01c3fffe0e0000003e3ffffffffffe40",
  "00807fff07c0000214ffffffffff80c0",
  "00003fffcff0000317ffffffffff80c0",
  "00003ffffff0000517ffffffffffc080",
  "00001ffffff000037fffffffffffe080",
  "000017ffff080001ffffffffffffd000",
  "00000fffff800001ffffdfffffff8000",
  "00000ffffe000001efe39fffffffb000",
  "00000ffffe000003d7c9dffffffe0000",
  "00000ffffc00000791ffcffffffc0000",
  "00000ffff8000007803fdfffffc40000",
  "000007fff8000000f017ffffffe0c000",
  "000001fff0000007f007ffffffe00000",
  "000001fff000000ffffffffffff00000",
  "000000fc0000000fffffdfffffe00000",
  "0000003c0000001fffffdfffffe00000",
  "000000380000001ffffbf8ffffc00000",
  "0000001d8800001ffffff83c7c000000",
  "0000000fc080003ffffdf0383e100000",
  "00000001e000003fffffc0380e100000",
  "0000000061e0001fffffc01006100000",
  "0000000007e0001fffffc00000080000",
  "000000000ffc000f3fffc00008600000",
  "000000000ffc00000fff800018c00000",
  "000000000ffe00001ffe000019c00000",
  "000000001fff80000ffc00000dd1c000",
  "000000001fffe00007fc000004007100",
  "000000000ffff00007fc000001806800",
  "0000000007ffe00007fe000000000000",
  "0000000007ffc00007fe000000032000",
  "0000000003ffc0000ffc4000000fb000",
  "0000000001ffc00007f8c000001ff000",
  "0000000001ff800007f8c000007ff800",
  "0000000001ff000003f88000007ffc00",
  "0000000001fe000003f00000007ffe00",
  "0000000003fc000003e00000007ffe00",
  "0000000003f8000001c00000007ffe00",
  "0000000003e800000100000000607c00",
  "0000000003f000000000000000003c00",
  "0000000003c000000000000000000002",
  "00000000078000000000000000000804",
  "00000000078000000000000000000008",
  "00000000070000000000000000000000",
  "00000000070000000000008000000000",
  "00000000070000000000000000000000",
  "00000000030000000000000000000000",
];

/** Grid units back to latitude/longitude. */
export const unproject = (x: number, y: number) => ({ lat: (Math.atan(Math.exp((Y_TOP - y * UNIT) / 1.25)) - Math.PI / 4) / 0.4 * 180 / Math.PI, lon: x / GRID.cols * 360 - 180 });

/** Every land cell with its centre in grid units and degrees. */
export const landCells = LAND.flatMap((hex, row) => {
  const lat = unproject(0, row + 0.5).lat;
  return Array.from(hex).flatMap((digit, nibble) => [3, 2, 1, 0].flatMap((bit, k) => {
    const col = nibble * 4 + k;
    return parseInt(digit, 16) >> bit & 1 ? [{ col, row, lat, lon: -180 + (col + 0.5) * (360 / GRID.cols) }] : [];
  }));
});

const LAND_SET = new Set(landCells.map((cell) => cell.row * GRID.cols + cell.col));
const isLand = (col: number, row: number) => LAND_SET.has(row * GRID.cols + col) ? 1 : 0;

/** How much land is at a point in grid units, blended between cell centres: 0 open sea, 1 inland. */
export function landAt(x: number, y: number) {
  const fx = x - 0.5, fy = y - 0.5, col = Math.floor(fx), row = Math.floor(fy), tx = fx - col, ty = fy - row;
  return isLand(col, row) * (1 - tx) * (1 - ty) + isLand(col + 1, row) * tx * (1 - ty) + isLand(col, row + 1) * (1 - tx) * ty + isLand(col + 1, row + 1) * tx * ty;
}
