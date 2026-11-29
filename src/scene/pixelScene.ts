import { bayerAt, glow, mix } from './pixel/core'
import { drawOutside, type TimeOfDay, type View } from './pixel/outside'
import { Bird } from './pixel/bird'
import type { Frame, Layout, Place } from './pixel/types'
import study from './pixel/study'
import ramen from './pixel/ramen'

/**
 * The living pixel-art wallpaper. Drawn on a small canvas (about 150 art
 * pixels tall) and scaled up by a whole number so every pixel is crisp.
 *
 * Two places to sit — the study and the ramen shop — with the bird on a
 * ledge in both. The sound mixer changes the view through the window, the
 * local clock changes the light. Changing place or view dissolves through
 * an ordered dither. Calm Mode / reduced motion draws still frames.
 */

export type PlaceId = 'study' | 'ramen'
export const PLACES: Record<PlaceId, Place> = { study, ramen }

export interface PixelSceneOptions {
  animated: boolean
  place: PlaceId
  view: View
  radioOn: boolean
  onChirp: () => void
  /** Brightness (0..1) of a lightning flash, for a whole-screen overlay. */
  onFlash: (v: number) => void
}

export interface PixelSceneHandle {
  feed: () => void
  setAnimated: (on: boolean) => void
  setPlace: (p: PlaceId) => void
  setView: (v: View) => void
  setRadio: (on: boolean) => void
  /** Centre of the visible area, as a fraction of the width (sheets cover the right). */
  setFocusX: (fx: number) => void
  dispose: () => void
}

const FPS = 24
const DISSOLVE = 0.9

export function timeOfDay(d = new Date()): TimeOfDay {
  const h = d.getHours() + d.getMinutes() / 60
  if (h >= 7 && h < 17) return 'day'
  if ((h >= 17 && h < 20) || (h >= 5.5 && h < 7)) return 'dusk'
  return 'night'
}

function canvas(): HTMLCanvasElement {
  return document.createElement('canvas')
}

