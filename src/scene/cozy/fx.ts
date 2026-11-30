import * as THREE from 'three'
import { drawOutside, glassDrops, type TimeOfDay, type View } from '../pixel/outside'
import { glow, group, mesh } from './kit'

/** Atmosphere: the view through the window, steam, dust, fairy lights. */

export interface Weather {
  view: View
  tod: TimeOfDay
  flash: number
  bolt: number
}

/** A painted, softly-focused view through a window, animated. */
export class WindowView {
  readonly mesh: THREE.Mesh
  private cv = document.createElement('canvas')
  private ctx: CanvasRenderingContext2D
  private tex: THREE.CanvasTexture
  private last = -1

  constructor(w: number, h: number) {
    this.cv.width = 200
    this.cv.height = Math.round((200 * h) / w)
    this.ctx = this.cv.getContext('2d')!
    this.tex = new THREE.CanvasTexture(this.cv)
    this.tex.colorSpace = THREE.SRGBColorSpace
    this.tex.generateMipmaps = false
    this.tex.minFilter = THREE.LinearFilter
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }))
  }

  update(t: number, w: Weather, force = false): void {
    // ~15 fps is plenty for a distant view.
    if (!force && t - this.last < 1 / 15) return
    this.last = t
    const { width, height } = this.cv
    drawOutside(this.ctx, 0, 0, width, height, { ...w, t })
    if (w.view === 'rain' || w.view === 'storm') glassDrops(this.ctx, 0, 0, width, height, t, w.view === 'storm')
    this.tex.needsUpdate = true
    const m = this.mesh.material as THREE.MeshBasicMaterial
    // Brighter by day; the glass glows softly at night.
    const k = w.tod === 'day' ? 1.15 : w.tod === 'dusk' ? 1.05 : 1.2
    m.color.setScalar(k + w.flash * 0.8)
  }
}

let soft: THREE.CanvasTexture | null = null
export function softDot(): THREE.CanvasTexture {
  if (soft) return soft
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const c = cv.getContext('2d')!
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.5)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  soft = new THREE.CanvasTexture(cv)
  return soft
}

/** Curls of steam: soft sprites that rise, swell, sway and fade. */
export class Steam {
  readonly group = group()
  private puffs: { s: THREE.Sprite; phase: number }[] = []

  constructor(
    pos: THREE.Vector3,
    private height = 0.5,
    n = 6,
    private size = 0.12,
    opacity = 0.35,
  ) {
    this.group.position.copy(pos)
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: '#fff6ea', transparent: true, opacity, depthWrite: false }))
      this.group.add(s)
      this.puffs.push({ s, phase: i / n })
    }
    this.base = opacity
  }

  private base: number

  update(t: number): void {
    for (const [i, p] of this.puffs.entries()) {
      const u = (t * 0.28 + p.phase) % 1
      p.s.position.set(Math.sin(u * 5 + i) * 0.04 * (1 + u * 2), u * this.height, Math.cos(u * 4 + i) * 0.03)
      p.s.scale.setScalar(this.size * (0.6 + u * 1.6))
      ;(p.s.material as THREE.SpriteMaterial).opacity = this.base * Math.sin(u * Math.PI) ** 1.2
    }
  }
}

/** Dust motes drifting slowly through a pool of light. */
export class Motes {
  readonly points: THREE.Points
  private seeds: Float32Array
  private pos: Float32Array

  constructor(
    private center: THREE.Vector3,
    private extent: THREE.Vector3,
    n = 60,
  ) {
    this.pos = new Float32Array(n * 3)
    this.seeds = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) this.seeds.set([Math.random(), Math.random(), Math.random(), Math.random() * 10], i * 4)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.points = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 0.035, map: softDot(), color: '#ffe2b0', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }),
    )
    this.points.frustumCulled = false
    this.update(0)
  }

  update(t: number): void {
    const n = this.pos.length / 3
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = this.seeds.subarray(i * 4, i * 4 + 4)
      const y = ((b + t * 0.02 * (0.5 + a)) % 1) - 0.5
      this.pos[i * 3] = this.center.x + (a - 0.5 + Math.sin(t * 0.3 + d) * 0.08) * this.extent.x
      this.pos[i * 3 + 1] = this.center.y + y * this.extent.y
      this.pos[i * 3 + 2] = this.center.z + (c - 0.5 + Math.cos(t * 0.25 + d) * 0.08) * this.extent.z
    }
    this.points.geometry.attributes.position.needsUpdate = true
  }
}

const BULBS = ['#ffd27a', '#ff9e9a', '#bfe6b0', '#ffe8a8', '#a8d8ff']

/** A string of fairy lights sagging between two points; bulbs twinkle. */
export class FairyLights {
  readonly group = group()
  private bulbs: THREE.Mesh[] = []

  constructor(a: THREE.Vector3, b: THREE.Vector3, sag = 0.25, n = 14) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 40; i++) {
      const u = i / 40
      const p = new THREE.Vector3().lerpVectors(a, b, u)
      p.y -= Math.sin(u * Math.PI) * sag
      pts.push(p)
    }
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.006, 4), new THREE.MeshBasicMaterial({ color: '#3a2e28' }))
    this.group.add(wire)
    const geo = new THREE.SphereGeometry(0.028, 8, 6)
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n
      const p = new THREE.Vector3().lerpVectors(a, b, u)
      p.y -= Math.sin(u * Math.PI) * sag + 0.03
      const m = mesh(geo, glow(BULBS[i % BULBS.length], 2.2), [p.x, p.y, p.z], [0, 0, 0], this.group)
      m.castShadow = false
      this.bulbs.push(m)
    }
  }

  update(t: number, animated: boolean): void {
    for (const [i, b] of this.bulbs.entries()) {
      const tw = animated ? 0.65 + 0.35 * Math.sin(t * 1.7 + i * 1.9) : 1
      b.scale.setScalar(0.85 + tw * 0.25)
      const m = b.material as THREE.MeshBasicMaterial
      m.color.set(BULBS[i % BULBS.length]).multiplyScalar(1.2 + tw * 1.4)
    }
  }
}
