import * as THREE from 'three'
import { cyl, glow, group, mesh, toon } from './kit'
import { HALF } from './room'
import type { TimeOfDay } from '../pixel/outside'

/**
 * The weather around the diorama, so it fills the whole picture rather
 * than only the window:
 *  - sea (Waves): the room becomes a little stilt house on open water,
 *    with a lighthouse on a rocky islet and a sailboat riding the swell;
 *  - rain (Rain): low clouds roll over and rain falls across the scene;
 *  - storm (both): heavy swell with whitecaps, dark clouds, lightning bolts.
 * Each layer eases in and out with a 0..1 weight.
 */

export interface WorldState {
  t: number
  dt: number
  animated: boolean
  sea: number
  rain: number
  storm: number
  tod: TimeOfDay
  flash: number
  bolt: number
}

const WATER_Y = -0.75
const SEA_SIZE = 30
const SEG = 96

// Deep trough colour and lit crest colour: kept clearly apart from the sky.
const WATER: Record<TimeOfDay, [string, string]> = {
  day: ['#1f6f9a', '#8fd8e4'],
  dusk: ['#24406e', '#f0a27a'],
  night: ['#0b1534', '#4a6ab0'],
}
const STORM_WATER: [string, string] = ['#101a26', '#5a7486']

/** Height of the swell at (x, z): a few summed travelling waves. */
function swell(x: number, z: number, t: number, amp: number): number {
  return (
    amp *
    (Math.sin(x * 0.55 + t * 0.9) * 0.5 +
      Math.sin(z * 0.7 - t * 1.1 + 1.3) * 0.35 +
      Math.sin((x + z) * 1.3 + t * 1.7) * 0.15 +
      Math.sin((x - z) * 2.1 - t * 2.3) * 0.07)
  )
}

export class World {
  readonly group = group()
  private ocean: THREE.Mesh
  private base: Float32Array
  private colors: Float32Array
  private stilts: THREE.Group
  private isle: THREE.Group
  private beam: THREE.Group
  private lamp: THREE.Mesh
  private boat: THREE.Group
  private rain: THREE.LineSegments
  private drops: Float32Array
  private clouds: THREE.Group
  private cloudMats: THREE.MeshLambertMaterial[] = []
  private bolt: THREE.Mesh | null = null
  private boltSeed = -1
  private boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8eeff').multiplyScalar(4), toneMapped: false, transparent: true })
  private seaLight: THREE.PointLight

