// main.ts — "The World Today" front page for Sunday 6 December 2026.
// Draws a 1024x1024 newspaper front page summing up the day's world news.
// Node 22, standard library only. No network, no clock, no randomness:
// two runs write byte-identical entry.png.
//
// Stories (all verified against AP / BBC / CNN / Reuters on 6 Dec 2026):
//  1. Nidal Hasan executed by firing squad at Fort Hood, Texas — first
//     US military execution since 1961, first by firing squad since 1945.
//  2. Reko Diq mine attack, Balochistan, Pakistan — 8 hostages killed
//     (1 Australian, 2 South Africans, 5 Pakistanis); all 7 gunmen killed.
//  3. Jikeng tunnel fire, Fujian, China — 26 killed.
//  4. MI6 chief Blaise Metreweli at the Doha Forum — over 600,000 Russian
//     troops killed in Ukraine; 1.6m+ casualties; 50,000 a month.
//  5. Also today: F-16 loss probed as possible friendly fire (pilot safe);
//     Trump names Mike Waltz press secretary from 1 January; Gukesh draws
//     game 8 of the World Chess Championship; Greece tax site hit by a
//     cyber-attack.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------- PNG ----
// CRC-32 (IEEE) table, built once.
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w: number, h: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0; // filter: none
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (1 + w * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- canvas ----
type RGB = [number, number, number];

const PAPER: RGB = [248, 244, 232];
const INK: RGB = [20, 20, 20];
const RED: RGB = [158, 27, 27];
const GREY: RGB = [90, 86, 76];
const SKY: RGB = [188, 211, 232];
const SKY_DEEP: RGB = [140, 175, 210];
const SUN: RGB = [242, 201, 76];
const DARK: RGB = [52, 58, 64];
const MOUNTAIN: RGB = [150, 110, 72];
const MOUNTAIN2: RGB = [120, 88, 58];
const SAND: RGB = [214, 186, 140];
const FLAME: RGB = [232, 98, 20];
const FLAME2: RGB = [245, 178, 40];
const SMOKE: RGB = [120, 118, 112];
const STEEL: RGB = [70, 76, 84];
const WHITE: RGB = [255, 255, 255];
const BLUE: RGB = [42, 72, 120];
const GREEN: RGB = [74, 110, 68];

class Canvas {
  readonly w: number;
  readonly h: number;
  readonly px: Uint8Array;
  constructor(w: number, h: number, bg: RGB) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) {
      this.px[i * 3] = bg[0];
      this.px[i * 3 + 1] = bg[1];
      this.px[i * 3 + 2] = bg[2];
    }
  }
  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c);
  }
  hline(x: number, y: number, w: number, c: RGB): void {
    this.rect(x, y, w, 1, c);
  }
  vline(x: number, y: number, h: number, c: RGB): void {
    this.rect(x, y, 1, h, c);
  }
  // Bresenham line.
  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }
  circle(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++)
        if (x * x + y * y <= r * r) this.set(cx + x, cy + y, c);
  }
  // Filled triangle (scanline).
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const minY = Math.min(y0, y1, y2);
    const maxY = Math.max(y0, y1, y2);
    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = [];
      const edges: Array<[number, number, number, number]> = [
        [x0, y0, x1, y1],
        [x1, y1, x2, y2],
        [x2, y2, x0, y0],
      ];
      for (const [ax, ay, bx, by] of edges) {
        if ((ay <= y && by > y) || (by <= y && ay > y)) {
          xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
        }
      }
      if (xs.length >= 2) {
        const lo = Math.min(...xs);
        const hi = Math.max(...xs);
        for (let x = Math.ceil(lo); x <= Math.floor(hi); x++) this.set(x, y, c);
      }
    }
  }
  frame(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
    this.rect(x, y, w, t, c);
    this.rect(x, y + h - t, w, t, c);
    this.rect(x, y, t, h, c);
    this.rect(x + w - t, y, t, h, c);
  }
}

