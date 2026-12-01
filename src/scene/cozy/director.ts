import * as THREE from 'three'
import { restingAct, type Girl, type GirlAct } from './girl'
import type { Buddy, BuddyAct } from './buddy'
import type { PlaceState } from './room'

/**
 * The little life between the girl and Mochi. Every so often she puts her
 * pencil down and does something: walks over to Mochi for a chat, chats
 * from her seat, or picks up her phone. Mochi turns to her and answers.
 * Lines show as speech bubbles (drawn by the scene as HTML over the canvas).
 *
 * Everything here is a queue of small timed steps. Calm Mode / reduced
 * motion: she stays seated at her task and nobody talks.
 */

export type Speaker = 'girl' | 'mochi'

export interface Bubble {
  who: Speaker
  text: string
  anchor: THREE.Object3D
}

export interface Cast {
  /** Objects you can tap to start a chat. */
  hits: THREE.Object3D[]
  /** Start a chat now (if she isn't already busy). */
  poke: () => void
  /** The speech bubble showing right now, if any. */
  bubble: () => Bubble | null
}

export interface DirectorSetup {
  girl: Girl
  buddy: Buddy
  /** Her seat (root position) and the way she faces when sitting. */
  seat: THREE.Vector3
  seatYaw: number
  /** Floor height where she'd stand. Only used with a path. */
  floorY?: number
  /** Waypoints (x, z) from her seat to a spot beside Mochi; omit if she can't walk there. */
  path?: THREE.Vector3[]
  /** Her phone lying on the table, hidden while it's in her hands. */
  tablePhone?: THREE.Object3D
  /** Mochi's resting heading. */
  buddyYaw: number
}

interface Step {
  dur: number
  start?: () => void
  tick?: (k: number, dt: number) => void
  end?: () => void
}

// --- Lines ---------------------------------------------------------------------

type Pair = [string, string]

const CHATS: Pair[] = [
  ["Mochi, how's my focus today?", "You're doing amazing! 🌱"],
  ['I’m getting a little sleepy…', 'Tea refill? ☕ Beep boop!'],
  ['Do robots ever dream?', 'Only about snacks 🍙 and you!'],
  ['I finished a whole page!', 'Yaaay!! ✨ *happy beeps*'],
  ['Tell me a joke, Mochi.', 'Why did the robot nap? Low battery 🔋'],
  ['Should I take a break?', 'After this one! You got this 💪'],
  ['Thanks for keeping me company.', 'Always! That’s my job 💛'],
  ['Mochi, are you watering your sprout?', 'It grows when YOU focus 🌿'],
  ['What should I study next?', 'One small thing at a time 🐢'],
]
const MUSIC: Pair[] = [
  ['Ooh, I love this song.', '♪ Beep-bop-boop ♪'],
  ['Mochi, are you dancing?', 'I can’t help it! 🎶'],
]
const RAIN: Pair[] = [
  ['Listen to that rain…', 'Cozy mode: ON 🌧️'],
  ['Glad we’re inside today.', 'Warm and dry! ☔'],
]
const SEA: Pair[] = [
  ['We’re on the sea, Mochi!', 'Ahoy! ⛵ Don’t let me get wet!'],
  ['The lighthouse is so pretty.', 'It’s watching over us 🌊'],
]
const NIGHT: Pair[] = [
  ['It’s getting late…', 'Just a bit more, then sleep 🌙'],
  ['Look at all the stars.', 'Make a wish! ⭐'],
]
const PHONE: Pair[] = [
  ['omg this cat video 😹', 'Show me show me! 👀'],
  ['12 new messages… 📱', 'Phone break: 2 minutes max! ⏰'],
  ['aww look at this puppy 🐶', 'Cute!! ✨'],
  ['ok… just one more video', 'Beep! Back to focus soon 🌱'],
  ['My friend says hi! 👋', 'Hi friend! *waves* 🤖'],
]
const HELLO: Pair[] = [
  ['Hehe, hi Mochi!', 'Hi hi! 👋 Need anything?'],
  ['Mochi, you’re the best.', '*blushes in binary* 💕'],
]

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]
const ease = (k: number) => k * k * (3 - 2 * k)
const rand = (a: number, b: number) => a + Math.random() * (b - a)