  constructor() {
    // --- Ocean -----------------------------------------------------------------
    const geo = new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE, SEG, SEG)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position as THREE.BufferAttribute
    this.base = new Float32Array(pos.array as Float32Array)
    this.colors = new Float32Array(pos.count * 3)
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3))
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    this.ocean = new THREE.Mesh(geo, mat)
    this.ocean.position.y = WATER_Y
    this.ocean.receiveShadow = true
    this.group.add(this.ocean)

    // --- Stilts under the room -----------------------------------------------------
    this.stilts = group(this.group)
    for (const x of [-HALF - 0.05, 0, HALF - 0.15])
      for (const z of [-HALF - 0.05, 0, HALF - 0.15]) {
        cyl(0.09, 0.11, 2.2, '#5a3a28', [x, -1.35, z], this.stilts, [0, 0, 0], 8)
      }
    // A little ladder down to the water.
    for (let i = 0; i < 4; i++) cyl(0.025, 0.025, 0.5, '#8a5a3a', [HALF + 0.1, -0.45 - i * 0.22, 1.2], this.stilts, [Math.PI / 2, 0, 0], 6)
    for (const z of [0.95, 1.45]) cyl(0.03, 0.03, 1.1, '#8a5a3a', [HALF + 0.1, -0.75, z], this.stilts, [0, 0, 0], 6)

    // --- Lighthouse on a rocky islet -------------------------------------------------
    this.isle = group(this.group, [-5.4, WATER_Y, 0.9])
    for (const [x, z, r] of [
      [0, 0, 1.1],
      [0.8, 0.5, 0.7],
      [-0.7, 0.6, 0.6],
      [0.3, -0.8, 0.65],
    ]) {
      const rock = mesh(new THREE.IcosahedronGeometry(r, 0), toon('#5e5a66'), [x, r * 0.15, z], [x, z, 0], this.isle)
      rock.scale.y = 0.55
    }
    const tower = group(this.isle, [0, 0.45, 0])
    const bands = 6
    for (let i = 0; i < bands; i++) {
      const h = 0.45
      const r0 = 0.42 - (i / bands) * 0.14
      const r1 = 0.42 - ((i + 1) / bands) * 0.14
      cyl(r1, r0, h, i % 2 ? '#c0452f' : '#f3ece0', [0, i * h + h / 2, 0], tower, [0, 0, 0], 14)
    }
    const topY = bands * 0.45
    cyl(0.42, 0.42, 0.08, '#3a2e30', [0, topY + 0.04, 0], tower, [0, 0, 0], 14)
    this.lamp = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 12), glow('#fff3b8', 2.5), [0, topY + 0.26, 0], [0, 0, 0], tower)
    this.lamp.castShadow = false
    cyl(0.02, 0.32, 0.36, '#c0452f', [0, topY + 0.62, 0], tower, [0, 0, 0], 14)
    // The sweeping beam: two soft cones.
    this.beam = group(tower, [0, topY + 0.26, 0])
    const beamMat = new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    for (const s of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 4.5, 16, 1, true), beamMat)
      cone.geometry.translate(0, -2.25, 0)
      cone.rotation.z = (s * Math.PI) / 2
      this.beam.add(cone)
    }

    // --- Sailboat --------------------------------------------------------------------------
    this.boat = group(this.group, [4.6, WATER_Y, -2.2])
    const hull = mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.22, 10, 1), toon('#8a4a32'), [0, 0.08, 0], [0, 0, 0], this.boat)
    hull.scale.set(2.2, 1, 0.9)
    cyl(0.025, 0.025, 1.5, '#5a3a28', [0, 0.85, 0], this.boat, [0, 0, 0], 6)
    const sail = new THREE.Shape()
    sail.moveTo(0, 0)
    sail.lineTo(0.75, 0)
    sail.lineTo(0, 1.25)
    const sailMesh = mesh(new THREE.ShapeGeometry(sail), new THREE.MeshToonMaterial({ color: '#f3ece0', side: THREE.DoubleSide }), [0.03, 0.3, 0], [0, 0, 0], this.boat)
    void sailMesh

    // --- Rain ----------------------------------------------------------------------------------
    const N = 2200
    this.drops = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) this.respawn(i, true)
    const rg = new THREE.BufferGeometry()
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3))
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#c8d4e8', transparent: true, opacity: 0, depthWrite: false }))
    this.rain.frustumCulled = false
    this.group.add(this.rain)

    // --- Clouds ------------------------------------------------------------------------------------
    this.clouds = group(this.group)
    let s = 7
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    // Clouds sit behind the room (they show above it on screen, never over it).
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.8 + (i / 8) * Math.PI * 0.9 + (r() - 0.5) * 0.2
      const rad = 3.9 + r() * 1.6
      const c = group(this.clouds, [Math.cos(a) * rad, 3.5 + r() * 0.9, Math.sin(a) * rad])
      const m = new THREE.MeshLambertMaterial({ color: '#9aa0b0', transparent: true, opacity: 0, flatShading: true })
      this.cloudMats.push(m)
      for (let k = 0; k < 5; k++) {
        const puff = mesh(new THREE.IcosahedronGeometry(0.6 + r() * 0.6, 1), m, [(r() - 0.5) * 2.4, (r() - 0.5) * 0.4, (r() - 0.5) * 1.4], [0, 0, 0], c)
        puff.scale.y = 0.6
        puff.castShadow = false
      }
    }

    this.seaLight = new THREE.PointLight('#cfe0ff', 0, 30, 1)
    this.seaLight.position.set(0, 7, 0)
    this.group.add(this.seaLight)
  }

  private respawn(i: number, anywhere = false): void {
    const d = this.drops
    d[i * 3] = (Math.random() - 0.5) * 18
    d[i * 3 + 2] = (Math.random() - 0.5) * 18
    d[i * 3 + 1] = anywhere ? Math.random() * 9 - 1 : 7.5 + Math.random() * 1.5
  }

  update(w: WorldState): void {
    const { t, sea, rain, storm, tod } = w
    const T = w.animated ? t : 3

    // Ocean: swell, colour, whitecaps, foam round the stilts, soft round edge.
    this.ocean.visible = sea > 0.01
    this.stilts.visible = this.isle.visible = this.boat.visible = sea > 0.01
    if (this.ocean.visible) {
      const amp = 0.16 + storm * 0.34
      const pos = this.ocean.geometry.attributes.position as THREE.BufferAttribute
      const arr = pos.array as Float32Array
      const [deep, light] = storm > 0.5 ? STORM_WATER : WATER[tod]
      const cDeep = new THREE.Color(deep)
      const cLight = new THREE.Color(light)
      const foam = new THREE.Color('#f4f6f2')
      const tmp = new THREE.Color()
      for (let i = 0; i < pos.count; i++) {
        const x = this.base[i * 3]
        const z = this.base[i * 3 + 2]
        const h = swell(x, z, T, amp)
        arr[i * 3 + 1] = h
        const crest = THREE.MathUtils.clamp(h / amp * 0.5 + 0.5, 0, 1)
        tmp.copy(cDeep).lerp(cLight, crest ** 1.6)
        // Whitecaps in a storm; a foam ring where water meets the stilts.
        const edge = Math.max(Math.abs(x), Math.abs(z)) - HALF
        const ring = edge > -0.4 && edge < 0.5 ? 1 - Math.abs(edge - 0.05) / 0.45 : 0
        const cap = (0.45 + storm * 0.55) * THREE.MathUtils.smoothstep(crest, 0.8 - storm * 0.06, 0.95)
        tmp.lerp(foam, Math.min(1, ring * 0.6 * (0.6 + 0.4 * Math.sin(T * 2 + x * 3)) + cap))
        this.colors.set([tmp.r, tmp.g, tmp.b], i * 3)
      }
      pos.needsUpdate = true
      this.ocean.geometry.attributes.color.needsUpdate = true
      this.ocean.geometry.computeVertexNormals()
      this.ocean.position.y = WATER_Y - (1 - sea) * 0.6

      // Lighthouse beam at dusk, night and in storms.
      const on = tod !== 'day' || storm > 0.3
      this.beam.visible = on
      this.beam.rotation.y = T * 0.6
      ;(this.lamp.material as THREE.MeshBasicMaterial).color.set(on ? '#fff3b8' : '#c8d0d4').multiplyScalar(on ? 3 : 1)
      // The boat rides the swell (it heads home in a storm).
      this.boat.visible = sea > 0.01 && storm < 0.5
      const bx = 4.6 + Math.sin(T * 0.05) * 1.2
      const bz = -2.2
      this.boat.position.set(bx, WATER_Y + swell(bx, bz, T, amp) + 0.02, bz)
      this.boat.rotation.z = (swell(bx + 0.4, bz, T, amp) - swell(bx - 0.4, bz, T, amp)) * 0.9
      this.boat.rotation.x = (swell(bx, bz + 0.4, T, amp) - swell(bx, bz - 0.4, T, amp)) * 0.9
      this.isle.position.y = WATER_Y - (1 - sea) * 3
    }

    // Rain across the whole scene (none falls inside the room).
    const rm = this.rain.material as THREE.LineBasicMaterial
    rm.opacity = rain * (tod === 'day' && storm < 0.5 ? 0.75 : 0.55 + storm * 0.2)
    rm.color.set(tod === 'day' && storm < 0.5 ? '#5a6a8e' : '#c8d4e8')
    this.rain.visible = rain > 0.01
    if (this.rain.visible) {
      const n = this.drops.length / 3
      const active = Math.floor(n * (0.7 + storm * 0.3))
      const lines = (this.rain.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array
      const speed = 9 + storm * 5
      const slant = 0.18 + storm * 0.25
      const len = 0.35 + storm * 0.2
      const floorY = sea > 0.5 ? WATER_Y : -0.35
      for (let i = 0; i < n; i++) {
        const d = this.drops
        if (w.animated) {
          d[i * 3 + 1] -= speed * w.dt
          d[i * 3] += slant * speed * w.dt
        }
        let x = d[i * 3]
        let y = d[i * 3 + 1]
        const z = d[i * 3 + 2]
        const inRoom = Math.abs(x + 0.1) < HALF + 0.3 && Math.abs(z + 0.1) < HALF + 0.3 && y < 3.15
        if (y < floorY || x > 9 || inRoom) {
          this.respawn(i)
          x = d[i * 3]
          y = d[i * 3 + 1]
        }
        const o = i * 6
        if (i >= active) {
          lines.fill(0, o, o + 6)
          lines[o + 1] = lines[o + 4] = -50
          continue
        }
        lines[o] = x
        lines[o + 1] = y
        lines[o + 2] = z
        lines[o + 3] = x - slant * len
        lines[o + 4] = y + len
        lines[o + 5] = z
      }
      this.rain.geometry.attributes.position.needsUpdate = true
    }

    // Clouds roll in with the rain and drift slowly round.
    this.clouds.visible = rain > 0.01
    this.clouds.rotation.y = Math.sin(T * 0.02) * 0.12
    const cloudCol = new THREE.Color(storm > 0.5 ? '#4a4e62' : tod === 'night' ? '#4a4c66' : '#a4a8b8').lerp(new THREE.Color('#e8ecff'), w.flash * 0.7)
    for (const m of this.cloudMats) {
      m.opacity = rain * 0.95
      m.color.copy(cloudCol)
    }
    this.clouds.position.y = (1 - rain) * 2

    // Lightning: a jagged bolt from the clouds to the sea while it flashes.
    if (storm > 0.5 && w.flash > 0.3) {
      if (this.boltSeed !== w.bolt) {
        this.boltSeed = w.bolt
        if (this.bolt) {
          this.bolt.geometry.dispose()
          this.bolt.removeFromParent()
        }
        let s = w.bolt % 233280
        const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
        const side = r() < 0.5 ? -1 : 1
        let p = new THREE.Vector3(side * (3.5 + r() * 3), 6, -3 - r() * 3)
        const path = new THREE.CurvePath<THREE.Vector3>()
        while (p.y > WATER_Y) {
          const q = p.clone().add(new THREE.Vector3((r() - 0.5) * 0.9, -0.5 - r() * 0.6, (r() - 0.5) * 0.6))
          path.add(new THREE.LineCurve3(p, q))
          p = q
        }
        this.bolt = new THREE.Mesh(new THREE.TubeGeometry(path, path.curves.length * 2, 0.045, 5, false), this.boltMat)
        this.group.add(this.bolt)
      }
      if (this.bolt) this.bolt.visible = true
      this.boltMat.opacity = Math.min(1, w.flash * 1.4)
    } else if (this.bolt) this.bolt.visible = false
    this.seaLight.intensity = w.flash * 40 * storm
  }
}
