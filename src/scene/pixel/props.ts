import { dither, hash, line, mod, px, rect, type Ctx } from './core'
import { INK, draw } from './sprite'
import { getArt } from './art'
import type { Layout, Rect } from './types'

/** Shared bits of furniture and atmosphere for both places. */

/** `focus`: the set x to centre on a narrow (portrait) screen. */
export function layoutFor(SW: number, SH: number, groundY: number, focus = SW / 2) {
  void SH
  return (W: number, H: number, focusX: number): Layout => {
    const portrait = W < H
    // Portrait, or a side sheet covering part of the screen: centre the
    // characters in what's visible. Otherwise centre the whole set.
    const narrow = portrait || W * focusX * 2 < SW
    const ox = narrow
      ? Math.round(W * (portrait ? 0.5 : focusX) - focus)
      : Math.round(Math.max(SW / 2 - 8, Math.min(W - SW / 2 + 8, W * focusX)) - SW / 2)
    // Landscape: the set sits on the bottom edge. Portrait: the desk/counter
    // lands about two-thirds down, with more wall and window above.
    const oy = portrait ? Math.round(H * 0.7 - groundY) : H - groundY - Math.max(26, Math.round(H * 0.17))
    return { W, H, ox, oy, portrait }
  }
}

/** A wooden window frame with a cross bar, and its sill. */
export function windowFrame(
  c: Ctx,
  r: Rect,
  frame: string,
  edge: string,
  sill: { col: string; hi: string; overhang: number } | null,
  bars = true,
): void {
  const { x, y, w, h } = r
  const t = 4
  rect(c, x - t, y - t, w + t * 2, t, frame)
  rect(c, x - t, y + h, w + t * 2, t, frame)
  rect(c, x - t, y, t, h, frame)
  rect(c, x + w, y, t, h, frame)
  // Inner bevel and ink edges.
  rect(c, x - 1, y - 1, w + 2, 1, edge)
  rect(c, x - 1, y - 1, 1, h + 2, edge)
  rect(c, x - t - 1, y - t - 1, w + t * 2 + 2, 1, INK)
  rect(c, x - t - 1, y - t - 1, 1, h + t * 2 + 2, INK)
  rect(c, x + w + t, y - t - 1, 1, h + t * 2 + 2, INK)
  if (bars) {
    const mx = x + Math.floor(w / 2) - 1
    const my = y + Math.floor(h * 0.42)
    rect(c, mx - 1, y, 4, h, INK)
    rect(c, mx, y, 2, h, frame)
    rect(c, x, my - 1, w, 4, INK)
    rect(c, x, my, w, 2, frame)
    rect(c, mx, my, 2, 2, frame)
  }
  if (sill) {
    const sy = y + h + t - 1
    rect(c, x - t - sill.overhang - 1, sy - 1, w + (t + sill.overhang) * 2 + 2, 7, INK)
    rect(c, x - t - sill.overhang, sy, w + (t + sill.overhang) * 2, 5, sill.col)
    rect(c, x - t - sill.overhang, sy, w + (t + sill.overhang) * 2, 1, sill.hi)
  }
}

/** The glass itself: a faint sheen in two diagonal streaks. */
export function glassSheen(c: Ctx, r: Rect): void {
  c.save()
  c.beginPath()
  c.rect(r.x, r.y, r.w, r.h)
  c.clip()
  for (let i = 0; i < r.h + r.w; i += 1) {
    const k = mod(i, 46)
    if (k < 5 || (k > 8 && k < 10)) {
      const x0 = r.x + i
      for (let j = 0; j < r.h; j += 1) {
        if ((j + i) % 2 === 0) px(c, x0 - j, r.y + j, 'rgba(255,255,255,0.08)')
      }
    }
  }
  c.restore()
}

const BULBS = ['#ffd27a', '#ff9e9a', '#bfe6b0', '#ffe8a8']

/** A string of fairy lights sagging between two points. Returns bulb spots. */
export function fairyWire(c: Ctx, x0: number, x1: number, y: number, sag: number): [number, number][] {
  const pts: [number, number][] = []
  let prev: [number, number] | null = null
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0)
    const yy = Math.round(y + Math.sin(u * Math.PI) * sag)
    if (prev) line(c, prev[0], prev[1], x, yy, '#4a3a2e')
    prev = [x, yy]
    if ((x - x0) % 7 === 3) pts.push([x, yy + 1])
  }
  return pts
}