// --------------------------------------------------------------- font ----
// 5x7 bitmap font, '#' = on. Covers A-Z, a-z, 0-9 and common punctuation.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  g: ["00000", "00000", "01110", "10001", "10001", "01111", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["00100", "00100", "00100", "00100", "00100", "00100", "01100"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "10001", "11110", "10000"],
  q: ["00000", "00000", "01111", "10001", "10001", "01111", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11100", "01000", "01000", "01001", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01110", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  '"': ["01010", "01010", "01010", "00000", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  ",": ["00000", "00000", "00000", "00000", "00100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "*": ["00100", "10101", "01110", "00100", "00000", "00000", "00000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
  "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  "~": ["00000", "00000", "01001", "10110", "00000", "00000", "00000"],
  "^": ["00100", "01010", "10001", "00000", "00000", "00000", "00000"],
  "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
  "\\": ["10000", "01000", "01000", "00100", "00010", "00010", "00001"],
  "`": ["01000", "00100", "00010", "00000", "00000", "00000", "00000"],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(
  cv: Canvas,
  s: string,
  x: number,
  y: number,
  scale: number,
  c: RGB,
  bold = false,
): void {
  const off = bold ? (scale >= 4 ? 2 : 1) : 0;
  for (let ci = 0; ci < s.length; ci++) {
    const g = FONT[s[ci]] ?? FONT["?"];
    const bx = x + ci * 6 * scale;
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "1") {
          cv.rect(bx + col * scale, y + r * scale, scale, scale, c);
          if (off) cv.rect(bx + col * scale + off, y + r * scale, scale, scale, c);
        }
      }
    }
  }
}

function drawTextCentered(cv: Canvas, s: string, cx: number, y: number, scale: number, c: RGB, bold = false): void {
  drawText(cv, s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c, bold);
}

// Greedy word wrap; returns lines that fit maxChars per line.
function wrap(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function drawPara(cv: Canvas, text: string, x: number, y: number, widthPx: number, scale: number, c: RGB, lh: number, maxLines: number): number {
  const maxChars = Math.max(1, Math.floor(widthPx / (6 * scale)));
  const lines = wrap(text, maxChars).slice(0, maxLines);
  for (let i = 0; i < lines.length; i++) drawText(cv, lines[i], x, y + i * lh, scale, c);
  return y + lines.length * lh;
}

// -------------------------------------------------------------- scenes ----
// Flag at half-mast over a low base building (lead art).
function drawFlagScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, SKY);
  cv.circle(x + w - 52, y + 34, 22, SUN);
  cv.circle(x + w - 52, y + 34, 15, [250, 214, 110]);
  // Distant hills.
  cv.tri(x, y + h, x + w * 0.45, y + h * 0.52, x + w * 0.8, y + h, [168, 190, 205], );
  // Base building silhouette.
  cv.rect(x + 8, y + h - 58, w - 16, 58, DARK);
  cv.rect(x + 8, y + h - 66, w - 16, 8, STEEL);
  for (let i = 0; i < 7; i++) cv.rect(x + 22 + i * 44, y + h - 44, 20, 22, [250, 214, 110]);
  // Flagpole.
  const px = x + 66;
  cv.rect(px - 3, y + 12, 6, h - 58 - 12, INK);
  cv.circle(px, y + 10, 5, [212, 175, 55]);
  // Flag at half-mast (hanging from mid-pole).
  const fx = px + 4;
  const fy = y + 52;
  const fw = 118;
  const fh = 62;
  for (let s = 0; s < 7; s++) {
    cv.rect(fx, fy + Math.floor((s * fh) / 7), fw, Math.ceil(fh / 7), s % 2 === 0 ? RED : WHITE);
  }
  cv.rect(fx, fy, 48, 34, BLUE);
  for (let r = 0; r < 4; r++)
    for (let col = 0; col < 5; col++)
      cv.rect(fx + 5 + col * 9, fy + 4 + r * 8, 3, 3, WHITE);
  cv.frame(x, y, w, h, INK, 2);
}

// Desert mine with a dark shaft entrance and a truck (Pakistan art).
function drawMineScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, [238, 226, 200]);
  cv.circle(x + w - 40, y + 26, 16, SUN);
  cv.tri(x, y + h, x + w * 0.3, y + 18, x + w * 0.62, y + h, MOUNTAIN);
  cv.tri(x + w * 0.45, y + h, x + w * 0.78, y + 34, x + w, y + h, MOUNTAIN2);
  cv.rect(x, y + h - 26, w, 26, SAND);
  // Mine shaft: dark arch cut into the left mountain.
  const mx = x + Math.floor(w * 0.22);
  const my = y + h - 26;
  cv.rect(mx - 26, my - 34, 52, 34, [30, 24, 18]);
  cv.circle(mx, my - 34, 26, [30, 24, 18]);
  cv.rect(mx - 26, my - 34, 52, 8, [30, 24, 18]);
  // Truck.
  const tx = x + Math.floor(w * 0.62);
  const ty = y + h - 52;
  cv.rect(tx, ty, 58, 20, [196, 84, 32]);
  cv.rect(tx + 40, ty - 14, 22, 14, [196, 84, 32]);
  cv.rect(tx + 44, ty - 11, 14, 9, SKY);
  cv.circle(tx + 12, ty + 20, 6, INK);
  cv.circle(tx + 46, ty + 20, 6, INK);
  cv.frame(x, y, w, h, INK, 2);
}

