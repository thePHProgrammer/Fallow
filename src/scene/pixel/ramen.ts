import { dither, disc, ellipse, hash, line, poly, px, rect, outline, type Ctx } from './core'
import { INK, draw } from './sprite'
import { C, getArt } from './art'
import { glassDrops } from './outside'
import { glassSheen, layoutFor, notes, steam, windowFrame } from './props'
import type { Bird } from './bird'
import type { Drawn, Light, Place } from './types'

/**
 * Ramen shop: a little counter bar late in the day. The chef stirs a big
 * steaming pot, paper lanterns sway, a lucky cat waves from the shelf,
 * and the girl in the green hoodie lifts noodles from her bowl. The bird
 * waits on the counter. The window behind the noren shows the street.
 */

const SW = 232
const SH = 150
const COUNTER = 108

const PLANK = '#7e4a30'
const PLANK_SH = '#643822'

function lantern(c: Ctx, x: number, y: number, t: number, animated: boolean): void {
  const sway = animated ? Math.round(Math.sin(t * 0.9 + x) * 1) : 0
  const X = x + sway
  line(c, x, y - 10, X, y - 7, '#3a2a22')
  rect(c, X - 3, y - 8, 7, 3, INK)
  rect(c, X - 2, y - 7, 5, 1, '#2a1a1c')
  ellipse(c, X, y + 3, 8, 9, INK)
  ellipse(c, X, y + 3, 7, 8, '#d9452f')
  ellipse(c, X - 2, y + 2, 3, 6, '#f07a52')
  for (const dy of [-3, 1, 5, 9]) rect(c, X - 6 + (dy === -3 || dy === 9 ? 1 : 0), y + dy, 13 - (dy === -3 || dy === 9 ? 2 : 0), 1, '#a8301f')
  // A painted mark: a circle.
  disc(c, X, y + 3, 2, '#f4e2c0')
  px(c, X, y + 3, '#d9452f')
  rect(c, X - 3, y + 12, 7, 2, INK)
  rect(c, X - 1, y + 14, 3, 3, '#e8b84a')
  px(c, X, y + 17, '#e8b84a')
}

function noren(c: Ctx, x: number, y: number, w: number, t: number, animated: boolean): void {
  // Rod.
  rect(c, x - 4, y - 2, w + 8, 3, INK)
  rect(c, x - 3, y - 1, w + 6, 1, '#b07a42')
  const panels = 3
  const pw = Math.floor(w / panels)
  for (let i = 0; i < panels; i++) {
    const px0 = x + i * pw + 1
    const sway = animated ? Math.round(Math.sin(t * 1.1 + i * 0.9) * 1) : 0
    const h = 17
    const pts: [number, number][] = [
      [px0, y + 1],
      [px0 + pw - 2, y + 1],
      [px0 + pw - 2 + sway, y + h],
      [px0 + sway, y + h],
    ]
    poly(c, pts, '#2e3f6e')
    poly(c, [[px0, y + 1], [px0 + 2, y + 1], [px0 + 2 + sway, y + h], [px0 + sway, y + h]], '#24335a')
    outline(c, pts, INK)
  }
  // A big pale circle printed across the panels, and a bowl motif.
  const cx = x + Math.floor(w / 2)
  disc(c, cx, y + 9, 5, '#f2ead8')
  disc(c, cx, y + 9, 3, '#2e3f6e')
  rect(c, cx - 2, y + 9, 5, 2, '#f2ead8')
  rect(c, x + pw, y + 2, 1, 16, INK)
  rect(c, x + pw * 2, y + 2, 1, 16, INK)
}

function menuBoards(c: Ctx, x: number, y: number): void {
  for (let i = 0; i < 5; i++) {
    const bx = x + i * 7
    rect(c, bx - 1, y - 1, 7, 26, INK)
    rect(c, bx, y, 5, 24, i % 2 ? '#e8cf98' : '#dcbf86')
    rect(c, bx, y, 5, 1, '#f4e2b4')
    // Brush-stroke marks.
    for (let j = 0; j < 5; j++) {
      const k = hash(i * 31 + j * 7)
      const yy = y + 3 + j * 4
      rect(c, bx + 1 + (k > 0.5 ? 1 : 0), yy, 2 + (k > 0.7 ? 1 : 0), 1, '#3a2a2a')
      if (k > 0.3) px(c, bx + 2, yy + 1, '#3a2a2a')
    }
    px(c, bx + 2, y + 21, '#c0452f')
  }
}

function bowls(c: Ctx, x: number, y: number): void {
  for (let i = 0; i < 3; i++) {
    const bx = x + i * 9
    for (let j = 0; j < 2; j++) {
      const by = y - 3 - j * 3
      rect(c, bx - 1, by - 1, 9, 4, INK)
      rect(c, bx, by, 7, 2, j ? '#f2ead8' : '#d9452f')
      rect(c, bx + 1, by + 2, 5, 1, INK)
    }
  }
}

