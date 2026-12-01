import * as THREE from 'three'

/**
 * A tiny kit for building a stylised low-poly diorama: soft toon
 * materials (four gentle light bands, never pure black), rounded shapes,
 * and canvas-painted textures. Everything casts and receives shadows.
 */

let gradient: THREE.DataTexture | null = null

/** The toon ramp: shadow side stays warm and readable (no harsh black). */
function toonRamp(): THREE.DataTexture {
  if (gradient) return gradient
  const steps = [110, 160, 210, 255]
  const data = new Uint8Array(steps.length * 4)
  steps.forEach((v, i) => data.set([v, v, v, 255], i * 4))
  gradient = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat)
  gradient.minFilter = THREE.NearestFilter
  gradient.magFilter = THREE.NearestFilter
  gradient.generateMipmaps = false
  gradient.needsUpdate = true
  return gradient
}

const mats = new Map<string, THREE.MeshToonMaterial>()

export function toon(color: THREE.ColorRepresentation, opts: { map?: THREE.Texture; emissive?: THREE.ColorRepresentation; emissiveIntensity?: number } = {}): THREE.MeshToonMaterial {
  const key = opts.map || opts.emissive ? '' : String(color)
  if (key && mats.has(key)) return mats.get(key)!
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonRamp(), map: opts.map ?? null })
  if (opts.emissive !== undefined) {
    m.emissive = new THREE.Color(opts.emissive)
    m.emissiveIntensity = opts.emissiveIntensity ?? 1
  }
  if (key) mats.set(key, m)
  return m
}

/** Unlit glowing stuff (bulbs, lantern paper, screens) — bloom picks it up. */
export function glow(color: THREE.ColorRepresentation, intensity = 2): THREE.MeshBasicMaterial {
  const c = new THREE.Color(color).multiplyScalar(intensity)
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: false })
}

type V3 = [number, number, number]

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], parent?: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(...pos)
  m.rotation.set(...rot)
  m.castShadow = true
  m.receiveShadow = true
  parent?.add(m)
  return m
}

/** A box with softly bevelled edges (reads as "cosy", not "CAD"). */
export function rbox(w: number, h: number, d: number, r = 0.03): THREE.BufferGeometry {
  const rr = Math.min(r, w / 2, h / 2, d / 2)
  if (rr <= 0.001) return new THREE.BoxGeometry(w, h, d)
  const shape = new THREE.Shape()
  const x = -w / 2 + rr
  const y = -h / 2 + rr
  const iw = w - rr * 2
  const ih = h - rr * 2
  shape.moveTo(x, y - rr)
  shape.lineTo(x + iw, y - rr)
  shape.quadraticCurveTo(x + iw + rr, y - rr, x + iw + rr, y)
  shape.lineTo(x + iw + rr, y + ih)
  shape.quadraticCurveTo(x + iw + rr, y + ih + rr, x + iw, y + ih + rr)
  shape.lineTo(x, y + ih + rr)
  shape.quadraticCurveTo(x - rr, y + ih + rr, x - rr, y + ih)
  shape.lineTo(x - rr, y)
  shape.quadraticCurveTo(x - rr, y - rr, x, y - rr)
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: d - rr * 2,
    bevelEnabled: true,
    bevelThickness: rr,
    bevelSize: 0,
    bevelSegments: 2,
    curveSegments: 3,
  })
  g.translate(0, 0, -(d - rr * 2) / 2)
  g.computeVertexNormals()
  return g
}

export const box = (w: number, h: number, d: number, color: THREE.ColorRepresentation, pos: V3, parent: THREE.Object3D, r = 0.03, rot: V3 = [0, 0, 0]) =>
  mesh(rbox(w, h, d, r), toon(color), pos, rot, parent)

export const ball = (r: number, color: THREE.ColorRepresentation | THREE.Material, pos: V3, parent: THREE.Object3D, scale: V3 = [1, 1, 1], seg = 16) => {
  const m = mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.75)), color instanceof THREE.Material ? color : toon(color), pos, [0, 0, 0], parent)
  m.scale.set(...scale)
  return m
}

export const cyl = (rt: number, rb: number, h: number, color: THREE.ColorRepresentation | THREE.Material, pos: V3, parent: THREE.Object3D, rot: V3 = [0, 0, 0], seg = 16) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color instanceof THREE.Material ? color : toon(color), pos, rot, parent)

