import { dither, disc, ellipse, hash, line, mix, mod, poly, px, rect, rng, type Ctx } from './core'
import { draw } from './sprite'
import { getArt } from './art'

/**
 * What you see through the window. The sound mixer picks the view:
 * city (default), rain, sea (Waves) and storm (Waves + Rain). The local
 * clock picks the light: day, dusk or night.
 */

export type View = 'city' | 'rain' | 'sea' | 'storm'
export type TimeOfDay = 'day' | 'dusk' | 'night'

export interface Outside {
  view: View
  tod: TimeOfDay
  /** Seconds, for motion. */
  t: number
  /** Lightning, 0..1. */
  flash: number
  /** Seed for this lightning strike's bolt shape. */
  bolt: number
}

const SKY: Record<View, Record<TimeOfDay, string[]>> = {
  city: {
    day: ['#9fd0e2', '#b7dee9', '#cde9ee', '#e4f2ee'],
    dusk: ['#5d4b7c', '#9e5d7f', '#df8670', '#f6b97c'],
    night: ['#17173a', '#202150', '#2b2b5e', '#3b376c'],
  },
  sea: {
    day: ['#8ec7de', '#a9d7e6', '#c2e3ec', '#dcefee'],
    dusk: ['#5d4b7c', '#9e5d7f', '#df8670', '#f6b97c'],
    night: ['#17173a', '#202150', '#2b2b5e', '#3b376c'],
  },
  rain: {
    day: ['#8d97a4', '#9ea7b2', '#afb7bf', '#c1c7cc'],
    dusk: ['#55506a', '#6b6178', '#837486', '#998893'],
    night: ['#1b1d2c', '#232737', '#2b3042', '#353a4c'],
  },
  storm: {
    day: ['#3a3f52', '#454b5e', '#50566a', '#5c6276'],
    dusk: ['#2e2a40', '#3a344c', '#463e56', '#544a62'],
    night: ['#121420', '#181b2a', '#1e2234', '#262a3e'],
  },
}

const CITY: Record<'clear' | 'wet', Record<TimeOfDay, { far: string; mid: string; near: string; win: string; lit: number }>> = {
  clear: {
    day: { far: '#cfa9ab', mid: '#b4808a', near: '#93606b', win: '#ecd5c6', lit: 0 },
    dusk: { far: '#a36d86', mid: '#7d4d6b', near: '#5c3552', win: '#ffcf7a', lit: 0.35 },
    night: { far: '#2f2d55', mid: '#262447', near: '#1c1a36', win: '#ffd27a', lit: 0.45 },
  },
  wet: {
    day: { far: '#a9abb5', mid: '#8e8f9c', near: '#707080', win: '#d9dbe0', lit: 0.1 },
    dusk: { far: '#6f6578', mid: '#5a4f66', near: '#463c54', win: '#ffc978', lit: 0.4 },
    night: { far: '#2a2c40', mid: '#222436', near: '#1a1b2c', win: '#ffcf7a', lit: 0.5 },
  },
}

const WATER: Record<TimeOfDay, { bands: string[]; crest: string; glint: string }> = {
  day: { bands: ['#6db0c6', '#5a9db8', '#4a89a8', '#3d7798'], crest: '#d4eef2', glint: '#ffffff' },
  dusk: { bands: ['#a0688a', '#7f527c', '#64416e', '#4e3460'], crest: '#f5b989', glint: '#ffe0a0' },
  night: { bands: ['#232a52', '#1d2347', '#181d3d', '#131833'], crest: '#5d6aa6', glint: '#f4ecd0' },
}
const STORM_WATER = { bands: ['#2e3a4c', '#273244', '#202a3a', '#1a2230'], crest: '#6f8296', glint: '#e6eef4' }