function counterThings(c: Ctx, x: number, y: number): void {
  // Napkin box, soy bottle, chopstick cup, a little tea cup.
  rect(c, x - 1, y - 7, 10, 8, INK)
  rect(c, x, y - 6, 8, 6, '#c08a5a')
  rect(c, x + 2, y - 8, 4, 2, '#f8f2e4')
  rect(c, x + 12, y - 11, 5, 12, INK)
  rect(c, x + 13, y - 10, 3, 10, '#4a2a22')
  rect(c, x + 13, y - 12, 3, 2, '#c0452f')
  px(c, x + 13, y - 8, '#7a4a3a')
  rect(c, x + 20, y - 8, 6, 9, INK)
  rect(c, x + 21, y - 7, 4, 7, '#3a4a6a')
  for (let i = 0; i < 4; i++) rect(c, x + 21 + i, y - 12 + (i % 2), 1, 5, '#d8b070')
}

const place: Place = {
  SW,
  SH,
  // A lit shop: the night outside, but warm inside.
  shade: { day: null, dusk: '#f8dcc4', night: '#c4a8b4' },
  layout: layoutFor(SW, SH, COUNTER, 132),
  perch: (L) => ({ x0: L.ox + 54, x1: L.ox + 128, y: L.oy + COUNTER + 3 }),
  draw(c, L, f, bird: Bird): Drawn {
    const art = getArt()
    const { ox, oy, W, H } = L
    const animated = f.animated
    const lights: Light[] = []
    // On tall screens the plank wall rises higher instead of a huge ceiling.
    const beam = Math.max(18, L.portrait ? oy - 70 : oy + 14)

    // A dark slatted ceiling above the beam, wood planks below.
    rect(c, 0, 0, W, H, '#4a2c20')
    for (let y = beam - 4; y > -4; y -= 6) {
      rect(c, 0, y, W, 1, '#2e1a14')
      rect(c, 0, y + 1, W, 1, '#5e3a2a')
    }
    rect(c, 0, beam, W, H - beam, PLANK)
    for (let x = ((ox % 9) + 9) % 9; x < W; x += 9) rect(c, x, beam, 1, H - beam, PLANK_SH)
    for (let x = ((ox % 9) + 9) % 9 + 4; x < W; x += 18) dither(c, x, beam, 2, H - beam, '#8e5838', 0.5)
    // A string of little lanterns along the ceiling, from wall to wall.
    const strY = beam - 10
    const minis: [number, number][] = []
    for (let x = -((ox % 16) + 16) % 16; x < W + 16; x += 16) {
      for (let i = 0; i < 16; i++) {
        const u = i / 16
        px(c, x + i, strY + Math.round(Math.sin(u * Math.PI) * 3), '#2a1a14')
      }
      minis.push([x + 8, strY + 3])
    }
    minis.forEach(([mx, my], i) => {
      const col = ['#e8553a', '#f2c14e', '#f4e6c8'][i % 3]
      rect(c, mx - 2, my, 5, 6, INK)
      rect(c, mx - 1, my + 1, 3, 4, col)
      px(c, mx, my + 6, INK)
    })
    // Ceiling beam.
    rect(c, 0, beam - 1, W, 6, INK)
    rect(c, 0, beam, W, 4, '#4a2a1e')
    rect(c, 0, beam, W, 1, '#6a3e2a')

    // Window with the noren hanging in front.
    const top = Math.max(beam + 14, Math.min(oy + 30, oy + 78 - 120))
    const win = { x: ox + 12, y: top, w: 62, h: oy + 78 - top }
    c.clearRect(win.x, win.y, win.w, win.h)
    glassSheen(c, win)
    windowFrame(c, win, '#5a3424', '#9a6040', { col: '#9a6040', hi: '#c08a5a', overhang: 3 })
    noren(c, win.x - 2, win.y - 3, win.w + 4, f.t, animated)

    // Shelf with bowls, the lucky cat and the radio.
    const shelfY = oy + 44
    rect(c, ox + 86, shelfY - 1, 66, 5, INK)
    rect(c, ox + 87, shelfY, 64, 3, '#a8703f')
    bowls(c, ox + 88, shelfY)
    const art2 = art
    draw(c, art2.cat, ox + 118, shelfY - 12)
    const wave = animated ? Math.floor(f.t * 2.2) % 2 : 0
    draw(c, art2.catPaw, ox + 126, shelfY - 13 - wave * 2)
    draw(c, f.radioOn ? art.radioLit : art.radio, ox + 136, shelfY - 9)
    if (f.radioOn) lights.push({ x: ox + 142, y: shelfY - 5, r: 8, col: '#ffd27a', strength: 0.5 })

    menuBoards(c, ox + 194, Math.max(beam + 10, oy + 28))

    // Kitchen: chef behind the back counter, stirring.
    const backY = oy + 80
    const chefX = ox + 103
    const blink = animated && f.t % 4.6 < 0.15
    const bob = animated && Math.sin(f.t * 2.4) > 0.6 ? 1 : 0
    draw(c, blink ? art.chefBlink : art.chef, chefX, backY - 22 + bob)
    // Stirring arm and ladle, round and round.
    const a = animated ? f.t * 2.4 : 1
    const lx = ox + 92 + Math.round(Math.cos(a) * 3)
    const ly = backY - 4 + Math.round(Math.sin(a) * 1)
    line(c, chefX + 2, backY - 9 + bob, lx + 2, ly - 6, INK)
    line(c, chefX + 2, backY - 8 + bob, lx + 2, ly - 5, INK)
    draw(c, art.chefArm, lx + 1, ly - 9)
    line(c, lx, ly - 4, lx - 1, ly + 2, '#8c939c')

    // Back counter (steel top) with two pots.
    rect(c, 0, backY - 1, W, 1, INK)
    rect(c, 0, backY, W, 3, '#a9b0b8')
    rect(c, 0, backY, W, 1, '#d4d9de')
    rect(c, 0, backY + 3, W, 1, INK)
    rect(c, 0, backY + 4, W, 24, '#5a3424')
    for (let x = ((ox % 11) + 11) % 11; x < W; x += 11) rect(c, x, backY + 4, 1, 24, '#4a2a1c')
    draw(c, art.pot, ox + 84, backY - 8)
    draw(c, art.pot, ox + 124, backY - 8)
    // Burner glow under the pots.
    lights.push({ x: ox + 91, y: backY, r: 10, col: '#ff9a50', strength: 0.4, squash: 0.4 })

    // The girl at the counter.
    const gx = ox + 162
    const gy = oy + 66
    const cycle = animated ? f.t % 5 : 1.4
    // Dip (0–1s), lift (1–1.6s), hold (1.6–3.6s), lower (3.6–4.2s).
    const lift = cycle < 1 ? 0 : cycle < 1.6 ? (cycle - 1) / 0.6 : cycle < 3.6 ? 1 : cycle < 4.2 ? 1 - (cycle - 3.6) / 0.6 : 0
    const lean = lift > 0.5 ? 1 : 0
    const breath = animated && Math.sin(f.t * 1.9) > 0.35 ? 1 : 0
    draw(c, art.torsoRamen, gx - 2, gy + 18 + breath)
    const hb = animated && f.t % 5.3 < 0.16
    draw(c, hb ? art.headBlink : art.head, gx - lean, gy + breath + lean)

    // Front counter.
    const cy = oy + COUNTER
    rect(c, 0, cy - 1, W, 1, INK)
    rect(c, 0, cy, W, 6, '#e2b272')
    rect(c, 0, cy, W, 1, '#f4d29a')
    dither(c, 0, cy + 4, W, 2, '#c8955a', 0.5)
    rect(c, 0, cy + 6, W, 1, INK)
    rect(c, 0, cy + 7, W, H - cy, '#8a5432')
    for (let x = ((ox % 7) + 7) % 7; x < W; x += 7) rect(c, x, cy + 7, 1, H - cy, '#6e3e22')
    dither(c, 0, cy + 7, W, 2, '#5a3020', 0.5)

    // Bowl, chopsticks, noodles.
    const bowlX = gx - 24
    const bowlY = cy - 3
    draw(c, art.bowl, bowlX, bowlY - 2)
    const hx = gx - 6
    const hy = gy + 26 - Math.round(lift * 2)
    const tipX = bowlX + 9
    const tipY = bowlY - Math.round(lift * 9)
    line(c, hx, hy + 1, tipX, tipY, '#b07a42')
    line(c, hx + 1, hy + 2, tipX + 1, tipY + 1, '#8a5a32')
    if (lift > 0.2) {
      for (let i = 0; i < 3; i++) line(c, tipX - 1 + i, tipY + 1, tipX - 1 + i + (i - 1), bowlY - 1, i === 1 ? '#f1d48a' : '#d8ad5a')
    }
    draw(c, art.chopHand, hx - 1, hy - 1)
    counterThings(c, ox + 18, cy + 2)

    bird.draw(c, f.t)

    // Lanterns hang in front of everything.
    const lanterns = [ox + 96, ox + 180]
    for (const lx2 of lanterns) {
      lantern(c, lx2, beam + 14, f.t, animated)
      lights.push({ x: lx2, y: beam + 17, r: 26, col: '#ff8a50', strength: f.tod === 'day' ? 0.35 : 0.8 })
    }
    for (const [mx, my] of minis) lights.push({ x: mx, y: my + 3, r: 6, col: '#ffb070', strength: f.tod === 'day' ? 0.15 : 0.45 })
    lights.push({ x: ox + 140, y: cy + 2, r: 60, col: '#ffbf70', strength: f.tod === 'day' ? 0.2 : 0.55, squash: 0.25 })

    return {
      windows: [win],
      lights,
      after: (g) => {
        if (f.view === 'rain' || f.view === 'storm') glassDrops(g, win.x, win.y + 16, win.w, win.h - 16, f.t, f.view === 'storm')
        steam(g, ox + 91, backY - 9, f.t, 5, 34, 3)
        steam(g, ox + 131, backY - 9, f.t, 4, 26, 9)
        steam(g, bowlX + 8, bowlY - 4, f.t, 3, 16, 5)
        if (f.radioOn && animated) notes(g, ox + 139, shelfY - 12, f.t)
      },
    }
  },
}

void C
export default place
