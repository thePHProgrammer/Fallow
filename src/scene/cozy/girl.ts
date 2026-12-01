import * as THREE from 'three'
import { ball, box, capsule, cyl, group, mesh, screenMat, toon } from './kit'

/**
 * The girl: chibi proportions, messy bun, cream-and-pink headphones, a
 * big green hoodie with a pink-lined hood. Built facing +z with the hips
 * at the origin (sitting). Arms are two capsules placed between shoulder,
 * elbow and hand each frame, so poses are just hand positions.
 */

export type Pose = 'write' | 'eat'

const SKIN = '#f6cdb5'
const SKIN_SH = '#eab39c'
const HAIR = '#4a2a26'
const HOODIE = '#3f6b4a'
const HOOD_IN = '#e8948c'
const CREAM = '#f3e6c4'
const PINK = '#e5837b'
const PANTS = '#3c3a52'

const UP = new THREE.Vector3(0, 1, 0)
const tmp = new THREE.Vector3()

function segment(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number): void {
  tmp.subVectors(b, a)
  const len = tmp.length()
  m.position.addVectors(a, b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(UP, tmp.normalize())
  m.scale.set(1, len / (1 + r * 2) + 0.0001, 1)
}

/** What the director asks of her this frame (all optional; defaults = sitting at her task). */
export interface GirlAct {
  /** 1 = seated at her task, 0 = standing. */
  sit: number
  /** Walk cycle phase (radians) and how much she's walking (0..1). */
  walkPhase: number
  walk: number
  /** 0..1: phone held up in both hands. */
  phone: number
  /** 0..1: talking (mouth moves, a little hand wave). */
  talk: number
  /** Head turn (radians, + = her left) and extra nod down. */
  lookYaw: number
  lookPitch: number
}

export const restingAct = (): GirlAct => ({ sit: 1, walkPhase: 0, walk: 0, phone: 0, talk: 0, lookYaw: 0, lookPitch: 0 })

export interface Girl {
  root: THREE.Group
  /** Anchor just above her head (for a speech bubble). */
  bubble: THREE.Object3D
  /** Height of her hips above her feet when standing (local units). */
  standHeight: number
  update: (t: number, o: { animated: boolean; music: boolean }, act?: GirlAct) => void
}

export function buildGirl(pose: Pose): Girl {
  const root = group()

  // --- Legs: hip → knee → ankle, posed each frame (sit, stand, walk) ----------
  const L1 = 0.27
  const L2 = 0.3
  const legs = [-1, 1].map((s) => {
    const thigh = mesh(new THREE.CapsuleGeometry(0.085, 1, 4, 10), toon(PANTS))
    const shin = mesh(new THREE.CapsuleGeometry(0.07, 1, 4, 10), toon(PANTS))
    const shoe = ball(0.075, CREAM, [0, 0, 0], root, [1, 0.6, 1.5])
    root.add(thigh, shin)
    return { s, thigh, shin, shoe, hip: new THREE.Vector3(s * 0.095, 0.02, 0), knee: new THREE.Vector3(), ankle: new THREE.Vector3() }
  })
  const standHeight = L1 + L2 + 0.045 - 0.02

  // --- Torso: a slouchy hoodie ------------------------------------------------
  const torso = group(root, [0, 0.05, 0])
  const lean = pose === 'write' ? 0.28 : 0.22
  torso.rotation.x = lean
  const body = capsule(0.19, 0.2, HOODIE, [0, 0.22, 0], torso)
  body.scale.set(1.08, 1, 0.92)
  // Kangaroo pocket and a hem band.
  mesh(new THREE.CylinderGeometry(0.205, 0.2, 0.07, 18), toon('#365e41'), [0, 0.06, 0], [0, 0, 0], torso)
  // Hood bunched around the neck: green outside, pink lining showing.
  const hood = mesh(new THREE.TorusGeometry(0.13, 0.065, 10, 22), toon(HOODIE), [0, 0.45, -0.03], [Math.PI / 2 + 0.25, 0, 0], torso)
  hood.scale.set(1, 1.1, 1)
  mesh(new THREE.TorusGeometry(0.115, 0.035, 8, 22), toon(HOOD_IN), [0, 0.48, -0.035], [Math.PI / 2 + 0.25, 0, 0], torso)
  // Drawstrings.
  for (const s of [-1, 1]) cyl(0.008, 0.008, 0.12, CREAM, [s * 0.05, 0.36, 0.16], torso, [0.25, 0, 0], 6)

  // --- Head ----------------------------------------------------------------------
  const neck = group(torso, [0, 0.5, 0.01])
  const head = group(neck, [0, 0.03, 0])
  const bubble = group(head, [0, 0.62, 0])
  const face = ball(0.21, SKIN, [0, 0.19, 0], head, [1, 0.96, 0.97], 24)
  face.castShadow = true
  // Hair: a cap over the back and sides that leaves the face open.
  const cap = mesh(
    new THREE.SphereGeometry(0.228, 28, 18, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.82),
    toon(HAIR),
    [0, 0.2, -0.01],
    [0, 0, 0],
    head,
  )
  cap.material = toon(HAIR)
  ;(cap.material as THREE.Material).side = THREE.DoubleSide
  mesh(new THREE.SphereGeometry(0.226, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), toon(HAIR), [0, 0.205, 0.0], [0, 0, 0], head)
  // Bangs: soft clumps across the forehead.
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.32
    const b = ball(0.07, HAIR, [Math.sin(a) * 0.17, 0.3 - Math.abs(i - 2) * 0.012, Math.cos(a) * 0.16], head, [1, 1.25, 0.6], 10)
    b.rotation.z = -a * 0.6
  }
  // Side locks framing the face.
  for (const s of [-1, 1]) ball(0.06, HAIR, [s * 0.185, 0.12, 0.08], head, [0.6, 1.6, 0.8], 10)
  // Messy bun with a pink tie.
  ball(0.095, HAIR, [0, 0.42, -0.08], head, [1, 0.9, 1], 14)
  ball(0.05, HAIR, [0.05, 0.47, -0.05], head, [1, 1, 1], 8)
  mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 14), toon(PINK), [0, 0.355, -0.07], [Math.PI / 2 + 0.3, 0, 0], head)

  // Face: content, half-closed eyes looking down; blush; tiny mouth.
  const eyeMat = toon('#3a2224')
  const eyes: THREE.Mesh[] = []
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12, Math.PI), eyeMat, [s * 0.075, 0.17, 0.198], [0, s * 0.35, Math.PI], head)
    e.castShadow = false
    eyes.push(e)
    const lash = mesh(new THREE.BoxGeometry(0.018, 0.008, 0.01), eyeMat, [s * 0.108, 0.175, 0.185], [0, s * 0.4, s * 0.5], head)
    lash.castShadow = false
    const blush = ball(0.035, '#f29b8e', [s * 0.12, 0.115, 0.17], head, [1, 0.55, 0.4], 10)
    blush.castShadow = false
  }
  const mouth = ball(0.012, '#c46c6d', [0, 0.085, 0.205], head, [1.4, 0.7, 0.6], 6)
  mouth.castShadow = false
  ball(0.018, SKIN_SH, [0, 0.135, 0.212], head, [1, 0.8, 0.8], 6).castShadow = false

  // Headphones: band over the top, chunky cups with pink pads.
  mesh(new THREE.TorusGeometry(0.245, 0.022, 8, 28, Math.PI), toon(CREAM), [0, 0.2, -0.02], [0, 0, 0], head)
  for (const s of [-1, 1]) {
    cyl(0.078, 0.078, 0.07, CREAM, [s * 0.225, 0.19, -0.02], head, [0, 0, Math.PI / 2], 18)
    cyl(0.055, 0.055, 0.02, PINK, [s * 0.263, 0.19, -0.02], head, [0, 0, Math.PI / 2], 18)
    cyl(0.06, 0.06, 0.02, '#f6a99f', [s * 0.19, 0.19, -0.02], head, [0, 0, Math.PI / 2], 18)
  }

  // --- Arms ------------------------------------------------------------------------
  const sleeve = toon(HOODIE)
  const armR = 0.07
  const mkArm = () => ({
    upper: mesh(new THREE.CapsuleGeometry(armR, 1, 4, 10), sleeve),
    lower: mesh(new THREE.CapsuleGeometry(armR * 0.9, 1, 4, 10), sleeve),
    cuff: mesh(new THREE.TorusGeometry(0.055, 0.02, 6, 12), toon('#365e41')),
    hand: ball(0.058, SKIN, [0, 0, 0], root, [1, 0.85, 1.1], 12),
  })
  const arms = [mkArm(), mkArm()]
  for (const a of arms) root.add(a.upper, a.lower, a.cuff)

  // Chopsticks and noodles (ramen pose only).
  const sticks = group(root)
  const noodles = group(sticks)
  if (pose === 'eat') {
    for (const dx of [-0.012, 0.012]) cyl(0.006, 0.004, 0.32, '#c8955a', [dx, 0, 0.14], sticks, [Math.PI / 2, 0, 0], 5)
    for (let i = 0; i < 3; i++) cyl(0.006, 0.006, 0.16, '#f1d48a', [(i - 1) * 0.012, -0.08, 0.28], noodles, [0, 0, 0], 4)
  } else {
    // A pencil in the writing hand.
    cyl(0.01, 0.01, 0.17, '#f2c14e', [0, 0, 0.06], sticks, [Math.PI / 2 - 0.5, 0, 0], 6)
    cyl(0.004, 0.01, 0.03, '#3a2224', [0, -0.04, 0.14], sticks, [Math.PI / 2 - 0.5, 0, 0], 6)
  }

  // Her phone (pink case, glowing screen) — shown while she holds it up.
  // Big and bright so it reads from the overhead camera; it lights her face.
  const phone = group(root)
  box(0.2, 0.34, 0.028, '#ff8fb0', [0, 0, 0], phone, 0.03)
  const screen = mesh(new THREE.PlaneGeometry(0.17, 0.3), screenMat(1.45), [0, 0, 0.0155], [0, 0, 0], phone)
  screen.castShadow = false
  // Little camera bump and a charm on the back.
  ball(0.022, '#fff3c4', [0.05, 0.12, -0.02], phone, [1, 1, 0.5], 8)
  phone.visible = false
  // Kept in the scene at zero (adding/removing lights recompiles shaders).
  const phoneLight = new THREE.PointLight('#9fd4ff', 0, 0.7, 2)
  root.add(phoneLight)

  const shoulder = [new THREE.Vector3(), new THREE.Vector3()]
  const elbow = [new THREE.Vector3(), new THREE.Vector3()]
  const hand = [new THREE.Vector3(), new THREE.Vector3()]

  const tmpA = new THREE.Vector3()
  const standHand = [new THREE.Vector3(), new THREE.Vector3()]
  const standElbow = [new THREE.Vector3(), new THREE.Vector3()]
  const phoneHand = [new THREE.Vector3(), new THREE.Vector3()]
  const phoneElbow = [new THREE.Vector3(), new THREE.Vector3()]

  function update(t: number, o: { animated: boolean; music: boolean }, act: GirlAct = restingAct()): void {
    const T = o.animated ? t : 3
    const sit = act.sit
    const stand = 1 - sit
    const busy = sit * (1 - act.phone) // still doing her task (writing / eating)
    // Breathing, and a little nod with the beat when the radio plays.
    const breath = Math.sin(T * 1.6) * 0.012
    torso.rotation.x = lean * sit + 0.04 * stand + act.phone * 0.06 + breath
    body.scale.y = 1 + breath * 0.6
    const beat = o.music && o.animated ? Math.max(0, Math.sin(T * Math.PI * 2 * (78 / 60))) ** 3 * 0.06 : 0
    let headTilt = 0.32
    let lift = 0

    if (pose === 'write') {
      // Right hand writes on the page; left hand props the chin.
      const w = o.animated ? T * 3.2 : 0
      hand[0].set(-0.06 + Math.sin(w) * 0.03 + ((T * 0.15) % 0.08), 0.29 + Math.abs(Math.sin(w * 2)) * 0.008, 0.5 + Math.cos(w) * 0.01)
      elbow[0].set(-0.24, 0.24, 0.22)
      hand[1].set(0.05, 0.48, 0.3)
      elbow[1].set(0.2, 0.28, 0.32)
      headTilt = 0.3 + Math.sin(T * 0.4) * 0.03
    } else {
      // Dip into the bowl, lift noodles toward the mouth, hold, lower.
      const c = o.animated ? T % 6 : 2
      lift = c < 1.2 ? 0 : c < 2 ? (c - 1.2) / 0.8 : c < 4.2 ? 1 : c < 5 ? 1 - (c - 4.2) / 0.8 : 0
      lift = lift * lift * (3 - 2 * lift) * busy
      hand[0].set(-0.08, 0.36 + lift * 0.17, 0.48 - lift * 0.12)
      elbow[0].set(-0.26, 0.3, 0.2)
      // Left hand steadies the bowl.
      hand[1].set(0.1, 0.33, 0.52)
      elbow[1].set(0.24, 0.3, 0.26)
      headTilt = 0.38 - lift * 0.12
    }

    // Standing: arms swing with the walk; the left hand waves while she talks.
    const ph = act.walkPhase
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      const swing = Math.sin(ph + (i === 0 ? 0 : Math.PI)) * 0.13 * act.walk
      standHand[i].set(s * 0.25, 0.12, 0.07 + swing)
      standElbow[i].set(s * 0.25, 0.28, 0.0 + swing * 0.4)
    }
    if (act.talk > 0) {
      const wave = Math.sin(T * 9) * 0.06
      standHand[1].lerp(tmpA.set(0.3 + wave, 0.62, 0.18), act.talk)
      standElbow[1].lerp(tmpA.set(0.32, 0.36, 0.08), act.talk)
    }
    // Phone: held in both hands in front of her chest, thumb scrolling.
    const scroll = o.animated ? Math.sin(T * 5) * 0.008 : 0
    const py = sit > 0.5 ? 0.36 : 0.34
    const pz = sit > 0.5 ? 0.5 : 0.34
    phoneHand[0].set(-0.1, py + scroll, pz)
    phoneHand[1].set(0.1, py, pz)
    phoneElbow[0].set(-0.22, 0.22, 0.14)
    phoneElbow[1].set(0.22, 0.22, 0.14)

    for (let i = 0; i < 2; i++) {
      hand[i].lerp(standHand[i], stand).lerp(phoneHand[i], act.phone)
      elbow[i].lerp(standElbow[i], stand).lerp(phoneElbow[i], act.phone)
    }

    headTilt = headTilt * sit + (0.06 + act.lookPitch) * stand
    headTilt += (0.5 - headTilt) * act.phone
    head.rotation.x = headTilt + beat
    neck.rotation.y = act.lookYaw
    head.rotation.z = o.music && o.animated ? Math.sin(T * Math.PI * (78 / 60)) * 0.03 : 0
    // Mouth: a little "o" while talking.
    const m = act.talk > 0 && o.animated ? 0.6 + Math.abs(Math.sin(T * 13)) * 1.6 * act.talk : 0.7
    mouth.scale.set(1.4, m, 0.6)

    // Legs: seated (thigh forward, shin down) ↔ standing, with a walk cycle.
    for (const L of legs) {
      const lp = ph + (L.s < 0 ? 0 : Math.PI)
      const a = 1.5 * sit + stand * Math.sin(lp) * 0.42 * act.walk
      const b = 1.45 * sit + stand * Math.max(0, Math.cos(lp)) * 0.6 * act.walk
      L.hip.set(L.s * 0.095, 0.02, 0)
      L.knee.set(L.hip.x, L.hip.y - Math.cos(a) * L1, L.hip.z + Math.sin(a) * L1)
      L.ankle.set(L.knee.x, L.knee.y - Math.cos(a - b) * L2, L.knee.z + Math.sin(a - b) * L2)
      segment(L.thigh, L.hip, L.knee, 0.085)
      segment(L.shin, L.knee, L.ankle, 0.07)
      L.shoe.position.set(L.ankle.x, L.ankle.y - 0.02, L.ankle.z + 0.05)
    }

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      shoulder[i].set(s * 0.18, 0.4, 0.02).applyEuler(torso.rotation).add(torso.position)
      const a = arms[i]
      segment(a.upper, shoulder[i], elbow[i], armR)
      segment(a.lower, elbow[i], hand[i], armR * 0.9)
      a.hand.position.copy(hand[i])
      a.cuff.position.lerpVectors(elbow[i], hand[i], 0.86)
      a.cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tmp.subVectors(hand[i], elbow[i]).normalize())
    }
    sticks.position.copy(hand[0])
    sticks.rotation.set(pose === 'eat' ? 0.5 - lift * 0.4 : 0.2, 0.25, 0)
    sticks.visible = busy > 0.6
    noodles.visible = pose === 'eat' && lift > 0.25

    phone.visible = act.phone > 0.4
    phoneLight.intensity = phone.visible ? act.phone * 0.35 : 0
    phoneLight.position.set(0, 0.5, 0.62)
    if (phone.visible) {
      phone.position.addVectors(hand[0], hand[1]).multiplyScalar(0.5)
      phone.position.y += 0.06
      phone.position.z += 0.02
      // Screen tilted up and back, toward her face.
      phone.rotation.set(-1.85, 0, 0)
    }
    for (const e of eyes) e.scale.y = 1
  }

  update(0, { animated: false, music: false })
  return { root, bubble, standHeight, update }
}
