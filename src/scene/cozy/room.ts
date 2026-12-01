import * as THREE from 'three'
import { box, group, mesh, painted, screenMat, toon } from './kit'
import { WindowView, type Weather } from './fx'
import type { Ledge } from './bird'
import type { Cast } from './director'
import type { TimeOfDay } from '../pixel/outside'

/**
 * The cut-away room every place sits in: a thick floor slab and two walls
 * (back and left) seen from the open front corner, like a diorama. The
 * left wall has a window with a painted, animated view behind it.
 */

export const ROOM = 5
export const HALF = ROOM / 2
export const WALL_H = 3
const T = 0.2

export interface PlaceState {
  t: number
  dt: number
  animated: boolean
  music: boolean
  weather: Weather
}

export interface Place3D {
  group: THREE.Group
  ledge: Ledge
  /** Camera look-at point. */
  target: THREE.Vector3
  /** Point the camera favours on narrow screens (the characters). */
  focus: THREE.Vector3
  update: (s: PlaceState) => void
  /** The girl and Mochi: tap them, and their speech bubbles. */
  cast?: Cast
}

/** A phone lying flat (pink case, dark screen), e.g. on a table. */
export function tablePhone(parent: THREE.Object3D, pos: [number, number, number], yaw: number): THREE.Group {
  const g = group(parent, pos, [0, yaw, 0])
  box(0.17, 0.022, 0.29, '#ff8fb0', [0, 0, 0], g, 0.01)
  const s = mesh(new THREE.PlaneGeometry(0.145, 0.255), screenMat(1.4), [0, 0.0125, 0], [-Math.PI / 2, 0, 0], g)
  s.castShadow = false
  return g
}

/** How bright the warm indoor lights should be for the hour and weather. */
export function warmth(w: Weather): number {
  const base = w.tod === 'night' ? 1 : w.tod === 'dusk' ? 0.8 : 0.45
  return w.view === 'storm' || w.view === 'rain' ? Math.min(1, base + 0.2) : base
}

export type { TimeOfDay }

export interface WindowSpec {
  z0: number
  z1: number
  y0: number
  y1: number
}

export function planks(base: string, line: string, n = 8): THREE.CanvasTexture {
  return painted(
    512,
    512,
    (c, w, h) => {
      c.fillStyle = base
      c.fillRect(0, 0, w, h)
      const pw = w / n
      for (let i = 0; i < n; i++) {
        const shade = (Math.sin(i * 12.9898) * 43758.5453) % 1
        c.fillStyle = `rgba(0,0,0,${0.04 + Math.abs(shade) * 0.06})`
        c.fillRect(i * pw, 0, pw, h)
        c.fillStyle = line
        c.fillRect(i * pw, 0, 3, h)
        const cut = Math.abs((Math.sin(i * 78.233) * 9999) % 1) * h
        c.fillRect(i * pw, cut, pw, 3)
      }
    },
    [1.5, 1.5],
  )
}

export function stripes(base: string, stripe: string): THREE.CanvasTexture {
  return painted(
    256,
    256,
    (c, w, h) => {
      c.fillStyle = base
      c.fillRect(0, 0, w, h)
      c.fillStyle = stripe
      for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 10, h)
    },
    [4, 2],
  )
}