function bands(c: Ctx, x: number, y: number, w: number, h: number, cols: string[]): void {
  const n = cols.length
  for (let i = 0; i < n; i++) {
    const y0 = y + Math.round((h * i) / n)
    const y1 = y + Math.round((h * (i + 1)) / n)
    rect(c, x, y0, w, y1 - y0, cols[i])
    // Dithered seam into the next band, so the gradient feels painted.
    if (i < n - 1) {
      dither(c, x, y1 - 2, w, 1, cols[i + 1], 0.25)
      dither(c, x, y1 - 1, w, 1, cols[i + 1], 0.5)
    }
  }
}

interface Building {
  x: number
  w: number
  h: number
  roof: number
  seed: number
}

const skylineCache = new Map<string, Building[]>()

function skyline(width: number, layer: number, minH: number, maxH: number): Building[] {
  const key = `${width}|${layer}`
  let out = skylineCache.get(key)
  if (out) return out
  out = []
  const r = rng(1013 + layer * 77)
  let x = -4 - Math.floor(r() * 6)
  while (x < width + 4) {
    const w = 7 + Math.floor(r() * (layer === 2 ? 14 : 10))
    out.push({ x, w, h: minH + Math.floor(r() * (maxH - minH)), roof: Math.floor(r() * 6), seed: Math.floor(r() * 1e6) })
    x += w + (r() < 0.3 ? 1 + Math.floor(r() * 3) : 0)
  }
  skylineCache.set(key, out)
  return out
}

function drawBuildings(
  c: Ctx,
  ox: number,
  base: number,
  list: Building[],
  col: string,
  win: string | null,
  lit: number,
  litCol: string,
  t: number,
): void {
  for (const b of list) {
    const top = base - b.h
    rect(c, ox + b.x, top, b.w, b.h + 1, col)
    // Roof furniture: gables, a clock tower, water tanks, antennas.
    const mx = ox + b.x + Math.floor(b.w / 2)
    if (b.roof === 0) {
      for (let i = 0; i < Math.ceil(b.w / 2); i++) rect(c, ox + b.x + i, top - i, b.w - i * 2, 1, col)
    } else if (b.roof === 1 && b.w > 8) {
      rect(c, mx - 2, top - 6, 5, 6, col)
      for (let i = 0; i < 3; i++) rect(c, mx - 2 + i, top - 7 - i, 5 - i * 2, 1, col)
      if (win) {
        disc(c, mx, top - 3, 1, win)
        px(c, mx, top - 3, col)
      }
    } else if (b.roof === 2) {
      rect(c, mx - 2, top - 4, 4, 3, col)
      rect(c, mx - 2, top - 1, 1, 1, col)
      rect(c, mx + 1, top - 1, 1, 1, col)
    } else if (b.roof === 3) {
      rect(c, mx, top - 5, 1, 5, col)
    } else if (b.roof === 4) {
      rect(c, ox + b.x + 1, top - 2, b.w - 2, 2, col)
    }
    if (!win) continue
    // Windows on a grid; some lit at dusk and night, a few switching slowly.
    for (let wy = top + 2; wy < base - 1; wy += 3) {
      for (let wx = ox + b.x + 1; wx < ox + b.x + b.w - 1; wx += 2) {
        const k = b.seed + wx * 13 + wy * 7
        if (lit > 0) {
          const flick = Math.floor(t / 23 + hash(k) * 9)
          if (hash(k + flick * 101) < lit) px(c, wx, wy, litCol)
        } else if (hash(k) < 0.55) {
          px(c, wx, wy, win)
        }
      }
    }
  }
}

function clouds(c: Ctx, x: number, y: number, w: number, h: number, t: number, col: string, shade: string, n: number, speed: number, big = 1): void {
  for (let i = 0; i < n; i++) {
    const r = hash(i * 31 + 7)
    const span = w + 50
    const cx = x + mod(r * span + t * speed * (0.6 + hash(i) * 0.6), span) - 25
    const cy = y + 4 + Math.floor(hash(i * 5 + 3) * h * 0.4)
    const s = (3 + Math.floor(hash(i * 11) * 3)) * big
    ellipse(c, cx, cy + 1, s * 2.2, s * 0.9, shade)
    ellipse(c, cx, cy, s * 2, s * 0.8, col)
    disc(c, cx - s * 0.8, cy - s * 0.4, s * 0.9, col)
    disc(c, cx + s * 0.5, cy - s * 0.6, s * 1.1, col)
  }
}

