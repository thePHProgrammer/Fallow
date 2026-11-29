import { dither, disc, ellipse, line, poly, px, rect, outline, type Ctx } from './core'
import { INK, draw } from './sprite'
import { C, getArt } from './art'
import { glassDrops } from './outside'
import { fairyBulbs, fairyWire, glassSheen, layoutFor, notes, pothos, steam, windowFrame } from './props'
import type { Bird } from './bird'
import type { Drawn, Layout, Light, Place } from './types'

/**
 * Study: a girl in a green hoodie and headphones, chin on her fist,
 * writing at a desk under a big window. A red desk lamp, a pothos, tea,
 * a radio on a pile of books, fairy lights, and the bird on the sill.
 */

const SW = 232
const SH = 150
const DESK = 104 // desk top surface (set coords)
const WALL = '#e0b48c'
const WALL_SH = '#d3a37c'

function lamp(c: Ctx, X: number, Y: number, lit: boolean): void {
  // Base.
  ellipse(c, X, Y + 1, 8, 3, INK)
  ellipse(c, X, Y, 7, 2, C.lampSh)
  ellipse(c, X, Y - 1, 6, 2, C.lamp)
  rect(c, X - 3, Y - 2, 3, 1, C.lampHi)
  // Arm: two struts and a hinge.
  for (const [ax, ay, bx, by] of [
    [X, Y - 2, X + 5, Y - 30],
    [X + 5, Y - 30, X + 19, Y - 40],
  ]) {
    line(c, ax - 1, ay, bx - 1, by, INK)
    line(c, ax + 2, ay, bx + 2, by, INK)
    line(c, ax, ay, bx, by, C.lampSh)
    line(c, ax + 1, ay, bx + 1, by, C.lamp)
  }
  disc(c, X + 5, Y - 30, 2, INK)
  disc(c, X + 5, Y - 30, 1, C.lampHi)
  // Shade: a big cone tipped toward the notebook.
  const hx = X + 20
  const hy = Y - 42
  const shade: [number, number][] = [
    [hx - 5, hy - 2],
    [hx, hy - 6],
    [hx + 20, hy + 8],
    [hx + 8, hy + 20],
  ]
  poly(c, shade, C.lamp)
  poly(
    c,
    [
      [hx + 6, hy - 4],
      [hx + 2, hy - 9],
      [hx + 19, hy + 9],
      [hx + 15, hy + 12],
    ],
    C.lampSh,
  )
  line(c, hx - 3, hy - 3, hx + 9, hy + 13, C.lampHi)
  line(c, hx - 2, hy - 4, hx + 1, hy, C.lampSpec)
  outline(c, shade, INK)
  // Mouth of the shade and the bulb.
  line(c, hx + 9, hy + 18, hx + 18, hy + 9, INK)
  line(c, hx + 10, hy + 17, hx + 17, hy + 10, lit ? C.bulb : '#d8c890')
  line(c, hx + 11, hy + 17, hx + 17, hy + 11, lit ? '#fffbe0' : '#c8b880')
  // Back cap.
  disc(c, hx - 4, hy - 4, 2, INK)
  disc(c, hx - 4, hy - 4, 1, C.lampSh)
}

function books(c: Ctx, X: number, Y: number): void {
  const stack: [number, number, string, string][] = [
    [0, 30, '#6d7f9c', '#4e5f7c'],
    [2, 26, '#c07a52', '#934f32'],
    [-1, 29, '#e6d3a4', '#bca877'],
    [3, 24, '#7f9459', '#566a3c'],
  ]
  let y = Y
  for (const [dx, w, col, sh] of stack) {
    y -= 5
    rect(c, X + dx - 1, y - 1, w + 2, 7, INK)
    rect(c, X + dx, y, w, 5, col)
    rect(c, X + dx, y + 4, w, 1, sh)
    rect(c, X + dx + w - 4, y, 1, 5, sh)
    rect(c, X + dx + 2, y + 2, 6, 1, sh)
  }
}

