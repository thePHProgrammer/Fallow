import * as THREE from 'three'
import { Effect, Fiber } from 'effect'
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
  /** Stop the timeline for good (the scene is going away). */
  dispose: () => void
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
  private said: { who: Speaker; text: string } | null = null
  private standY: number
  private weather: PlaceState['weather'] | null = null
  private music = false
  private busy = false
  private animated = false

  /** The running timeline, and a generation number bumped whenever it's
   *  replaced, so a superseded fiber can never touch the scene again. */
  private fiber: Fiber.Fiber<void> | null = null
  private gen = 0
  /** Fibers parked until the next rendered frame (resumed with its dt). */
  private waiters = new Set<{ gen: number; resume: (e: Effect.Effect<number>) => void }>()

  constructor(setup: DirectorSetup) {
    this.setup = setup
    this.girl = setup.girl
    this.buddy = setup.buddy
    this.standY = (setup.floorY ?? 0) + this.girl.standHeight * this.girl.root.scale.y
    this.rest()
  }

  get hits(): THREE.Object3D[] {
    return [this.girl.root, this.buddy.root]
  }

  bubble(): Bubble | null {
    if (!this.said) return null
    return { ...this.said, anchor: this.said.who === 'girl' ? this.girl.bubble : this.buddy.bubble }
  }

  poke(): void {
    if (this.busy || !this.animated) return
    // Interrupts the idle wait; she starts a chat right away.
    this.run(Effect.andThen(this.activity(true), this.life(rand(14, 28))))
  }

  dispose(): void {
    this.halt()
  }

  // --- The fiber ----------------------------------------------------------------------

  private run(program: Effect.Effect<void>): void {
    this.halt()
    this.fiber = Effect.runFork(program)
  }

  private halt(): void {
    this.gen++
    this.waiters.clear()
    this.busy = false
    if (this.fiber) Effect.runFork(Fiber.interrupt(this.fiber))
    this.fiber = null
  }

  /** Wait for the next rendered frame; succeeds with its dt. */
  private frame(gen: number): Effect.Effect<number> {
    return Effect.callback<number>((resume) => {
      const w = { gen, resume }
      this.waiters.add(w)
      return Effect.sync(() => {
        this.waiters.delete(w)
      })
    })
  }

  /** Run `tick(k, dt)` every frame for `dur` seconds of scene time (k: 0 → 1). */
  private tween(dur: number, tick?: (k: number, dt: number) => void): Effect.Effect<void> {
    return Effect.suspend(() => {
      const gen = this.gen
      const self = this
      return Effect.gen(function* () {
        let t = 0
        while (t < dur) {
          const dt = yield* self.frame(gen)
          if (gen !== self.gen) return yield* Effect.interrupt
          t += dt
          tick?.(Math.min(1, t / dur), dt)
        }
      })
    })
  }

  /** Back to her seat, doing her task; nobody talking. */
  private rest(): void {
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

  // --- Building blocks -----------------------------------------------------------

  private wait(dur: number): Effect.Effect<void> {
    return this.tween(dur)
  }

  private now(f: () => void): Effect.Effect<void> {
    return Effect.sync(f)
  }

  private say(who: Speaker, text: string): Effect.Effect<void> {
    const quiet = () => {
      this.said = null
      this.act.talk = 0
      this.bAct.talk = 0
    }
    return this.now(() => {
      this.said = { who, text }
    }).pipe(
      Effect.andThen(
        this.tween(sayTime(text), (k) => {
          const on = k < 0.8 ? 1 : 0
          if (who === 'girl') this.act.talk = on
          else this.bAct.talk = on
        }),
      ),
      // Even if interrupted mid-line, the bubble goes away.
      Effect.ensuring(Effect.sync(quiet)),
    )
  }

  private gap(): Effect.Effect<void> {
    return this.wait(0.35)
  }

  private standUp(): Effect.Effect<void> {
    const y0 = this.setup.seat.y
    return this.tween(1.1, (k) => {
      const e = ease(k)
      this.act.sit = 1 - e
      this.pos.y = y0 + (this.standY - y0) * e
    })
  }

  private sitDown(): Effect.Effect<void> {
    const y0 = this.setup.seat.y
    return this.now(() => {
      this.yawTarget = this.setup.seatYaw
    }).pipe(
      Effect.andThen(
        this.tween(1.1, (k) => {
          const e = ease(k)
          this.act.sit = e
          this.pos.y = this.standY + (y0 - this.standY) * e
          this.pos.x += (this.setup.seat.x - this.pos.x) * Math.min(1, k * 2)
          this.pos.z += (this.setup.seat.z - this.pos.z) * Math.min(1, k * 2)
        }),
      ),
    )
  }

  private walk(to: THREE.Vector3): Effect.Effect<void> {
    return Effect.suspend(() => {
      const from = this.pos.clone()
      const dx = to.x - from.x
      const dz = to.z - from.z
      this.yawTarget = Math.atan2(dx, dz)
      return this.tween(Math.max(0.3, Math.hypot(dx, dz) / 0.6), (k, dt) => {
        this.pos.x = from.x + dx * k
        this.pos.z = from.z + dz * k
        this.act.walk = Math.min(1, this.act.walk + dt * 5)
        this.act.walkPhase += dt * 9
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            this.act.walk = 0
          }),
        ),
      )
    })
  }

  private faceBuddy(): Effect.Effect<void> {
    return this.now(() => {
      const b = this.buddy.root.position
      this.yawTarget = Math.atan2(b.x - this.pos.x, b.z - this.pos.z)
      this.attendTarget = 1
      // Look down a little at the small robot.
      this.act.lookPitch = 0.22
    }).pipe(Effect.andThen(this.wait(0.6)))
  }

  private lookAtBuddy(on: boolean): Effect.Effect<void> {
    return this.now(() => {
      if (on) {
        const b = this.buddy.root.position
        const want = wrap(Math.atan2(b.x - this.pos.x, b.z - this.pos.z) - this.yaw)
        this.lookTarget = THREE.MathUtils.clamp(want, -1.1, 1.1)
      } else this.lookTarget = 0
      this.attendTarget = on ? 1 : 0
    }).pipe(Effect.andThen(this.wait(0.6)))
  }

  private phone(up: boolean): Effect.Effect<void> {
    return this.tween(0.8, (k) => {
      const e = ease(k)
      this.act.phone = up ? e : 1 - e
      if (this.setup.tablePhone) this.setup.tablePhone.visible = this.act.phone < 0.4
    })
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

  private conversation(opener?: Pair): Effect.Effect<void> {
    const self = this
    return Effect.gen(function* () {
      const first = opener ?? pick(self.lines())
      yield* self.say('girl', first[0])
      yield* self.gap()
      yield* self.say('mochi', first[1])
      if (Math.random() < 0.45) {
        const more = pick(self.lines().filter((p) => p !== first))
        yield* self.wait(0.8)
        yield* self.say('girl', more[0])
        yield* self.gap()
        yield* self.say('mochi', more[1])
      }
    })
  }

  // --- Activities ---------------------------------------------------------------------

  /** Walk over to Mochi, chat, walk back, sit down. */
  private visit(path: THREE.Vector3[], opener?: Pair): Effect.Effect<void> {
    const self = this
    return Effect.gen(function* () {
      yield* self.standUp()
      for (const p of path) yield* self.walk(p)
      yield* self.faceBuddy()
      yield* self.conversation(opener)
      yield* self.wait(0.6)
      self.attendTarget = 0
      self.act.lookPitch = 0
      for (const p of [...path].reverse().slice(1)) yield* self.walk(p)
      yield* self.walk(new THREE.Vector3(self.setup.seat.x, 0, self.setup.seat.z))
      yield* self.sitDown()
    })
  }

  /** A phone break at her seat; Mochi chimes in. */
  private phoneBreak(): Effect.Effect<void> {
    const self = this
    return Effect.gen(function* () {
      const [mine, theirs] = pick(PHONE)
      yield* self.phone(true)
      yield* self.wait(rand(1.5, 3))
      yield* self.say('girl', mine)
      yield* self.lookAtBuddy(true)
      yield* self.say('mochi', theirs)
      yield* self.lookAtBuddy(false)
      yield* self.wait(rand(1.5, 3))
      yield* self.phone(false)
    })
  }

  /** Chat over her shoulder, from her seat. */
  private seatChat(opener?: Pair): Effect.Effect<void> {
    const self = this
    return Effect.gen(function* () {
      yield* self.lookAtBuddy(true)
      yield* self.conversation(opener)
      yield* self.wait(0.4)
      yield* self.lookAtBuddy(false)
    })
  }

  /** Pick one thing to do. While it runs she's "busy" (taps are ignored). */
  private activity(poked: boolean): Effect.Effect<void> {
    return Effect.suspend(() => {
      this.busy = true
      const path = this.setup.path
      const r = Math.random()
      const opener = poked ? pick(HELLO) : undefined
      const doing =
        path && path.length && (poked ? r < 0.7 : r < 0.5)
          ? this.visit(path, opener)
          : !poked && r < 0.78
            ? this.phoneBreak()
            : this.seatChat(opener)
      return doing.pipe(
        Effect.ensuring(
          Effect.sync(() => {
            this.busy = false
          }),
        ),
      )
    })
  }

  /** Her little life: a quiet stretch at her task, something to do, repeat. */
  private life(firstWait: number): Effect.Effect<void> {
    const self = this
    return Effect.gen(function* () {
      yield* self.wait(firstWait)
      while (true) {
        yield* self.activity(false)
        yield* self.wait(rand(14, 28))
      }
    })
  }

  // --- Per frame -----------------------------------------------------------------------

  update(T: number, s: PlaceState): void {
    this.weather = s.weather
    this.music = s.music

    if (s.animated !== this.animated) {
      this.animated = s.animated
      if (s.animated) this.run(this.life(rand(4, 8)))
      else {
        this.halt()
        this.rest()
      }
    }

    const dt = s.animated ? Math.min(0.1, s.dt) : 0
    if (s.animated) {
      // Resume every fiber waiting on a frame (the next steps run right after).
      const ready = [...this.waiters].filter((w) => w.gen === this.gen)
      for (const w of ready) {
        this.waiters.delete(w)
        w.resume(Effect.succeed(dt))
      }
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