function stars(c: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  for (let i = 0; i < Math.floor((w * h) / 90); i++) {
    const sx = x + Math.floor(hash(i * 3 + 1) * w)
    const sy = y + Math.floor(hash(i * 3 + 2) * h)
    const tw = Math.sin(t * (0.8 + hash(i) * 1.5) + i)
    if (tw > -0.3) px(c, sx, sy, tw > 0.7 ? '#fff6dc' : '#a9a6d6')
  }
}

function rain(c: Ctx, x: number, y: number, w: number, h: number, t: number, n: number, col: string, slant: number, speed: number): void {
  c.fillStyle = col
  for (let i = 0; i < n; i++) {
    const vy = speed * (0.8 + hash(i * 7) * 0.4)
    const yy = mod(hash(i * 3 + 1) * (h + 8) + t * vy, h + 8) - 4
    const xx = mod(hash(i * 3 + 2) * (w + 20) + yy * slant, w + 20) - 10
    const len = 3 + Math.floor(hash(i) * 2)
    for (let k = 0; k < len; k++) c.fillRect(Math.round(x + xx - k * slant), Math.round(y + yy - k), 1, 1)
  }
}

function birds(c: Ctx, x: number, y: number, w: number, h: number, t: number, col: string): void {
  const period = 26
  const cyc = Math.floor(t / period)
  const p = (t % period) / 9
  if (p > 1) return
  const by = y + 4 + Math.floor(hash(cyc) * h * 0.3)
  for (let i = 0; i < 3; i++) {
    const bx = x - 6 + p * (w + 12) - i * 5
    const yy = by + (i % 2) * 2
    const up = Math.floor(t * 4 + i) % 2 === 0
    px(c, bx, yy, col)
    px(c, bx - 1, yy - (up ? 1 : 0), col)
    px(c, bx + 1, yy - (up ? 1 : 0), col)
  }
}

function lighthouse(c: Ctx, x: number, horizon: number, h: number, tod: TimeOfDay, t: number, storm: boolean): void {
  // Sized to the view so it reads clearly through the window.
  const k = Math.max(1, Math.round(h / 55))
  const rock = storm ? '#1c2230' : tod === 'night' ? '#1a1c36' : tod === 'dusk' ? '#4c3050' : '#5b6b5e'
  ellipse(c, x, horizon, 10 * k, 2 * k, rock)
  ellipse(c, x - 3 * k, horizon - k, 5 * k, 2 * k, rock)
  const body = storm || tod === 'night' ? '#d8d0c4' : '#f2ece0'
  // Tapered tower with red bands.
  for (let i = 0; i < 14 * k; i++) {
    const half = Math.round((2.6 - (i / (14 * k)) * 0.8) * k)
    const band = Math.floor(i / (3 * k)) % 2 === 1
    rect(c, x - half, horizon - 1 - i, half * 2, 1, band ? '#c0452f' : body)
  }
  const top = horizon - 14 * k
  rect(c, x - 3 * k, top - k, 6 * k, k, '#3a2a30')
  rect(c, x - 2 * k, top - 4 * k, 4 * k, 3 * k, '#3a2a30')
  rect(c, x - k, top - 6 * k, 2 * k, 2 * k, '#c0452f')
  const on = tod !== 'day' || storm
  rect(c, x - k, top - 3 * k, 2 * k, k * 2 - 1, on ? '#fff3b8' : '#a8b4bc')
  if (on) {
    // A soft beam sweeping slowly across the water.
    const a = Math.sin(t * 0.7)
    const len = 70 * k
    const ly = top - 2 * k
    const spread = 6 * k * (0.4 + Math.abs(a) * 0.6)
    const prev = c.globalAlpha
    c.globalAlpha = storm ? 0.32 : 0.22
    poly(c, [[x, ly - k], [x + a * len, ly - spread], [x + a * len, ly + spread], [x, ly + k]], '#fff3b8')
    c.globalAlpha = prev
    disc(c, x, ly, k + 1, '#fff8d8')
  }
}