function notebook(c: Ctx, X: number, Y: number, t: number, animated: boolean): void {
  // Open notebook seen from above at an angle.
  const pageL: [number, number][] = [
    [X, Y + 1],
    [X + 17, Y - 1],
    [X + 18, Y + 6],
    [X - 2, Y + 8],
  ]
  const pageR: [number, number][] = [
    [X + 17, Y - 1],
    [X + 35, Y],
    [X + 37, Y + 7],
    [X + 18, Y + 6],
  ]
  poly(c, [[X - 3, Y + 2], [X + 36, Y + 1], [X + 38, Y + 9], [X - 3, Y + 10]], '#8a4a32')
  poly(c, pageL, C.paper)
  poly(c, pageR, C.paper)
  outline(c, pageL, INK)
  outline(c, pageR, INK)
  line(c, X + 17, Y - 1, X + 18, Y + 6, C.paperSh)
  // Written lines grow as she writes.
  const written = animated ? Math.floor(t / 5) % 6 : 3
  for (let i = 0; i < 3; i++) {
    line(c, X + 2, Y + 2 + i * 2, X + 14, Y + 1 + i * 2, '#9a8a78')
  }
  for (let i = 0; i < Math.min(3, written); i++) {
    const len = i === written - 1 ? 6 + ((t * 2) % 8) : 14
    line(c, X + 20, Y + 1 + i * 2, X + 20 + Math.round(len), Y + 1 + i * 2, '#6a5a6a')
  }
}

function wallFrame(c: Ctx, X: number, Y: number, t: number): void {
  // A little framed print: hills and a sun.
  rect(c, X - 1, Y - 1, 22, 18, INK)
  rect(c, X, Y, 20, 16, '#c99a5e')
  rect(c, X + 2, Y + 2, 16, 12, '#f2e4c4')
  disc(c, X + 13, Y + 6, 2, '#ec8a6a')
  poly(c, [[X + 2, Y + 14], [X + 8, Y + 7], [X + 13, Y + 14]], '#8aa070')
  poly(c, [[X + 8, Y + 14], [X + 14, Y + 9], [X + 18, Y + 14]], '#6a8058')
  void t
}

function shelf(c: Ctx, X: number, Y: number, w: number, t: number): Light[] {
  rect(c, X - 1, Y - 1, w + 2, 5, INK)
  rect(c, X, Y, w, 3, C.woodHi)
  rect(c, X, Y + 2, w, 1, C.wood)
  rect(c, X + 4, Y + 4, 2, 4, INK)
  rect(c, X + w - 6, Y + 4, 2, 4, INK)
  // A cactus.
  rect(c, X + 4, Y - 5, 8, 6, INK)
  rect(c, X + 5, Y - 4, 6, 4, '#c4683e')
  rect(c, X + 6, Y - 12, 4, 8, INK)
  rect(c, X + 7, Y - 11, 2, 7, '#7f9459')
  rect(c, X + 4, Y - 10, 2, 4, INK)
  px(c, X + 5, Y - 9, '#7f9459')
  // Two little books leaning.
  rect(c, X + 16, Y - 11, 5, 11, INK)
  rect(c, X + 17, Y - 10, 3, 10, '#b85a5d')
  rect(c, X + 21, Y - 10, 5, 10, INK)
  rect(c, X + 22, Y - 9, 3, 9, '#e6d3a4')
  // A candle in a jar.
  rect(c, X + 32, Y - 7, 7, 7, INK)
  rect(c, X + 33, Y - 6, 5, 6, '#f0d8b0')
  rect(c, X + 33, Y - 6, 5, 1, '#d8b880')
  const fl = Math.floor(t * 7) % 3
  px(c, X + 35, Y - 8 - (fl === 0 ? 1 : 0), '#ffb347')
  px(c, X + 35, Y - 7, '#fff0b0')
  // A small round wall clock above the shelf.
  return [{ x: X + 35, y: Y - 7, r: 8, col: '#ffb347', strength: 0.5 }]
}

function wallClock(c: Ctx, X: number, Y: number): void {
  const now = new Date()
  disc(c, X, Y, 6, INK)
  disc(c, X, Y, 5, '#f4ecd6')
  disc(c, X, Y, 0, INK)
  const h = ((now.getHours() % 12) + now.getMinutes() / 60) / 12
  const m = now.getMinutes() / 60
  line(c, X, Y, X + Math.round(Math.sin(h * Math.PI * 2) * 2.5), Y - Math.round(Math.cos(h * Math.PI * 2) * 2.5), INK)
  line(c, X, Y, X + Math.round(Math.sin(m * Math.PI * 2) * 4), Y - Math.round(Math.cos(m * Math.PI * 2) * 4), '#b85a5d')
}

