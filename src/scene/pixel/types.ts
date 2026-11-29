import type { Ctx } from './core'
import type { Bird, Perch } from './bird'
import type { TimeOfDay, View } from './outside'

export interface Layout {
  W: number
  H: number
  /** Where the fixed-size set sits in the buffer. */
  ox: number
  oy: number
  portrait: boolean
}

export interface Frame {
  t: number
  /** False in Calm Mode / reduced motion: hold poses still. */
  animated: boolean
  tod: TimeOfDay
  view: View
  flash: number
  bolt: number
  radioOn: boolean
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Light {
  x: number
  y: number
  r: number
  col: string
  strength: number
  squash?: number
}

export interface Drawn {
  /** Holes in the interior where the outside shows. */
  windows: Rect[]
  /** Warm pools of light, added after the room is shaded for the hour. */
  lights: Light[]
  /** Drawn last, unshaded: things that glow or float (steam, bulbs, notes). */
  after: (c: Ctx) => void
}

export interface Place {
  /** Width/height of the fixed composition. */
  SW: number
  SH: number
  /** Multiply tint over the room at dusk and night. */
  shade: Record<TimeOfDay, string | null>
  layout: (W: number, H: number, focusX: number) => Layout
  perch: (L: Layout) => Perch
  draw: (c: Ctx, L: Layout, f: Frame, bird: Bird) => Drawn
}
