import type { Ctx } from './core'

/**
 * Sprites are hand-drawn as text: one character per pixel, '.' or ' ' for
 * transparent. Compiling adds a one-pixel dark outline around the
 * silhouette (the chunky ink line that pixel illustrations have), and a
 * mirrored copy for facing the other way.
 */

export const INK = '#3a1d22'

export interface Sprite {
  w: number
  h: number
  /** Includes a 1px border for the outline; draw at (x - pad, y - pad). */
  img: HTMLCanvasElement
  flipped: HTMLCanvasElement
  pad: number
}

export type Palette = Record<string, string>

export function sprite(rows: string[], pal: Palette, ink: string | null = INK): Sprite {
  const h = rows.length
  const w = Math.max(...rows.map((r) => r.length))
  const pad = ink ? 1 : 0
  const W = w + pad * 2
  const H = h + pad * 2
  const filled = (x: number, y: number) => {
    const ch = rows[y]?.[x]
    return ch !== undefined && ch !== '.' && ch !== ' '
  }

  const img = document.createElement('canvas')
  img.width = W
  img.height = H
  const g = img.getContext('2d')!
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!filled(x, y)) continue
      const ch = rows[y][x]
      const col = ch === 'o' ? (ink ?? INK) : pal[ch]
      if (!col) continue
      g.fillStyle = col
      g.fillRect(x + pad, y + pad, 1, 1)
    }
  }
  if (ink) {
    g.fillStyle = ink
    for (let y = -1; y <= h; y++) {
      for (let x = -1; x <= w; x++) {
        if (filled(x, y)) continue
        if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
          g.fillRect(x + pad, y + pad, 1, 1)
        }
      }
    }
  }

  const flipped = document.createElement('canvas')
  flipped.width = W
  flipped.height = H
  const f = flipped.getContext('2d')!
  f.translate(W, 0)
  f.scale(-1, 1)
  f.drawImage(img, 0, 0)

  return { w, h, img, flipped, pad }
}

export function draw(c: Ctx, s: Sprite, x: number, y: number, flip = false): void {
  c.drawImage(flip ? s.flipped : s.img, Math.round(x) - s.pad, Math.round(y) - s.pad)
}