function curtain(c: Ctx, x: number, top: number, bottom: number, side: -1 | 1): void {
  const w = 14
  const tie = Math.round(top + (bottom - top) * 0.62)
  const inner = side === -1 ? x + w : x
  const outer = side === -1 ? x : x + w
  const pinch = side === -1 ? x + 3 : x + w - 3
  const pts: [number, number][] = [
    [outer, top],
    [inner, top],
    [pinch + (inner - pinch) * 0.4, tie],
    [inner + (side === -1 ? -2 : 2), bottom],
    [outer, bottom],
  ]
  poly(c, pts, '#d9a441')
  // Folds.
  for (let i = 0; i < 3; i++) {
    const fx = outer + (side === -1 ? 3 + i * 3 : -3 - i * 3)
    line(c, fx, top + 1, pinch + (side === -1 ? i : -i), tie, '#b07a2a')
    line(c, pinch + (side === -1 ? i : -i), tie + 2, fx + (side === -1 ? 1 : -1), bottom - 1, '#b07a2a')
  }
  outline(c, pts, INK)
  // Tie-back.
  rect(c, pinch - 3, tie - 1, 7, 3, INK)
  rect(c, pinch - 2, tie, 5, 1, '#b85a5d')
}

function girl(c: Ctx, X: number, Y: number, t: number, animated: boolean): void {
  const art = getArt()
  // Breathing: shoulders and head settle a pixel every few seconds.
  const breath = animated && Math.sin(t * 1.9) > 0.35 ? 1 : 0
  draw(c, art.torsoStudy, X - 2, Y + 18 + breath)
  const blink = animated && t % 5.1 < 0.16
  draw(c, blink ? art.headBlink : art.head, X, Y + breath)
}