export function createPixelScene(cv: HTMLCanvasElement, opts: PixelSceneOptions): PixelSceneHandle {
  const ctx = cv.getContext('2d')!
  const room = canvas()
  const rc = room.getContext('2d')!
  const shade = canvas()
  const sc = shade.getContext('2d')!
  const ghost = canvas()
  const gc = ghost.getContext('2d')!

  let animated = opts.animated
  let place: PlaceId = opts.place
  let view: View = opts.view
  let radioOn = opts.radioOn
  let focusX = 0.5
  let W = 0
  let H = 0
  let k = 1
  let L: Layout = PLACES[place].layout(1, 1, 0.5)
  let raf = 0
  let disposed = false
  let last = performance.now()
  let acc = 0
  let t = 0
  let tod = timeOfDay()
  let todTimer = 0

  // Dissolve: a frozen picture of the old frame, eaten away by Bayer order.
  let ghostPixels: ImageData | null = null
  let ghostAt = -1

  // Lightning.
  let flash = 0
  let bolt = 1
  let nextStrike = 4

  const bird = new Bird(opts.onChirp)

  function resize(): void {
    const stage = cv.parentElement
    if (!stage) return
    const cw = stage.clientWidth
    const ch = stage.clientHeight
    if (!cw || !ch) return
    const dpr = window.devicePixelRatio || 1
    // ~140 art pixels tall in landscape, ~160 wide in portrait.
    k = cw < ch ? Math.max(2, Math.round((cw * dpr) / 160)) : Math.max(2, Math.round((ch * dpr) / 140))
    W = Math.ceil((cw * dpr) / k)
    H = Math.ceil((ch * dpr) / k)
    for (const c of [cv, room, shade, ghost]) {
      c.width = W
      c.height = H
    }
    cv.style.width = `${(W * k) / dpr}px`
    cv.style.height = `${(H * k) / dpr}px`
    for (const c of [ctx, rc, sc, gc]) c.imageSmoothingEnabled = false
    relayout()
  }

  function relayout(): void {
    const p = PLACES[place]
    L = p.layout(W, H, focusX)
    bird.setPerch(p.perch(L))
    ghostPixels = null
  }

  function snapshot(): void {
    if (!W) return
    ghostPixels = ctx.getImageData(0, 0, W, H)
    ghostAt = t
  }

  function render(): void {
    if (!W) return
    const f: Frame = { t: animated ? t : 12, animated, tod, view, flash, bolt, radioOn }
    rc.clearRect(0, 0, W, H)
    const drawn = PLACES[place].draw(rc, L, f, bird)

    // Shade the room for the hour, leaving the window holes untouched.
    // Grey weather dims a daytime room too.
    const base = PLACES[place].shade[tod]
    const dim = view === 'storm' ? '#a59cb0' : view === 'rain' ? '#d4ccd4' : null
    const tint = base && dim ? mix(base, dim, 0.5) : (base ?? dim)
    if (tint) {
      sc.globalCompositeOperation = 'copy'
      sc.drawImage(room, 0, 0)
      sc.globalCompositeOperation = 'source-in'
      sc.fillStyle = flash > 0.3 ? mix(tint, '#ffffff', flash * 0.5) : tint
      sc.fillRect(0, 0, W, H)
      rc.globalCompositeOperation = 'multiply'
      rc.drawImage(shade, 0, 0)
      rc.globalCompositeOperation = 'source-over'
    }

    ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, W, H)
    for (const w of drawn.windows) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(w.x, w.y, w.w, w.h)
      ctx.clip()
      drawOutside(ctx, w.x, w.y, w.w, w.h, { view, tod, t: f.t, flash, bolt })
      ctx.restore()
    }
    ctx.drawImage(room, 0, 0)

    ctx.globalCompositeOperation = 'screen'
    for (const l of drawn.lights) glow(ctx, l.x, l.y, l.r, l.col, l.strength, l.squash)
    ctx.globalCompositeOperation = 'source-over'
    drawn.after(ctx)

    // Dissolve the previous picture away.
    if (ghostPixels && animated) {
      const p = (t - ghostAt) / DISSOLVE
      if (p >= 1) ghostPixels = null
      else {
        const img = new ImageData(new Uint8ClampedArray(ghostPixels.data), W, H)
        const d = img.data
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) if (bayerAt(x, y) < p) d[(y * W + x) * 4 + 3] = 0
        }
        gc.putImageData(img, 0, 0)
        ctx.drawImage(ghost, 0, 0)
      }
    } else ghostPixels = null
  }

  function tick(now: number): void {
    if (disposed) return
    raf = requestAnimationFrame(tick)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    acc += dt
    if (acc < 1 / FPS) return
    const step = acc
    acc = 0
    t += step
    bird.update(step, t)

    if (view === 'storm') {
      if (t > nextStrike) {
        flash = 1
        bolt = Math.floor(Math.random() * 1e6)
        nextStrike = t + 5 + Math.random() * 9
      }
    }
    flash = Math.max(0, flash - step * 2.2)
    // A double flicker, like real lightning.
    const shown = flash > 0.75 || (flash > 0.35 && flash < 0.5) ? flash : flash * 0.4
    opts.onFlash(shown)
    render()
  }

  function start(): void {
    cancelAnimationFrame(raf)
    if (animated) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    } else {
      flash = 0
      opts.onFlash(0)
      render()
    }
  }

  const onPointer = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    const y = ((e.clientY - r.top) / r.height) * H
    if (bird.tap(x, y) && !animated) render()
  }
  cv.addEventListener('pointerdown', onPointer)

  const ro = new ResizeObserver(() => {
    resize()
    if (!animated) render()
  })
  if (cv.parentElement) ro.observe(cv.parentElement)

  // The light follows the clock.
  todTimer = window.setInterval(() => {
    const next = timeOfDay()
    if (next !== tod) {
      snapshot()
      tod = next
    }
    if (!animated) render()
  }, 30_000)

  resize()
  start()

  return {
    feed() {
      bird.feed()
      if (!animated) {
        // No motion: the seeds are simply eaten.
        for (let i = 0; i < 80; i++) bird.update(0.05, t + i * 0.05)
        render()
      }
    },
    setAnimated(on) {
      if (on === animated) return
      animated = on
      start()
    },
    setPlace(p) {
      if (p === place) return
      snapshot()
      place = p
      relayout()
      ghostPixels = animated ? ctx.getImageData(0, 0, W, H) : null
      if (!animated) render()
    },
    setView(v) {
      if (v === view) return
      snapshot()
      view = v
      if (v !== 'storm') flash = 0
      else nextStrike = t + 1.5
      if (!animated) render()
    },
    setRadio(on) {
      radioOn = on
      if (!animated) render()
    },
    setFocusX(fx) {
      if (Math.abs(fx - focusX) < 0.001) return
      focusX = fx
      relayout()
      if (!animated) render()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      clearInterval(todTimer)
      ro.disconnect()
      cv.removeEventListener('pointerdown', onPointer)
    },
  }
}