function wrap(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

const SAY_MIN = 2.6

/** Long enough to read, short enough to stay light. */
const sayTime = (text: string) => Math.max(SAY_MIN, 1.4 + text.length * 0.06)

export class Director implements Cast {
  private girl: Girl
  private buddy: Buddy
  private setup: DirectorSetup
  private act: GirlAct = restingAct()
  private bAct: BuddyAct = { attend: 0, talk: 0 }
  private attendTarget = 0
  private pos = new THREE.Vector3()
  private yaw = 0
  private yawTarget = 0
  private buddyYaw = 0
  private lookTarget = 0
  private steps: Step[] = []
  private cur: Step | null = null
  private clock = 0
  private said: { who: Speaker; text: string } | null = null
  private standY: number
  private weather: PlaceState['weather'] | null = null
  private music = false
  private busy = false
  private wasAnimated = true

  constructor(setup: DirectorSetup) {
    this.setup = setup
    this.girl = setup.girl
    this.buddy = setup.buddy
    const s = this.girl.root.scale.y
    this.standY = (setup.floorY ?? 0) + this.girl.standHeight * s
    this.rest()
    this.queue({ dur: rand(4, 7) }) // something soon after it loads
    this.busy = false
  }

  get hits(): THREE.Object3D[] {
    return [this.girl.root, this.buddy.root]
  }

  bubble(): Bubble | null {
    if (!this.said) return null
    return { ...this.said, anchor: this.said.who === 'girl' ? this.girl.bubble : this.buddy.bubble }
  }

  poke(): void {
    if (this.busy || !this.wasAnimated) return
    this.steps = []
    this.cur = null
    this.planActivity(true)
  }

  /** Back to her seat, doing her task; nobody talking. */
  private rest(): void {
    this.steps = []
    this.cur = null
    this.said = null
    this.act = restingAct()
    this.bAct = { attend: 0, talk: 0 }
    this.attendTarget = 0
    this.pos.copy(this.setup.seat)
    this.yaw = this.yawTarget = this.setup.seatYaw
    this.buddyYaw = this.setup.buddyYaw
    this.lookTarget = 0
    if (this.setup.tablePhone) this.setup.tablePhone.visible = true
  }

  private queue(...s: Step[]): void {
    this.steps.push(...s)
  }

  // --- Building blocks -----------------------------------------------------------

  private wait(dur: number): Step {
    return { dur }
  }

  private say(who: Speaker, text: string): Step {
    return {
      dur: sayTime(text),
      start: () => {
        this.said = { who, text }
      },
      tick: (k) => {
        const on = k < 0.8 ? 1 : 0
        if (who === 'girl') this.act.talk = on
        else this.bAct.talk = on
      },
      end: () => {
        this.said = null
        this.act.talk = 0
        this.bAct.talk = 0
      },
    }
  }

  private gap(): Step {
    return this.wait(0.35)
  }

  private standUp(): Step {
    const y0 = this.setup.seat.y
    return {
      dur: 1.1,
      tick: (k) => {
        const e = ease(k)
        this.act.sit = 1 - e
        this.pos.y = y0 + (this.standY - y0) * e
      },
    }
  }

  private sitDown(): Step {
    const y0 = this.setup.seat.y
    return {
      dur: 1.1,
      start: () => {
        this.yawTarget = this.setup.seatYaw
      },
      tick: (k) => {
        const e = ease(k)
        this.act.sit = e
        this.pos.y = this.standY + (y0 - this.standY) * e
        this.pos.x += (this.setup.seat.x - this.pos.x) * Math.min(1, k * 2)
        this.pos.z += (this.setup.seat.z - this.pos.z) * Math.min(1, k * 2)
      },
    }
  }

  private walk(to: THREE.Vector3): Step {
    const from = new THREE.Vector3()
    const speed = 0.6
    const step: Step = {
      dur: 1,
      start: () => {
        from.copy(this.pos)
        const dx = to.x - from.x
        const dz = to.z - from.z
        step.dur = Math.max(0.3, Math.hypot(dx, dz) / speed)
        this.yawTarget = Math.atan2(dx, dz)
      },
      tick: (k, dt) => {
        this.pos.x = from.x + (to.x - from.x) * k
        this.pos.z = from.z + (to.z - from.z) * k
        this.act.walk = Math.min(1, this.act.walk + dt * 5)
        this.act.walkPhase += dt * 9
      },
      end: () => {
        this.act.walk = 0
      },
    }
    return step
  }

  private faceBuddy(): Step {
    return {
      dur: 0.6,
      start: () => {
        const b = this.buddy.root.position
        this.yawTarget = Math.atan2(b.x - this.pos.x, b.z - this.pos.z)
        this.attendTarget = 1
        // Look down a little at the small robot.
        this.act.lookPitch = 0.22
      },
    }
  }

  private lookAtBuddy(on: boolean): Step {
    return {
      dur: 0.6,
      start: () => {
        if (on) {
          const b = this.buddy.root.position
          const want = wrap(Math.atan2(b.x - this.pos.x, b.z - this.pos.z) - this.yaw)
          this.lookTarget = THREE.MathUtils.clamp(want, -1.1, 1.1)
        } else this.lookTarget = 0
        this.attendTarget = on ? 1 : 0
      },
    }
  }

  private phone(up: boolean): Step {
    return {
      dur: 0.8,
      tick: (k) => {
        const e = ease(k)
        this.act.phone = up ? e : 1 - e
        if (this.setup.tablePhone) this.setup.tablePhone.visible = this.act.phone < 0.4
      },
    }
  }

  private lines(): Pair[] {
    const w = this.weather
    let pool = [...CHATS]
    if (this.music) pool = pool.concat(MUSIC, MUSIC)
    if (w?.view === 'rain' || w?.view === 'storm') pool = pool.concat(RAIN, RAIN)
    if (w?.view === 'sea' || w?.view === 'storm') pool = pool.concat(SEA, SEA)
    if (w?.tod === 'night') pool = pool.concat(NIGHT)
    return pool
  }

  private conversation(first = pick(this.lines())): Step[] {
    const out: Step[] = [this.say('girl', first[0]), this.gap(), this.say('mochi', first[1])]
    if (Math.random() < 0.45) {
      const more = pick(this.lines().filter((p) => p !== first))
      out.push(this.wait(0.8), this.say('girl', more[0]), this.gap(), this.say('mochi', more[1]))
    }
    return out
  }

  // --- Activities ---------------------------------------------------------------------

  private planActivity(poked = false): void {
    this.busy = true
    const path = this.setup.path
    const r = Math.random()
    const opener = poked ? pick(HELLO) : undefined

    if (path && path.length && (poked ? r < 0.7 : r < 0.5)) {
      // Walk over to Mochi, chat, walk back, sit down.
      const there = path.map((p) => this.walk(p))
      const back = [...path].reverse().slice(1).map((p) => this.walk(p))
      this.queue(
        this.standUp(),
        ...there,
        this.faceBuddy(),
        ...this.conversation(opener),
        this.wait(0.6),
        {
          dur: 0.1,
          start: () => {
            this.attendTarget = 0
            this.act.lookPitch = 0
          },
        },
        ...back,
        this.walk(new THREE.Vector3(this.setup.seat.x, 0, this.setup.seat.z)),
        this.sitDown(),
      )
    } else if (!poked && r < 0.78) {
      // Phone break at her seat.
      const p = pick(PHONE)
      this.queue(
        this.phone(true),
        this.wait(rand(1.5, 3)),
        this.say('girl', p[0]),
        this.lookAtBuddy(true),
        this.say('mochi', p[1]),
        this.lookAtBuddy(false),
        this.wait(rand(1.5, 3)),
        this.phone(false),
      )
    } else {
      // Chat from her seat.
      this.queue(this.lookAtBuddy(true), ...this.conversation(opener), this.wait(0.4), this.lookAtBuddy(false))
    }
    this.queue({
      dur: 0.1,
      end: () => {
        this.busy = false
      },
    })
    this.queue(this.wait(rand(14, 28)))
  }

  // --- Per frame -----------------------------------------------------------------------

  update(T: number, s: PlaceState): void {
    const dt = s.animated ? Math.min(0.1, s.dt) : 0
    this.weather = s.weather
    this.music = s.music

    if (!s.animated) {
      if (this.wasAnimated) this.rest()
      this.wasAnimated = false
      this.apply(T, s, 0)
      return
    }
    if (!this.wasAnimated) {
      this.wasAnimated = true
      this.busy = false
      this.queue(this.wait(rand(4, 8)))
    }

    this.clock += dt
    let guard = 0
    while (guard++ < 8) {
      if (!this.cur) {
        const next = this.steps.shift()
        if (!next) {
          this.planActivity()
          continue
        }
        this.cur = next
        this.clock = 0
        next.start?.()
      }
      const c = this.cur
      const k = Math.min(1, this.clock / c.dur)
      c.tick?.(k, dt)
      if (k < 1) break
      c.end?.()
      this.clock -= c.dur
      this.cur = null
    }

    this.apply(T, s, dt)
  }

  private apply(T: number, s: PlaceState, dt: number): void {
    const f = dt > 0 ? Math.min(1, dt * 6) : 1
    this.yaw += wrap(this.yawTarget - this.yaw) * f
    this.act.lookYaw += (this.lookTarget - this.act.lookYaw) * f
    this.bAct.attend += (this.attendTarget - this.bAct.attend) * (dt > 0 ? Math.min(1, dt * 4) : 1)

    const g = this.girl.root
    g.position.copy(this.pos)
    // A soft bob in the step.
    if (this.act.walk > 0) g.position.y -= Math.abs(Math.sin(this.act.walkPhase)) * 0.025 * this.act.walk
    g.rotation.y = this.yaw

    // Mochi turns toward her while they talk.
    const b = this.buddy.root
    const toGirl = Math.atan2(this.pos.x - b.position.x, this.pos.z - b.position.z)
    const want = this.bAct.attend > 0.01 ? this.setup.buddyYaw + wrap(toGirl - this.setup.buddyYaw) * this.bAct.attend : this.setup.buddyYaw
    this.buddyYaw += wrap(want - this.buddyYaw) * f
    b.rotation.y = this.buddyYaw

    this.girl.update(T, s, this.act)
    this.buddy.update(T, s, this.bAct)
  }
}