export const capsule = (r: number, len: number, color: THREE.ColorRepresentation | THREE.Material, pos: V3, parent: THREE.Object3D, rot: V3 = [0, 0, 0]) =>
  mesh(new THREE.CapsuleGeometry(r, len, 6, 14), color instanceof THREE.Material ? color : toon(color), pos, rot, parent)

export function group(parent?: THREE.Object3D, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): THREE.Group {
  const g = new THREE.Group()
  g.position.set(...pos)
  g.rotation.set(...rot)
  parent?.add(g)
  return g
}

/** Paint a texture on a canvas. */
export function painted(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...repeat)
  }
  return t
}

/** A low-poly leafy blob (plants, bushes): a few squashed icospheres. */
export function foliage(parent: THREE.Object3D, pos: V3, size: number, colors: string[], n = 5, seed = 1): THREE.Group {
  const g = group(parent, pos)
  let s = seed
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < n; i++) {
    const m = mesh(new THREE.IcosahedronGeometry(size * (0.45 + r() * 0.35), 0), toon(colors[i % colors.length]), [(r() - 0.5) * size, r() * size * 0.7, (r() - 0.5) * size], [r() * 3, r() * 3, 0], g)
    m.scale.y = 0.8
  }
  return g
}

/** Hanging pothos vines: little leaves strung along a drooping curve. */
export function vines(parent: THREE.Object3D, from: V3, drop: number, n: number, seed = 3): THREE.Group {
  const g = group(parent, from)
  let s = seed
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  const leafGeo = new THREE.SphereGeometry(0.055, 6, 4)
  for (let v = 0; v < n; v++) {
    const dx = (r() - 0.5) * 0.5
    const dz = (r() - 0.5) * 0.5
    const len = drop * (0.5 + r() * 0.6)
    for (let i = 0; i < 9; i++) {
      const u = i / 8
      const m = mesh(leafGeo, toon(i % 3 === 0 ? '#6f8f4e' : i % 3 === 1 ? '#86a65c' : '#5b7a3f'), [dx * u * 1.4 + (r() - 0.5) * 0.06, -len * u, dz * u * 1.4 + (r() - 0.5) * 0.06], [r() * 3, r() * 3, r()], g)
      m.scale.set(1.2, 0.5, 1)
      m.castShadow = false
    }
  }
  return g
}

let phoneTex: THREE.CanvasTexture | null = null

/** A cute phone screen: pink header, a cat video, chat bubbles, hearts. */
export function phoneScreen(): THREE.CanvasTexture {
  if (phoneTex) return phoneTex
  phoneTex = painted(128, 224, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#e9f6ff')
    g.addColorStop(1, '#ffe9f2')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#ff7aa2'
    c.fillRect(0, 0, w, 26)
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(16, 13, 7, 0, Math.PI * 2)
    c.fill()
    c.fillRect(30, 9, 50, 8)
    // "Video": a cat face on a warm card.
    c.fillStyle = '#ffd9a0'
    c.fillRect(10, 34, w - 20, 82)
    c.fillStyle = '#f29b4b'
    c.beginPath()
    c.arc(w / 2, 80, 24, 0, Math.PI * 2)
    c.moveTo(w / 2 - 22, 70)
    c.lineTo(w / 2 - 16, 46)
    c.lineTo(w / 2 - 4, 60)
    c.moveTo(w / 2 + 22, 70)
    c.lineTo(w / 2 + 16, 46)
    c.lineTo(w / 2 + 4, 60)
    c.fill()
    c.fillStyle = '#3b2420'
    for (const dx of [-9, 9]) {
      c.beginPath()
      c.arc(w / 2 + dx, 78, 3.5, 0, Math.PI * 2)
      c.fill()
    }
    // Chat bubbles.
    c.fillStyle = '#ffffff'
    c.fillRect(10, 126, 76, 20)
    c.fillStyle = '#ff9fbd'
    c.fillRect(42, 152, 76, 20)
    c.fillStyle = '#ffffff'
    c.fillRect(10, 178, 60, 20)
    // Hearts.
    c.fillStyle = '#ff4f7f'
    c.font = 'bold 20px sans-serif'
    c.fillText('♥', 96, 142)
    c.fillText('♥', 84, 200)
  })
  return phoneTex
}

/** Unlit textured screen, bright enough to bloom. */
export function screenMat(intensity = 2.2): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: phoneScreen(), color: new THREE.Color(1, 1, 1).multiplyScalar(intensity), toneMapped: false })
}