export function shell(
  parent: THREE.Object3D,
  o: {
    floor: THREE.Texture
    floorSide: string
    wall: THREE.Texture | string
    trim: string
    window: WindowSpec
    frame: string
  },
): { view: WindowView; sill: Ledge } {
  const g = group(parent)
  // Floor slab.
  box(ROOM + T * 2 + 0.1, 0.3, ROOM + T * 2 + 0.1, o.floorSide, [-T / 2, -0.15, -T / 2], g, 0.05)
  const floor = mesh(new THREE.PlaneGeometry(ROOM, ROOM), toon('#ffffff', { map: o.floor }), [0, 0.002, 0], [-Math.PI / 2, 0, 0], g)
  floor.castShadow = false

  const wallMat = typeof o.wall === 'string' ? toon(o.wall) : toon('#ffffff', { map: o.wall })
  const wall = (w: number, h: number, d: number, pos: [number, number, number]) => mesh(new THREE.BoxGeometry(w, h, d), wallMat, pos, [0, 0, 0], g)

  // Back wall.
  wall(ROOM + T, WALL_H, T, [-T / 2, WALL_H / 2, -HALF - T / 2])
  // Left wall, built around the window opening.
  const { z0, z1, y0, y1 } = o.window
  const lx = -HALF - T / 2
  wall(T, y0, ROOM, [lx, y0 / 2, 0])
  wall(T, WALL_H - y1, ROOM, [lx, (WALL_H + y1) / 2, 0])
  wall(T, y1 - y0, z0 + HALF, [lx, (y0 + y1) / 2, (z0 - HALF) / 2])
  wall(T, y1 - y0, HALF - z1, [lx, (y0 + y1) / 2, (z1 + HALF) / 2])

  // Chunky trim along the top edges and skirting at the floor.
  box(ROOM + T + 0.06, 0.1, T + 0.08, o.trim, [-T / 2, WALL_H + 0.05, -HALF - T / 2], g, 0.03)
  box(T + 0.08, 0.1, ROOM + 0.06, o.trim, [lx, WALL_H + 0.05, 0], g, 0.03)
  box(ROOM, 0.12, 0.04, o.trim, [0, 0.06, -HALF + 0.02], g, 0.01)
  box(0.04, 0.12, ROOM, o.trim, [-HALF + 0.02, 0.06, 0], g, 0.01)

  // Window frame, cross bars and sill.
  const fw = 0.07
  const zc = (z0 + z1) / 2
  const yc = (y0 + y1) / 2
  box(0.16, fw, z1 - z0 + fw * 2, o.frame, [-HALF - 0.05, y1, zc], g, 0.02)
  box(0.16, fw, z1 - z0 + fw * 2, o.frame, [-HALF - 0.05, y0, zc], g, 0.02)
  box(0.16, y1 - y0, fw, o.frame, [-HALF - 0.05, yc, z0], g, 0.02)
  box(0.16, y1 - y0, fw, o.frame, [-HALF - 0.05, yc, z1], g, 0.02)
  box(0.06, y1 - y0, 0.04, o.frame, [-HALF - 0.08, yc, zc], g, 0.01)
  box(0.06, 0.04, z1 - z0, o.frame, [-HALF - 0.08, y0 + (y1 - y0) * 0.58, zc], g, 0.01)
  box(0.34, 0.06, z1 - z0 + 0.3, o.frame, [-HALF + 0.08, y0 - 0.01, zc], g, 0.02)

  // The view, set back a little so it shifts as the camera drifts.
  // We look down through the glass, so the view sits close behind the wall
  // and a little low, so the horizon (and the lighthouse) land in the window.
  const view = new WindowView(z1 - z0 + 0.7, y1 - y0 + 1.0)
  view.mesh.position.set(-HALF - 0.3, yc - 0.5, zc)
  view.mesh.rotation.y = Math.PI / 2
  g.add(view.mesh)

  const sill: Ledge = {
    a: new THREE.Vector3(-HALF + 0.12, y0 + 0.02, z0 + 0.25),
    b: new THREE.Vector3(-HALF + 0.12, y0 + 0.02, z1 - 0.25),
  }
  return { view, sill }
}

/** A row of books on a shelf: varied heights, colours and a lean or two. */
export function books(parent: THREE.Object3D, x0: number, x1: number, y: number, z: number, seed = 1, axis: 'x' | 'z' = 'x'): void {
  const cols = ['#c0614a', '#e6c88a', '#5f7a9a', '#7f9459', '#b85a5d', '#efe2c4', '#8a5a7a', '#d98a3a']
  let s = seed
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  let x = x0
  while (x < x1 - 0.05) {
    const w = 0.04 + r() * 0.04
    const h = 0.18 + r() * 0.12
    const d = 0.17 + r() * 0.05
    const lean = x + w > x1 - 0.12 && r() > 0.5 ? 0.25 : 0
    const pos: [number, number, number] = axis === 'x' ? [x + w / 2, y + h / 2, z] : [z, y + h / 2, x + w / 2]
    const m = box(axis === 'x' ? w : d, h, axis === 'x' ? d : w, cols[Math.floor(r() * cols.length)], pos, parent, 0.008)
    if (lean) m.rotation[axis === 'x' ? 'z' : 'x'] = -lean
    x += w + 0.004
    if (r() > 0.85) x += 0.06
  }
}
