/**
 * Lofi internet radio — the one opt-in, network-dependent feature. It never
 * autoplays and is never cached by the service worker (cross-origin).
 *
 * Stream URLs move around, so stations are looked up when you press play
 * from the public Radio Browser directory (most-played working "lofi"
 * stations), with a few hand-picked fallbacks. If one fails, the next one
 * is tried.
 *
 * Written with Effect: the lookup is a timed-out, retried request that
 * falls back to an empty list, and tuning is one fiber that tries stations
 * in turn. Stop or skip just interrupts that fiber — its listeners and the
 * pending request are cleaned up by interruption, not by attempt counters.
 */

import { Effect, Fiber, Schedule } from 'effect'

export type RadioStatus = 'idle' | 'connecting' | 'playing' | 'error'

export interface Station {
  name: string
  url: string
}

const FALLBACK_STATIONS: Station[] = [
  { name: 'laut.fm lofi', url: 'https://stream.laut.fm/lofi' },
  { name: 'Lofi Hip Hop Radio', url: 'https://stream.zeno.fm/0r0xa792kwzuv' },
  { name: 'SomaFM Groove Salad', url: 'https://ice2.somafm.com/groovesalad-128-mp3' },
]

const DIRECTORY =
  'https://de1.api.radio-browser.info/json/stations/bytag/lofi' +
  '?order=clickcount&reverse=true&hidebroken=true&limit=12'

interface DirectoryEntry {
  name: string
  url_resolved: string
  codec: string
  lastcheckok: number
}

/** The directory's best lofi stations; an empty list if it can't be reached. */
const lookupStations: Effect.Effect<Station[]> = Effect.tryPromise({
  try: async (signal) => {
    const res = await fetch(DIRECTORY, { signal })
    if (!res.ok) throw new Error(`Radio directory answered ${res.status}`)
    return (await res.json()) as DirectoryEntry[]
  },
  catch: (cause) => cause,
}).pipe(
  Effect.timeout('4 seconds'),
  Effect.retry({ times: 1, schedule: Schedule.spaced('400 millis') }),
  Effect.map((list) =>
    list
      .filter((s) => s.lastcheckok === 1 && s.url_resolved.startsWith('https://') && /mp3|aac/i.test(s.codec))
      .slice(0, 5)
      .map((s) => ({ name: s.name.trim(), url: s.url_resolved })),
  ),
  Effect.orElseSucceed((): Station[] => []),
)

/** Point the player at one station; succeeds once sound is actually playing. */
function tuneIn(a: HTMLAudioElement, station: Station): Effect.Effect<void, Error> {
  return Effect.callback<void, Error>((resume) => {
    let done = false
    const finish = (e: Effect.Effect<void, Error>) => {
      if (done) return
      done = true
      cleanup()
      resume(e)
    }
    const ok = () => finish(Effect.void)
    const bad = () => finish(Effect.fail(new Error(`${station.name} didn't play`)))
    const cleanup = () => {
      a.removeEventListener('playing', ok)
      a.removeEventListener('error', bad)
    }
    a.addEventListener('playing', ok)
    a.addEventListener('error', bad)
    a.src = station.url
    a.play().catch(bad)
    return Effect.sync(cleanup)
  }).pipe(
    // A stream that never starts counts as a failure too.
    Effect.timeout('12 seconds'),
    Effect.mapError((e) => (e instanceof Error ? e : new Error(`${station.name} timed out`))),
  )
}

type Listener = (status: RadioStatus, station: Station | null) => void

class RadioPlayer {
  private audio: HTMLAudioElement | null = null
  private stations: Station[] = []
  private index = 0
  /** The fiber looking up / tuning in, if any. */
  private tuning: Fiber.Fiber<void> | null = null
  private volume = 0.35
  private listeners = new Set<Listener>()
  status: RadioStatus = 'idle'
  station: Station | null = null

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit(status: RadioStatus): void {
    this.status = status
    for (const fn of this.listeners) fn(status, this.station)
  }

  private element(): HTMLAudioElement {
    if (this.audio) return this.audio
    const a = new Audio()
    a.preload = 'none'
    a.volume = this.volume
    // After tuning in: show buffering hiccups, and recover from them.
    a.addEventListener('playing', () => {
      if (this.status === 'connecting' && !this.tuning) this.emit('playing')
    })
    a.addEventListener('waiting', () => {
      if (this.status === 'playing') this.emit('connecting')
    })
    this.audio = a
    return a
  }

  /** Must be called from a user gesture (autoplay policy). */
  play(): void {
    this.element()
    this.station = null
    this.emit('connecting')
    this.tune(this.stations.length === 0 ? null : this.index)
  }

  /** Try a different station. */
  skip(): void {
    if (this.status !== 'playing' && this.status !== 'connecting') return
    if (this.stations.length === 0) return
    this.tune((this.index + 1) % this.stations.length)
  }

  /** One fiber: (look stations up if needed), then try each station in turn
   *  starting at `from`, until one plays. `null` = look up afresh. */
  private tune(from: number | null): void {
    this.cancel()
    const self = this
    const a = this.element()
    let fiber: Fiber.Fiber<void> | null = null
    fiber = Effect.runFork(
      Effect.gen(function* () {
        if (from === null) {
          const found = yield* lookupStations
          const seen = new Set(found.map((s) => s.url))
          self.stations = [...found, ...FALLBACK_STATIONS.filter((s) => !seen.has(s.url))]
          from = 0
        }
        const n = self.stations.length
        for (let i = 0; i < n; i++) {
          const index = (from + i) % n
          self.index = index
          self.station = self.stations[index]
          self.emit('connecting')
          const ok = yield* tuneIn(a, self.station).pipe(
            Effect.as(true),
            Effect.orElseSucceed(() => false),
          )
          if (ok) {
            self.emit('playing')
            return
          }
        }
        // Every station failed — most likely offline. Start over next time.
        self.station = null
        self.index = 0
        self.stations = []
        a.removeAttribute('src')
        self.emit('error')
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            if (fiber && self.tuning === fiber) self.tuning = null
          }),
        ),
      ),
    )
    // (If it already finished synchronously, don't hold on to it.)
    if (fiber.pollUnsafe() === undefined) this.tuning = fiber
  }

  private cancel(): void {
    if (this.tuning) Effect.runFork(Fiber.interrupt(this.tuning))
    this.tuning = null
  }

  stop(): void {
    this.cancel()
    this.emit('idle')
    if (!this.audio) return
    this.audio.pause()
    // Dropping the src closes the stream instead of buffering forever.
    this.audio.removeAttribute('src')
    this.audio.load()
  }

  setVolume(level: number): void {
    this.volume = level
    if (this.audio) this.audio.volume = level
  }
}

export const radio = new RadioPlayer()
