import * as THREE from 'three'
import { ball, group, mesh, toon } from './kit'

/**
 * A round little sparrow on a ledge. It glances about and hops now and
 * then; seeds you feed it drop onto the ledge, it hops over and pecks them
 * up, then a heart floats up and it chirps. Tap it and it hops.
 */

export interface Ledge {
  /** World-space start and end of the line it can hop along. */
  a: THREE.Vector3
  b: THREE.Vector3
}

interface Seed {
  mesh: THREE.Mesh
  u: number
  y: number
  vy: number
  landed: boolean
}

interface Heart {
  sprite: THREE.Sprite
  age: number
}

function heartTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const c = cv.getContext('2d')!
  c.fillStyle = '#ff7a8a'
  c.beginPath()
  c.moveTo(32, 56)
  c.bezierCurveTo(4, 36, 6, 10, 22, 10)
  c.bezierCurveTo(28, 10, 32, 16, 32, 20)
  c.bezierCurveTo(32, 16, 36, 10, 42, 10)
  c.bezierCurveTo(58, 10, 60, 36, 32, 56)
  c.fill()
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export class Bird {
  readonly root = group()
  private body = group(this.root)
  private head: THREE.Group
  private wings: THREE.Mesh[] = []
  private ledge: Ledge = { a: new THREE.Vector3(), b: new THREE.Vector3(1, 0, 0) }
  private u = 0.5
  private facing = 1
  private yaw = 0
  private state: 'idle' | 'hop' | 'peck' = 'idle'
  private st = 0
  private hopFrom = 0.5
  private hopTo = 0.5
  private hopH = 0.06
  private pecks = 0
  private nextIdle = 2
  private seeds: Seed[] = []
  private hearts: Heart[] = []
  private target: Seed | null = null
  private heartTex = heartTexture()
  private seedGeo = new THREE.SphereGeometry(0.012, 6, 4)
  readonly hit: THREE.Mesh

  constructor(private onChirp: () => void) {
    const b = this.body
    ball(0.075, '#9c5f3c', [0, 0.07, 0], b, [1.15, 1, 1], 16)
    ball(0.06, '#f3dcb0', [0.025, 0.055, 0], b, [1, 0.9, 1.05], 14)
    // Tail.
    const tail = mesh(new THREE.ConeGeometry(0.035, 0.09, 6), toon('#6c3c27'), [-0.085, 0.09, 0], [0, 0, Math.PI / 2 + 0.6], b)
    tail.scale.z = 0.4
    for (const s of [-1, 1]) {
      const w = ball(0.045, '#7a4430', [-0.01, 0.08, s * 0.065], b, [1.3, 0.8, 0.35], 10)
      this.wings.push(w)
    }
    this.head = group(b, [0.055, 0.135, 0])
    ball(0.05, '#9c5f3c', [0, 0, 0], this.head, [1, 1, 1], 14)
    for (const s of [-1, 1]) {
      ball(0.011, '#2a1a1c', [0.03, 0.012, s * 0.035], this.head, [1, 1, 1], 6).castShadow = false
      ball(0.012, '#f29b8e', [0.025, -0.012, s * 0.04], this.head, [1, 0.6, 0.5], 6).castShadow = false
    }
    const beak = mesh(new THREE.ConeGeometry(0.014, 0.035, 6), toon('#f2a443'), [0.058, -0.004, 0], [0, 0, -Math.PI / 2], this.head)
    beak.castShadow = false
    for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.04), toon('#c0703a'), [0, 0.0, s * 0.025], [0, 0, 0], b)
    this.hit = mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ visible: false }), [0, 0.08, 0], [0, 0, 0], this.root)
    this.hit.castShadow = this.hit.receiveShadow = false
  }

  setLedge(l: Ledge): void {
    this.ledge = l
    for (const s of this.seeds) s.mesh.removeFromParent()
    this.seeds = []
    this.target = null
    this.state = 'idle'
    this.u = 0.5
    this.place()
  }

  private at(u: number, out = new THREE.Vector3()): THREE.Vector3 {
    return out.lerpVectors(this.ledge.a, this.ledge.b, u)
  }

  private len(): number {
    return this.ledge.a.distanceTo(this.ledge.b)
  }

  feed(): void {
    const side = Math.random() < 0.5 ? -1 : 1
    for (let i = 0; i < 3; i++) {
      const u = THREE.MathUtils.clamp(this.u + (side * (0.12 + Math.random() * 0.25) + (i - 1) * 0.03) * (1 / Math.max(0.5, this.len())), 0.05, 0.95)
      const m = new THREE.Mesh(this.seedGeo, toon('#e8c27a'))
      m.castShadow = true
      this.root.parent?.add(m)
      this.seeds.push({ mesh: m, u, y: 0.7 + i * 0.12, vy: 0, landed: false })
    }
  }

  tap(): void {
    if (this.state === 'idle') this.hop(this.u, 0.12)
    this.heart()
    this.onChirp()
  }

  private heart(): void {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.heartTex, transparent: true, depthWrite: false }))
    s.scale.setScalar(0.12)
    s.position.copy(this.root.position).add(new THREE.Vector3(0, 0.3, 0))
    this.root.parent?.add(s)
    this.hearts.push({ sprite: s, age: 0 })
  }

  private hop(to: number, h = 0.06): void {
    this.state = 'hop'
    this.st = 0
    this.hopFrom = this.u
    this.hopTo = THREE.MathUtils.clamp(to, 0.05, 0.95)
    this.hopH = h
    if (this.hopTo !== this.hopFrom) this.facing = this.hopTo > this.hopFrom ? 1 : -1
  }

  private place(lift = 0): void {
    this.at(this.u, this.root.position)
    this.root.position.y += lift
  }

  update(dt: number, t: number, animated: boolean): void {
    for (const s of this.seeds) {
      if (!s.landed) {
        s.vy -= 6 * dt
        s.y += s.vy * dt
        if (s.y <= 0.012) {
          s.y = 0.012
          s.landed = true
        }
      }
      this.at(s.u, s.mesh.position)
      s.mesh.position.y += s.y
    }
    for (const h of this.hearts) {
      h.age += dt
      h.sprite.position.y += dt * 0.25
      ;(h.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, 2.2 - h.age * 1.4)
    }
    this.hearts = this.hearts.filter((h) => {
      if (h.age < 1.6) return true
      h.sprite.removeFromParent()
      return false
    })

    this.st += dt
    let lift = 0
    let peck = 0
    const step = 0.14 / Math.max(0.5, this.len())
    if (this.state === 'hop') {
      const p = Math.min(1, this.st / 0.28)
      this.u = THREE.MathUtils.lerp(this.hopFrom, this.hopTo, p)
      lift = Math.sin(p * Math.PI) * this.hopH
      if (p >= 1) {
        this.state = 'idle'
        this.st = 0
      }
    } else if (this.state === 'peck') {
      const ph = this.st % 0.45
      peck = ph > 0.12 && ph < 0.3 ? 1 : 0
      if (this.st > 0.9) {
        if (this.target) {
          this.target.mesh.removeFromParent()
          this.seeds = this.seeds.filter((s) => s !== this.target)
        }
        this.target = null
        this.state = 'idle'
        this.st = 0
        if (!this.seeds.length) {
          this.heart()
          this.onChirp()
          this.nextIdle = t + 1.5
        }
      }
    } else {
      const landed = this.seeds.filter((s) => s.landed)
      if (landed.length) {
        landed.sort((a, b) => Math.abs(a.u - this.u) - Math.abs(b.u - this.u))
        const s = landed[0]
        const d = s.u - this.u
        if (Math.abs(d) < step * 0.8) {
          this.facing = d >= 0 ? 1 : -1
          this.target = s
          this.state = 'peck'
          this.st = 0
          this.pecks = 0
        } else if (this.st > 0.1) this.hop(this.u + Math.sign(d) * Math.min(step, Math.abs(d) - step * 0.5))
      } else if (animated && t > this.nextIdle) {
        const r = Math.random()
        if (r < 0.4) this.facing *= -1
        else if (r < 0.8) this.hop(this.u + (Math.random() < 0.5 ? -1 : 1) * step * (1 + Math.random()))
        this.nextIdle = t + 2.5 + Math.random() * 4
      }
    }
    void this.pecks

    this.place(lift)
    // Turn toward the direction of travel, three-quarters to the viewer.
    const dir = new THREE.Vector3().subVectors(this.ledge.b, this.ledge.a).normalize()
    const base = Math.atan2(-dir.z, dir.x)
    const want = this.facing === 1 ? base : base + Math.PI
    this.yaw += (want - this.yaw) * Math.min(1, dt * 10)
    this.root.rotation.y = this.yaw
    // Little life: bob, head tilts, wing flutter while airborne.
    const T = animated ? t : 0
    this.body.position.y = lift > 0 ? 0 : Math.abs(Math.sin(T * 1.4)) * 0.004
    this.head.rotation.z = peck ? -0.9 : Math.sin(T * 0.7) * 0.12
    this.head.rotation.x = Math.sin(T * 0.5 + 1) * 0.25
    this.head.position.x = 0.055 + peck * 0.02
    this.head.position.y = 0.135 - peck * 0.05
    for (const [i, w] of this.wings.entries()) w.rotation.x = lift > 0 ? Math.sin(t * 40) * 0.6 * (i ? 1 : -1) : 0
  }
}