// Tunnel mouth with flames and smoke (China art).
function drawTunnelScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, [226, 222, 210]);
  // Hills.
  cv.tri(x, y + h, x + w * 0.25, y + 30, x + w * 0.5, y + h, [150, 158, 140]);
  cv.tri(x + w * 0.5, y + h, x + w * 0.8, y + 22, x + w, y + h, [150, 158, 140]);
  // Tunnel mouth: dark arch.
  const cx = x + Math.floor(w / 2);
  const base = y + h - 8;
  cv.rect(cx - 52, base - 52, 104, 52, [28, 26, 24]);
  cv.circle(cx, base - 52, 52, [28, 26, 24]);
  cv.rect(cx - 52, base - 52, 104, 10, [28, 26, 24]);
  // Road.
  cv.rect(cx - 52, base - 4, 104, 4, [90, 88, 82]);
  // Flames inside the mouth.
  cv.tri(cx - 34, base - 6, cx - 22, base - 52, cx - 8, base - 6, FLAME);
  cv.tri(cx - 6, base - 6, cx + 8, base - 66, cx + 24, base - 6, FLAME2);
  cv.tri(cx + 22, base - 6, cx + 34, base - 44, cx + 46, base - 6, FLAME);
  cv.tri(cx - 12, base - 6, cx, base - 34, cx + 12, base - 6, [250, 226, 90]);
  cv.frame(x, y, w, h, INK, 2);
}

// Two bars: Russian troops killed (600,000+) and total casualties (1.6m+).
function drawBarsScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, WHITE);
  drawText(cv, "600,000+ KILLED", x + 12, y + 12, 2, INK, true);
  const bw = w - 24;
  cv.rect(x + 12, y + 34, Math.floor(bw * 0.38), 20, RED);
  drawText(cv, "1,600,000+ CASUALTIES", x + 12, y + 66, 2, INK, true);
  cv.rect(x + 12, y + 88, bw, 20, DARK);
  cv.frame(x, y, w, h, INK, 2);
}

