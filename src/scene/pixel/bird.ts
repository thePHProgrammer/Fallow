import { clamp, px, type Ctx } from './core'
import { draw } from './sprite'
import { getArt } from './art'

/**
 * The companion bird: a round sparrow on a ledge. It blinks, glances
 * about and hops now and then; seeds you feed it drop onto the ledge and
 * it hops over and pecks them up, with a heart and a chirp.
 */

export interface Perch {
  x0: number
  x1: number
  /** Ledge surface (where its feet touch). */
  y: number
}

interface Seed {
  x: number
  y: number
  vy: number
  landed: boolean
}

interface Heart {
  x: number
  y: number
  age: number
}

type Phase = 'idle' | 'hop' | 'peck'

const HOP_TIME = 0.28
const HOP_STEP = 5

export class Bird {
  x = 0
  facing: 1 | -1 = 1
  private perch: Perch = { x0: 0, x1: 10, y: 0 }
  private placed = false
  private phase: Phase = 'idle'
  private phaseT = 0
  private hopFrom = 0
  private hopTo = 0
  private hopHeight = 3
  private pecks = 0
  private nextIdle = 2
  private seeds: Seed[] = []
  private hearts: Heart[] = []
  private target: Seed | null = null

  constructor(private onChirp: () => void) {}

  setPerch(p: Perch): void {
    // Keep the bird where it was along the ledge, as a fraction.
    const f = this.placed ? (this.x - this.perch.x0) / Math.max(1, this.perch.x1 - this.perch.x0) : 0.5
    const dy = p.y - this.perch.y
    this.perch = p
    this.x = Math.round(p.x0 + clamp(f, 0, 1) * (p.x1 - p.x0))
    this.hopFrom = this.hopTo = this.x
    for (const s of this.seeds) {
      s.y += dy
      s.x = clamp(s.x, p.x0, p.x1)
    }
    this.placed = true
  }

  feed(): void {
    const { x0, x1, y } = this.perch
    const side = Math.random() < 0.5 ? -1 : 1
    const n = 3
    for (let i = 0; i < n; i++) {
      const sx = clamp(this.x + side * (8 + Math.random() * 16) + (i - 1) * 3, x0 + 2, x1 - 2)
      this.seeds.push({ x: Math.round(sx), y: y - 30 - i * 6, vy: 0, landed: false })
    }
  }

  /** Was the bird tapped at buffer (x, y)? It hops and chirps. */
  tap(x: number, y: number): boolean {
    if (Math.abs(x - this.x) > 7 || y < this.perch.y - 14 || y > this.perch.y + 2) return false
    if (this.phase === 'idle') this.startHop(this.x, 6)
    this.heart()
    this.onChirp()
    return true
  }

  private heart(): void {
    this.hearts.push({ x: this.x - 2, y: this.perch.y - 16, age: 0 })
  }

  private startHop(to: number, height = 3): void {
    this.phase = 'hop'
    this.phaseT = 0
    this.hopFrom = this.x
    this.hopTo = Math.round(clamp(to, this.perch.x0, this.perch.x1))
    this.hopHeight = height
    if (this.hopTo !== this.hopFrom) this.facing = this.hopTo > this.hopFrom ? 1 : -1
  }

  update(dt: number, t: number): void {
    for (const s of this.seeds) {
      if (s.landed) continue
      s.vy += 160 * dt
      s.y += s.vy * dt
      if (s.y >= this.perch.y - 1) {
        s.y = this.perch.y - 1
        s.landed = true
      }
    }
    for (const h of this.hearts) {
      h.age += dt
      h.y -= 8 * dt
    }
    this.hearts = this.hearts.filter((h) => h.age < 1.6)

    this.phaseT += dt
    switch (this.phase) {
      case 'hop':
        if (this.phaseT >= HOP_TIME) {
          this.x = this.hopTo
          this.phase = 'idle'
          this.phaseT = 0
        } else {
          this.x = Math.round(this.hopFrom + (this.hopTo - this.hopFrom) * (this.phaseT / HOP_TIME))
        }
        break
      case 'peck':
        // Two quick pecks per seed.
        if (this.phaseT > 0.5) {
          this.phaseT = 0
          this.pecks++
          if (this.pecks >= 2 && this.target) {
            this.seeds = this.seeds.filter((s) => s !== this.target)
            this.target = null
            this.phase = 'idle'
            if (!this.seeds.some((s) => s.landed)) {
              this.heart()
              this.onChirp()
              this.nextIdle = t + 1.2
            }
          }
        }
        break
      case 'idle': {
        const landed = this.seeds.filter((s) => s.landed)
        if (landed.length) {
          landed.sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))
          const s = landed[0]
          const d = s.x - this.x
          const reach = 4
          if (Math.abs(d) <= reach + 1) {
            this.facing = d >= 0 ? 1 : -1
            this.target = s
            this.phase = 'peck'
            this.phaseT = 0
            this.pecks = 0
          } else if (this.phaseT > 0.12) {
            this.startHop(this.x + Math.sign(d) * Math.min(HOP_STEP, Math.abs(d) - reach))
          }
        } else if (t > this.nextIdle) {
          const r = Math.random()
          if (r < 0.45) this.facing = this.facing === 1 ? -1 : 1
          else if (r < 0.8) this.startHop(this.x + (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 6))
          this.nextIdle = t + 2.5 + Math.random() * 5
        }
        break
      }
    }
  }

  draw(c: Ctx, t: number): void {
    const art = getArt()
    for (const s of this.seeds) {
      px(c, s.x, s.y, '#e8c27a')
      px(c, s.x + 1, s.y, '#b8873e')
    }

    const flip = this.facing === -1
    let lift = 0
    if (this.phase === 'hop') {
      const p = this.phaseT / HOP_TIME
      lift = Math.round(Math.sin(p * Math.PI) * this.hopHeight)
    }
    const footY = this.perch.y
    const bx = this.x - 5
    const by = footY - 8 - lift
    // Squash a pixel on landing (anticipation and settle).
    const squash = this.phase === 'idle' && this.phaseT < 0.08 ? 1 : 0
    const pecking = this.phase === 'peck' && this.phaseT % 0.5 > 0.18 && this.phaseT % 0.5 < 0.36
    const breathe = Math.floor(t * 1.3) % 2

    // Legs.
    if (lift === 0) {
      px(c, this.x - 1, footY - 2, '#c0703a')
      px(c, this.x + 1, footY - 2, '#c0703a')
      px(c, this.x - 1, footY - 1, '#c0703a')
      px(c, this.x + 1, footY - 1, '#c0703a')
    }
    draw(c, art.birdBody, bx, by + squash, flip)
    const blink = this.phase === 'idle' && t % 4.3 < 0.14
    const head = blink ? art.birdHeadBlink : art.birdHead
    const hx = flip ? bx + 10 - 4 - 7 : bx + 4
    const hy = by - 3 + squash + (breathe && !pecking ? 0 : 0)
    if (pecking) draw(c, head, flip ? hx - 2 : hx + 2, hy + 4, flip)
    else draw(c, head, hx, hy, flip)
    // Wing flutters while hopping.
    const wx = flip ? bx + 4 : bx + 2
    if (lift > 0) draw(c, art.birdWing, wx, by, flip)

    for (const h of this.hearts) {
      if (h.age > 1.2 && Math.floor(h.age * 10) % 2 === 0) continue
      draw(c, art.heart, h.x + Math.round(Math.sin(h.age * 6)), h.y)
    }
  }
}