export function fairyBulbs(c: Ctx, pts: [number, number][], t: number, animated = true): void {
  pts.forEach(([x, y], i) => {
    const col = BULBS[i % BULBS.length]
    const tw = animated ? Math.sin(t * 1.6 + i * 1.7) : 1
    px(c, x, y, tw > -0.6 ? col : '#a07850')
    px(c, x, y + 1, tw > -0.6 ? col : '#a07850')
    if (tw > 0.5) {
      px(c, x - 1, y, 'rgba(255,220,150,0.35)')
      px(c, x + 1, y, 'rgba(255,220,150,0.35)')
      px(c, x, y + 2, 'rgba(255,220,150,0.35)')
    }
  })
}

/** Curling steam: puffs that rise, sway and thin out. */
export function steam(c: Ctx, x: number, y: number, t: number, n = 3, height = 16, seed = 0): void {
  for (let i = 0; i < n * 3; i++) {
    const period = 2.4 + hash(seed + i) * 1.2
    const p = mod(t / period + i / (n * 3), 1)
    const yy = y - p * height
    const xx = x + Math.sin(p * 5 + i * 2 + t * 0.8) * (1 + p * 2.5) + (i % n) - (n >> 1)
    const a = (1 - p) * 0.95
    if (a < 0.12) continue
    c.fillStyle = `rgba(255,250,240,${a.toFixed(2)})`
    c.fillRect(Math.round(xx), Math.round(yy), 1, p > 0.4 ? 2 : 1)
  }
}

/** Music notes drifting up from a radio. */
export function notes(c: Ctx, x: number, y: number, t: number): void {
  const art = getArt()
  for (let i = 0; i < 3; i++) {
    const p = mod(t / 3.2 + i / 3, 1)
    if (p > 0.85 && Math.floor(t * 8) % 2 === 0) continue
    draw(c, art.note, x + Math.round(Math.sin(p * 6 + i) * 3) + i * 3, y - Math.round(p * 20), i % 2 === 0)
  }
}

/** A potted pothos trailing over its pot. Leaves sway a pixel. */
export function pothos(c: Ctx, x: number, y: number, t: number, potCol = '#c4683e', potSh = '#8e4428'): void {
  // Vines first (behind the pot rim), then the pot, then front leaves.
  const vines: [number, number, number, number][] = [
    [-2, -4, -9, -16],
    [3, -5, 5, -22],
    [8, -4, 15, -14],
    [-1, 0, -6, 12],
    [10, 0, 16, 10],
  ]
  const leaf = (lx: number, ly: number, i: number) => {
    const sway = Math.round(Math.sin(t * 0.9 + i * 1.3) * 0.6)
    const L = Math.round(lx + sway)
    const Y = Math.round(ly)
    rect(c, L - 2, Y - 1, 5, 4, INK)
    rect(c, L - 1, Y - 2, 3, 6, INK)
    rect(c, L - 1, Y - 1, 3, 4, '#7f9459')
    rect(c, L - 1, Y, 1, 2, '#566a3c')
    px(c, L + 1, Y - 1, '#a6b872')
    px(c, L, Y + 3, '#7f9459')
  }
  let li = 0
  for (const [sx, sy, ex, ey] of vines) {
    const steps = 4
    for (let s = 0; s <= steps; s++) {
      const u = s / steps
      const lx = x + 6 + sx + (ex - sx) * u + Math.sin(u * 3 + li) * 2
      const ly = y + sy + (ey - sy) * u
      if (s > 0 && s < steps) line(c, x + 6 + sx + (ex - sx) * (u - 0.25), y + sy + (ey - sy) * (u - 0.25), lx, ly, '#566a3c')
      if (s > 0) leaf(lx, ly, li++)
    }
  }
  // Pot.
  rect(c, x - 1, y - 1, 15, 3, INK)
  rect(c, x, y, 13, 1, potCol)
  rect(c, x, y + 1, 13, 1, potSh)
  rect(c, x, y + 2, 13, 9, INK)
  rect(c, x + 1, y + 2, 11, 8, potCol)
  rect(c, x + 1, y + 2, 2, 8, '#e08a5a')
  rect(c, x + 9, y + 2, 3, 8, potSh)
  dither(c, x + 1, y + 6, 11, 1, potSh, 0.5)
}