// -------------------------------------------------------------- page -----
function buildPage(): Canvas {
  const W = 1024;
  const H = 1024;
  const cv = new Canvas(W, H, PAPER);
  const MX = 30; // margin
  const CW = W - 2 * MX; // 964

  // Masthead.
  drawTextCentered(cv, "THE WORLD TODAY", W / 2, 18, 7, INK, true);
  cv.hline(MX, 76, CW, INK);
  drawText(cv, "SUNDAY 6 DECEMBER 2026", MX, 84, 2, INK, true);
  const right = "WORLD NEWS IN ONE PAGE";
  drawText(cv, right, MX + CW - textWidth(right, 2), 84, 2, INK, true);
  cv.rect(MX, 108, CW, 3, RED);
  cv.hline(MX, 114, CW, INK);

  // ---- Lead story: Fort Hood execution.
  drawText(cv, "UNITED STATES", MX, 128, 2, RED, true);
  const leadHead = ["FORT HOOD", "SHOOTER EXECUTED", "BY FIRING SQUAD"];
  for (let i = 0; i < leadHead.length; i++)
    drawText(cv, leadHead[i], MX, 152 + i * 38, 5, INK, true);
  const deck =
    "Nidal Hasan, who killed 13 people at the Texas base in 2009, was put to death on Saturday. " +
    "It was the first execution by the US military since 1961, and the first by firing squad since 1945.";
  drawPara(cv, deck, MX, 278, 590, 2, INK, 17, 6);
  const deck2 =
    "Pronounced dead at 1:17 p.m. in Texas. Fifty-five victims and relatives watched.";
  drawPara(cv, deck2, MX, 380, 590, 2, GREY, 17, 3);
  drawFlagScene(cv, 640, 276, 354, 190);
  drawText(cv, "The flag at Fort Hood, Texas.", 640, 472, 1, GREY);

  // Rule.
  cv.hline(MX, 494, CW, INK);

  // ---- Three columns.
  const colW = 308;
  const colX = [MX, MX + colW + 20, MX + 2 * (colW + 20)];
  // Column 1: Pakistan mine attack.
  drawText(cv, "PAKISTAN", colX[0], 510, 2, RED, true);
  drawMineScene(cv, colX[0], 534, colW, 120);
  const h1 = ["8 HOSTAGES KILLED", "IN MINE ATTACK"];
  for (let i = 0; i < h1.length; i++) drawText(cv, h1[i], colX[0], 666 + i * 24, 3, INK, true);
  drawPara(
    cv,
    "Gunmen stormed Barrick's Reko Diq mine in Balochistan, seizing about 30 workers. " +
      "Eight hostages were killed. Troops killed all seven gunmen.",
    colX[0],
    722,
    colW,
    2,
    INK,
    14,
    7,
  );
  // Column 2: China tunnel fire.
  drawText(cv, "CHINA", colX[1], 510, 2, RED, true);
  drawTunnelScene(cv, colX[1], 534, colW, 120);
  const h2 = ["26 KILLED IN", "TUNNEL FIRE"];
  for (let i = 0; i < h2.length; i++) drawText(cv, h2[i], colX[1], 666 + i * 24, 3, INK, true);
  drawPara(
    cv,
    "A truck caught fire in the Jikeng tunnel on an expressway in Fujian late on Friday. " +
      "State media said 26 people were killed in the blaze.",
    colX[1],
    722,
    colW,
    2,
    INK,
    14,
    7,
  );
  // Column 3: Ukraine toll.
  drawText(cv, "UKRAINE - DOHA FORUM", colX[2], 510, 2, RED, true);
  drawBarsScene(cv, colX[2], 534, colW, 120);
  const h3 = ["MI6: 600,000", "TROOPS KILLED"];
  for (let i = 0; i < h3.length; i++) drawText(cv, h3[i], colX[2], 666 + i * 24, 3, INK, true);
  drawPara(
    cv,
    "Britain's spy chief said Russia has lost 600,000 troops killed in Ukraine, with 1.6 million " +
      "casualties in all, 50,000 a month.",
    colX[2],
    722,
    colW,
    2,
    INK,
    14,
    7,
  );

  // Rule.
  cv.hline(MX, 826, CW, INK);

  // ---- Also today: four short items.
  drawText(cv, "ALSO TODAY", MX, 840, 2, RED, true);
  const alsoW = 226;
  const alsoX = [MX, MX + alsoW + 20, MX + 2 * (alsoW + 20), MX + 3 * (alsoW + 20)];
  const items: Array<[string, string]> = [
    [
      "F-16 LOSS PROBED AS FRIENDLY FIRE",
      "Pilot rescued by a drone boat and safe.",
    ],
    [
      "WALTZ TO BE PRESS SECRETARY",
      "Trump named his UN envoy to the job from 1 January.",
    ],
    [
      "GUKESH DRAWS GAME",
      "World champion held by Sindarov in game eight.",
    ],
    [
      "GREECE TAX SITE HACKED",
      "Athens took the portal offline to investigate.",
    ],
  ];
  for (let i = 0; i < items.length; i++) {
    const [head, body] = items[i];
    const lines = wrap(head, Math.floor(alsoW / 12));
    for (let j = 0; j < lines.length; j++)
      drawText(cv, lines[j], alsoX[i], 864 + j * 16, 2, INK, true);
    drawPara(cv, body, alsoX[i], 864 + lines.length * 16 + 6, alsoW, 2, INK, 15, 3);
  }

  // Footer.
  cv.hline(MX, 960, CW, INK);
  drawTextCentered(
    cv,
    "Sources: AP, BBC, CNN, Reuters - Sunday 6 December 2026",
    W / 2,
    970,
    2,
    GREY,
  );
  return cv;
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
  mkdirSync(outDir, { recursive: true });
  const cv = buildPage();
  const png = encodePNG(cv.w, cv.h, cv.px);
  writeFileSync(join(outDir, "entry.png"), png);
}

main();