function sea(c: Ctx, x: number, y: number, w: number, h: number, o: Outside, storm: boolean): void {
  const horizon = y + Math.round(h * 0.52)
  const water = storm ? STORM_WATER : WATER[o.tod]
  const wh = y + h - horizon
  bands(c, x, horizon, w, wh, water.bands)

  // Sun / moon low over the water and its broken reflection.
  if (!storm) {
    const sx = x + Math.round(w * 0.32)
    if (o.tod === 'dusk') {
      disc(c, sx, horizon - 3, 8, '#ffb070')
      disc(c, sx, horizon - 3, 6, '#ffd890')
      rect(c, sx - 9, horizon, 19, 4, water.bands[0])
    }
    for (let i = 1; i < wh; i += 2) {
      const width = Math.max(1, 7 - Math.floor(i / 3)) + (Math.floor(o.t * 3 + i) % 3)
      const off = Math.round(Math.sin(o.t * 2 + i) * 1.5)
      if (o.tod !== 'day' || i < 8) rect(c, sx - width + off, horizon + i, width * 2, 1, water.glint)
    }
  }

  // Wave crests: short dashes that drift sideways, faster up close.
  for (let row = 1; row < wh; row += storm ? 3 : 2) {
    const depth = row / wh
    const speed = (storm ? 10 : 3) * (0.3 + depth)
    const gap = Math.round((storm ? 18 : 14) - depth * 6)
    const len = 1 + Math.round(depth * (storm ? 6 : 4))
    const shift = o.t * speed * (row % 4 === 1 ? 1 : -0.6)
    for (let k = -1; k < w / gap + 1; k++) {
      const hx = hash(row * 97 + k)
      const xx = x + mod(k * gap + hx * gap + shift, w + gap) - gap / 2
      const bob = storm ? Math.round(Math.sin(o.t * 2 + k + row) * 1) : 0
      rect(c, xx, horizon + row + bob, len, 1, water.crest)
      if (storm && depth > 0.3 && hx > 0.7) rect(c, xx + 1, horizon + row + bob - 1, len - 2, 1, '#dfe8ee')
    }
  }

  lighthouse(c, x + Math.round(w * 0.64), horizon, h, o.tod, o.t, storm)

  // A little boat riding the swell (stays home in a storm).
  if (!storm) {
    const art = getArt()
    const span = w + 30
    const bx = x + mod(o.t * 1.2 + w * 0.5, span) - 15
    const by = horizon + 3 + Math.round(Math.sin(o.t * 1.4) * 1)
    draw(c, art.boat, bx, by - 6)
  }
}

