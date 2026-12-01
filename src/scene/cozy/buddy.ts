import * as THREE from 'three'
import { ball, box, capsule, cyl, glow, group, mesh } from './kit'

/**
 * Mochi, a little helper robot (an original design): a rounded sage-and-
 * cream TV head with a dark screen face and glowing eyes, a sprout for an
 * antenna, a pebble body and stubby arms. It hovers on a soft glow, blinks,
 * looks around, and bounces along when the radio plays.
 */

export interface BuddyAct {
  /** 0..1: paying attention to her (stops idly looking around). */
  attend: number
  /** 0..1: talking — the screen mouth chatters and it bounces. */
  talk: number
}

export interface Buddy {
  root: THREE.Group
  /** Anchor just above its head (for a speech bubble). */
  bubble: THREE.Object3D
  update: (t: number, o: { animated: boolean; music: boolean }, act?: BuddyAct) => void
}

export function buildBuddy(): Buddy {
  const root = group()
  const float = group(root)

  // Pebble body.
  const body = ball(0.13, '#f3e6c4', [0, 0.16, 0], float, [1, 0.9, 0.9], 18)
  void body
  box(0.12, 0.05, 0.02, '#8fb49a', [0, 0.17, 0.115], float, 0.01)
  // Stubby arms.
  const arms = [-1, 1].map((s) => {
    const a = group(float, [s * 0.14, 0.2, 0])
    capsule(0.035, 0.06, '#8fb49a', [s * 0.02, -0.04, 0], a, [0, 0, s * 0.5])
    return a
  })

  // TV head.
  const head = group(float, [0, 0.36, 0])
  const bubble = group(float, [0, 0.72, 0])
  box(0.34, 0.27, 0.27, '#8fb49a', [0, 0, 0], head, 0.08)
  box(0.27, 0.19, 0.02, '#2a2f3a', [0, -0.005, 0.13], head, 0.05)
  const eyes = [-1, 1].map((s) => {
    const e = ball(0.025, glow('#ffd27a', 2.4), [s * 0.06, 0.01, 0.145], head, [1, 1.25, 0.5], 10)
    e.castShadow = false
    return e
  })
  const smile = mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12, Math.PI), glow('#ffd27a', 2), [0, -0.045, 0.145], [0, 0, Math.PI], head)
  smile.castShadow = false
  for (const s of [-1, 1]) {
    const cheek = ball(0.018, glow('#ff9e9a', 1.6), [s * 0.1, -0.035, 0.143], head, [1, 0.6, 0.4], 8)
    cheek.castShadow = false
    // Ear bolts.
    cyl(0.035, 0.035, 0.03, '#f3e6c4', [s * 0.18, 0, 0], head, [0, 0, Math.PI / 2], 12)
  }
  // Sprout antenna with a glowing bud.
  const sprout = group(head, [0, 0.14, 0])
  cyl(0.008, 0.008, 0.1, '#6f8f4e', [0, 0.05, 0], sprout, [0, 0, 0], 6)
  for (const s of [-1, 1]) {
    const leaf = ball(0.03, '#86a65c', [s * 0.03, 0.09, 0], sprout, [1.4, 0.5, 0.8], 8)
    leaf.rotation.z = s * 0.5
  }
  const bud = ball(0.022, glow('#ffe8a8', 2.2), [0, 0.12, 0], sprout, [1, 1, 1], 8)
  bud.castShadow = false

  // Soft hover glow underneath.
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(0.12, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b0').multiplyScalar(1.6), transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }),
  )
  pad.rotation.x = -Math.PI / 2
  pad.position.y = 0.005
  root.add(pad)

  function update(t: number, o: { animated: boolean; music: boolean }, act: BuddyAct = { attend: 0, talk: 0 }): void {
    const T = o.animated ? t : 2
    const beat = o.music && o.animated ? Math.abs(Math.sin(T * Math.PI * (78 / 60))) : 0
    const hop = act.talk * Math.abs(Math.sin(T * 7)) * 0.05
    float.position.y = 0.12 + Math.sin(T * 1.3) * 0.025 + beat * 0.04 + hop
    float.rotation.y = Math.sin(T * 0.35) * 0.5 * (1 - act.attend)
    head.rotation.z = o.music ? Math.sin(T * Math.PI * (78 / 60)) * 0.12 : Math.sin(T * 0.6) * 0.05
    head.rotation.x = Math.sin(T * 0.45 + 1) * 0.08
    arms[0].rotation.z = o.music ? -0.3 - beat * 0.6 : -0.1 + Math.sin(T * 1.1) * 0.08
    arms[1].rotation.z = o.music ? 0.3 + beat * 0.6 : 0.1 - Math.sin(T * 1.1 + 1) * 0.08
    // Waving its little arms while it talks.
    arms[0].rotation.z -= act.talk * (0.6 + Math.sin(T * 10) * 0.35)
    arms[1].rotation.z += act.talk * (0.6 + Math.sin(T * 10 + 1) * 0.35)
    smile.scale.y = 1 + (o.animated ? act.talk * Math.abs(Math.sin(T * 14)) * 1.6 : 0)
    sprout.rotation.z = Math.sin(T * 1.7) * 0.15
    // Blink every few seconds; happy squint while music plays.
    const blink = o.animated && T % 4.2 < 0.12
    for (const e of eyes) e.scale.y = blink ? 0.2 : act.talk > 0.5 ? 0.55 : o.music ? 0.6 : 1.25
    ;(bud.material as THREE.MeshBasicMaterial).color.set('#ffe8a8').multiplyScalar(1.6 + Math.sin(T * 2) * 0.6)
    const s = 1 - (float.position.y - 0.12) * 2
    pad.scale.setScalar(s)
    ;(pad.material as THREE.MeshBasicMaterial).opacity = 0.25 + s * 0.1
  }

  update(0, { animated: false, music: false })
  return { root, bubble, update }
}