const place: Place = {
  SW,
  SH,
  shade: { day: null, dusk: '#f4cdb4', night: '#8a7aa6' },
  layout: layoutFor(SW, SH, DESK, 128),
  perch: (L) => ({ x0: L.ox + 46, x1: L.ox + 128, y: windowRect(L).y + windowRect(L).h + 3 }),
  draw(c, L, f, bird: Bird): Drawn {
    const art = getArt()
    const { ox, oy, W, H } = L
    const animated = f.animated
    const lights: Light[] = []

    // Wall, with a faint wallpaper stripe.
    rect(c, 0, 0, W, H, WALL)
    for (let x = ((ox % 12) + 12) % 12; x < W; x += 12) dither(c, x, 0, 1, H, WALL_SH, 0.5)
    for (let x = ((ox % 12) + 12) % 12 + 6; x < W; x += 12) dither(c, x, 0, 1, H, '#e8c49e', 0.3)

    // Window.
    const win = windowRect(L)
    c.clearRect(win.x, win.y, win.w, win.h)
    glassSheen(c, win)
    windowFrame(c, win, '#7d7c4a', '#d8893a', { col: '#c8763f', hi: '#e2a066', overhang: 4 })

    // Curtain rod and curtains.
    const rodY = win.y - 9
    rect(c, win.x - 22, rodY - 1, win.w + 44, 4, INK)
    rect(c, win.x - 21, rodY, win.w + 42, 2, '#c08a3a')
    disc(c, win.x - 22, rodY + 1, 2, '#c08a3a')
    disc(c, win.x + win.w + 22, rodY + 1, 2, '#c08a3a')
    curtain(c, win.x - 18, rodY + 2, win.y + win.h + 2, -1)
    curtain(c, win.x + win.w + 4, rodY + 2, win.y + win.h + 2, 1)
    const bulbs = fairyWire(c, win.x - 2, win.x + win.w + 2, rodY + 3, 7)

    // Shelf, print and clock on the right wall.
    const shelfY = Math.max(oy + 26, win.y + 14)
    lights.push(...shelf(c, ox + 158, shelfY, 52, f.t))
    wallClock(c, ox + 186, shelfY - 24)
    wallFrame(c, ox + 196, oy + 46, f.t)

    // Hanging plant on the far left.
    line(c, ox + 10, 0, ox + 10, win.y + 6, '#6a5040')
    pothos(c, ox + 4, win.y + 6, f.t, '#e6d3a4', '#bca877')

    // The girl sits behind the desk.
    const gx = ox + 154
    const gy = oy + 52
    girl(c, gx, gy, f.t, animated)
    draw(c, art.chinHand, gx + 1, gy + 17)

    // Desk: top surface and front.
    const dy = oy + DESK
    rect(c, 0, dy - 1, W, 1, INK)
    rect(c, 0, dy, W, 7, C.wood)
    rect(c, 0, dy, W, 1, C.woodHi)
    dither(c, 0, dy + 5, W, 2, C.woodSh, 0.5)
    rect(c, 0, dy + 7, W, 1, INK)
    rect(c, 0, dy + 8, W, H - dy, C.woodSh)
    dither(c, 0, dy + 8, W, 2, '#5e2a1a', 0.5)
    // A drawer under the girl.
    rect(c, ox + 146, dy + 13, 48, 16, INK)
    rect(c, ox + 147, dy + 14, 46, 14, '#8a4426')
    rect(c, ox + 166, dy + 19, 6, 3, INK)
    rect(c, ox + 167, dy + 20, 4, 1, '#d8a060')
    for (let x = 6; x < W; x += 23) dither(c, x, dy + 2, 9, 1, C.woodSh, 0.5)

    // Desk things.
    pothos(c, ox + 10, dy - 10, f.t)
    lamp(c, ox + 40, dy + 1, true)
    const mugX = ox + 88
    draw(c, art.mug, mugX, dy - 6)
    notebook(c, ox + 104, dy + 0, f.t, animated)
    // Writing arm along the desk and the hand with a pencil.
    const wob = animated ? Math.floor(f.t * 3) % 3 : 1
    const hop = animated ? Math.floor(f.t * 7) % 2 : 0
    const arm: [number, number][] = [[ox + 131, dy - 2], [ox + 156, dy - 10], [ox + 158, dy - 2], [ox + 134, dy + 3]]
    poly(c, arm, C.hood)
    outline(c, arm, INK)
    line(c, ox + 133, dy, ox + 155, dy - 7, C.hoodHi)
    const hx = ox + 124 + wob
    const hy = dy - 4 - hop
    line(c, hx - 2, hy + 6, hx + 3, hy - 1, INK)
    line(c, hx - 1, hy + 6, hx + 4, hy - 1, '#f2c14e')
    px(c, hx - 2, hy + 7, INK)
    draw(c, art.writeHand, hx, hy)
    books(c, ox + 198, dy + 1)
    const radio = f.radioOn ? art.radioLit : art.radio
    draw(c, radio, ox + 205, dy - 29)
    if (f.radioOn) lights.push({ x: ox + 212, y: dy - 24, r: 9, col: '#ffd27a', strength: 0.5 })

    bird.draw(c, f.t)

    // Lamp pool on the desk and the page; a halo round the bulb.
    const lampOn = true
    if (lampOn) {
      const strength = f.tod === 'day' ? 0.35 : f.tod === 'dusk' ? 0.75 : 1
      lights.push({ x: ox + 86, y: dy + 2, r: 44, col: '#ffcf80', strength, squash: 0.35 })
      lights.push({ x: ox + 74, y: dy - 30, r: 22, col: '#ffd890', strength: strength * 0.8 })
    }
    for (const [bx, by] of bulbs) lights.push({ x: bx, y: by, r: 4, col: '#ffcf80', strength: f.tod === 'day' ? 0.2 : 0.55 })

    return {
      windows: [win],
      lights,
      after: (g) => {
        if (f.view === 'rain' || f.view === 'storm') glassDrops(g, win.x, win.y, win.w, win.h, f.t, f.view === 'storm')
        fairyBulbs(g, bulbs, f.t, animated)
        steam(g, mugX + 4, dy - 8, f.t, 3, 18, 1)
        if (f.radioOn && animated) notes(g, ox + 208, dy - 32, f.t)
      },
    }
  },
}

function windowRect(L: Layout) {
  const { ox, oy } = L
  const bottom = oy + 84
  // Taller windows when there's extra wall above (portrait, tall screens).
  const top = Math.max(18, Math.min(oy + 16, bottom - 150))
  return { x: ox + 32, y: top, w: 100, h: bottom - top }
}

export default place