export function drawOutside(c: Ctx, x: number, y: number, w: number, h: number, o: Outside): void {
  const atSea = o.view === 'sea' || o.view === 'storm'
  const wet = o.view === 'rain' || o.view === 'storm'
  let sky = SKY[o.view][o.tod]
  if (o.flash > 0.05) sky = sky.map((s) => mix(s, '#e8ecff', o.flash * 0.75))
  bands(c, x, y, w, h, sky)

  if (o.tod === 'night' && !wet) stars(c, x, y, w, h * 0.5, o.t)
  if (o.tod === 'night' && !wet) {
    disc(c, x + w - 14, y + 10, 4, '#f6eed2')
    px(c, x + w - 15, y + 9, '#ddd2b0')
    px(c, x + w - 13, y + 11, '#ddd2b0')
  }
  if (o.tod === 'day' && !wet) {
    disc(c, x + 12, y + 9, 5, '#fff6d8')
  }

  if (!wet) {
    const cloud = o.tod === 'day' ? '#fbf8f0' : o.tod === 'dusk' ? '#f3b5a0' : '#3b3a6a'
    const shade = o.tod === 'day' ? '#dfe8ea' : o.tod === 'dusk' ? '#c47a86' : '#2c2b58'
    clouds(c, x, y, w, h, o.t, cloud, shade, Math.max(2, Math.round(w / 40)), 0.8)
  } else {
    const heavy = o.view === 'storm'
    const top = SKY[o.view][o.tod][0]
    clouds(c, x, y - 6, w, h * 0.6, o.t, mix(top, '#ffffff', heavy ? 0.06 : 0.12), mix(top, '#000000', 0.15), Math.round(w / 18), heavy ? 3 : 1, 1.6)
  }

  if (atSea) {
    sea(c, x, y, w, h, o, o.view === 'storm')
  } else {
    const pal = CITY[wet ? 'wet' : 'clear'][o.tod]
    const base = y + h
    drawBuildings(c, x, base - Math.round(h * 0.2), skyline(w, 0, Math.round(h * 0.2), Math.round(h * 0.45)), pal.far, null, 0, pal.win, o.t)
    drawBuildings(c, x, base - Math.round(h * 0.08), skyline(w, 1, Math.round(h * 0.18), Math.round(h * 0.38)), pal.mid, pal.win, pal.lit * 0.7, pal.win, o.t)
    drawBuildings(c, x, base, skyline(w, 2, Math.round(h * 0.12), Math.round(h * 0.3)), pal.near, pal.win, pal.lit, pal.win, o.t)
    if (o.tod !== 'night' && !wet) birds(c, x, y, w, h, o.t, o.tod === 'day' ? '#5a4a5a' : '#3a2a40')
  }

  if (wet) {
    const heavy = o.view === 'storm'
    rain(c, x, y, w, h, o.t, Math.round((w * h) / (heavy ? 70 : 110)), heavy ? 'rgba(190,204,222,0.55)' : 'rgba(190,205,225,0.5)', heavy ? 0.35 : 0.2, heavy ? 120 : 70)
  }

  // Lightning: a jagged bolt for the first instants of a flash.
  if (o.view === 'storm' && o.flash > 0.5) {
    const r = rng(o.bolt)
    let bx = x + w * (0.2 + r() * 0.6)
    let by = y
    const end = y + h * (0.45 + r() * 0.1)
    while (by < end) {
      const nx = bx + (r() - 0.5) * 8
      const ny = by + 2 + r() * 4
      line(c, bx, by, nx, ny, '#ffffff')
      if (r() < 0.2) line(c, nx, ny, nx + (r() - 0.5) * 10, ny + 4 + r() * 4, '#dfe6ff')
      bx = nx
      by = ny
    }
  }
}

/** Droplets on the glass: beads that slide down now and then. */
export function glassDrops(c: Ctx, x: number, y: number, w: number, h: number, t: number, heavy: boolean): void {
  const n = Math.round((w * h) / (heavy ? 60 : 110))
  for (let i = 0; i < n; i++) {
    const dx = x + Math.floor(hash(i * 5 + 1) * w)
    const period = 4 + hash(i * 5 + 2) * 9
    const phase = mod(t / period + hash(i), 1)
    const start = hash(i * 5 + 3) * h * 0.7
    // Rest a while, then slide.
    const slide = phase < 0.6 ? 0 : ((phase - 0.6) / 0.4) ** 2 * h
    const dy = y + Math.floor(start + slide)
    if (dy >= y + h - 1) continue
    px(c, dx, dy, 'rgba(235,245,255,0.75)')
    px(c, dx, dy + 1, 'rgba(160,180,200,0.6)')
    if (slide > 2) px(c, dx, dy - 2, 'rgba(235,245,255,0.3)')
  }
}
