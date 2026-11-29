/**
 * Tiny pixel-art toolkit. Everything is drawn at a low internal resolution
 * on integer coordinates and scaled up with nearest-neighbour, so every
 * shape has hard, chunky edges. No anti-aliasing anywhere.
 */

export type Ctx = CanvasRenderingContext2D

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const fract = (v: number) => v - Math.floor(v)
/** Positive modulo. */
export const mod = (a: number, n: number) => ((a % n) + n) % n

export function rect(c: Ctx, x: number, y: number, w: number, h: number, col: string): void {
  if (w <= 0 || h <= 0) return
  c.fillStyle = col
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

export function px(c: Ctx, x: number, y: number, col: string): void {
  c.fillStyle = col
  c.fillRect(Math.round(x), Math.round(y), 1, 1)
}

/** Bresenham line, one pixel wide. */
export function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, col: string): void {
  x0 = Math.round(x0)
  y0 = Math.round(y0)
  x1 = Math.round(x1)
  y1 = Math.round(y1)
  c.fillStyle = col
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  for (;;) {
    c.fillRect(x0, y0, 1, 1)
    if (x0 === x1 && y0 === y1) break
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x0 += sx
    }
    if (e2 <= dx) {
      err += dx
      y0 += sy
    }
  }
}

/** Filled ellipse from horizontal spans (crisp, symmetric). */
export function ellipse(c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string): void {
  c.fillStyle = col
  const r = Math.max(0.5, ry)
  for (let dy = -Math.floor(r); dy <= Math.floor(r); dy++) {
    const t = dy / (r + 0.35)
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)))
    c.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1)
  }
}

export const disc = (c: Ctx, cx: number, cy: number, r: number, col: string) =>
  ellipse(c, cx, cy, r, r, col)

type Pt = readonly [number, number]

/** Scanline polygon fill. */
export function poly(c: Ctx, pts: readonly Pt[], col: string): void {
  c.fillStyle = col
  let minY = Infinity
  let maxY = -Infinity
  for (const [, y] of pts) {
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const sy = y + 0.5
    const xs: number[] = []
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]
      const [bx, by] = pts[(i + 1) % pts.length]
      if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) {
        xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax))
      }
    }
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.round(xs[i])
      const x1 = Math.round(xs[i + 1])
      if (x1 > x0) c.fillRect(x0, y, x1 - x0, 1)
    }
  }
}

export function outline(c: Ctx, pts: readonly Pt[], col: string): void {
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i]
    const [bx, by] = pts[(i + 1) % pts.length]
    line(c, ax, ay, bx, by, col)
  }
}

// --- Ordered dithering ------------------------------------------------------------

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const patterns = new Map<string, CanvasPattern | null>()

/** A 4×4 Bayer pattern of `col` at coverage 0..1 (quantised to 1/16).
 *  Patterns tile from the canvas origin, so dither never "swims". */
function pattern(c: Ctx, col: string, level: number): CanvasPattern | string {
  const q = clamp(Math.round(level * 16), 0, 16)
  if (q >= 16) return col
  const key = `${col}|${q}`
  let p = patterns.get(key)
  if (p === undefined) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 4
    const g = cv.getContext('2d')!
    g.fillStyle = col
    for (let i = 0; i < 16; i++) if (BAYER[i] < q) g.fillRect(i % 4, Math.floor(i / 4), 1, 1)
    p = c.createPattern(cv, 'repeat')
    patterns.set(key, p)
  }
  return p ?? col
}

export function dither(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  level: number,
): void {
  if (level <= 0 || w <= 0 || h <= 0) return
  c.fillStyle = pattern(c, col, level)
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

/** Bayer threshold (0..1) at a pixel, for per-pixel dissolves. */
export const bayerAt = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16

/** A soft pool of light in stepped rings (hard-edged bands, no noise). */
export function glow(
  c: Ctx,
  cx: number,
  cy: number,
  r: number,
  col: string,
  strength: number,
  squash = 1,
): void {
  const steps = 5
  const prev = c.globalAlpha
  c.globalAlpha = Math.min(1, strength * 0.16)
  for (let i = steps; i >= 1; i--) {
    const rr = (r * i) / steps
    ellipse(c, cx, cy, rr, Math.max(1, rr * squash), col)
  }
  c.globalAlpha = prev
}

// --- Randomness & colour ------------------------------------------------------------

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Stable hash of an integer → 0..1. */
export function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  x ^= x >>> 13
  x = Math.imul(x, 0xc2b2ae35)
  x ^= x >>> 16
  return (x >>> 0) / 4294967296
}

const mixCache = new Map<string, string>()

/** Blend two #rrggbb colours. */
export function mix(a: string, b: string, t: number): string {
  const q = Math.round(clamp(t, 0, 1) * 32) / 32
  const key = `${a}${b}${q}`
  let out = mixCache.get(key)
  if (!out) {
    const pa = parseInt(a.slice(1), 16)
    const pb = parseInt(b.slice(1), 16)
    const ch = (s: number) =>
      Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, q))
        .toString(16)
        .padStart(2, '0')
    out = `#${ch(16)}${ch(8)}${ch(0)}`
    mixCache.set(key, out)
  }
  return out
}
