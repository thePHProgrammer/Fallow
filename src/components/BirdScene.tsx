import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../store/settings'
import { useBird } from '../store/bird'
import { useUi, WAVES_THRESHOLD } from '../store/ui'
import { noiseEngine } from '../audio/noise'
import { radio } from '../audio/radio'
import { getScene, setScene } from '../scene/handle'
import type { CozySceneHandle } from '../scene/cozyScene'
import type { View } from '../scene/pixel/outside'

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Centre of the part of the screen not covered by a side sheet. */
function measureFocus(stage: HTMLElement): number {
  const w = stage.clientWidth
  const sheet = document.querySelector<HTMLElement>('.sheet')
  const side = sheet && getComputedStyle(sheet).getPropertyValue('--side').trim() === '1'
  const cover = side ? sheet.getBoundingClientRect().width : 0
  return (w - cover) / 2 / w
}

/** The living 3D lofi scene. Loaded lazily so the app paints first. */
export function BirdBackdrop() {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const flashRef = useRef<HTMLDivElement>(null)
  const bubblesRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<CozySceneHandle | null>(null)
  const calmMode = useSettings((s) => s.calmMode)
  const place = useSettings((s) => s.place)
  const waves = useSettings((s) => s.soundMix.waves)
  const rain = useSettings((s) => s.soundMix.rain)
  const noiseOn = useUi((u) => u.noiseOn)
  const sheet = useUi((u) => u.sheet)
  const [ready, setReady] = useState(false)
  const [reduced, setReduced] = useState(prefersReducedMotion)
  const [radioOn, setRadioOn] = useState(radio.status === 'playing')

  const animated = !calmMode && !reduced
  const rainy = noiseOn && rain > WAVES_THRESHOLD
  const atSea = noiseOn && waves > WAVES_THRESHOLD
  const view: View = atSea ? (rainy ? 'storm' : 'sea') : rainy ? 'rain' : 'city'
  const latest = useRef({ animated, place, view, radioOn })
  latest.current = { animated, place, view, radioOn }

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => radio.subscribe((status) => setRadioOn(status === 'playing')), [])

  useEffect(() => {
    let cancelled = false
    import('../scene/cozyScene')
      .then(({ createCozyScene }) => {
        if (cancelled || !canvasRef.current) return
        const now = latest.current
        const scene = createCozyScene(canvasRef.current, {
          ...now,
          bubbleLayer: bubblesRef.current ?? undefined,
          onChirp: () => noiseEngine.chirp(),
          onThunder: () => {
            const mix = useSettings.getState().soundMix
            noiseEngine.thunder(Math.max(mix.rain, mix.waves))
          },
          onFlash: (v) => {
            if (flashRef.current) flashRef.current.style.opacity = String(v * 0.35)
          },
        })
        sceneRef.current = scene
        setScene(scene)
        setReady(true)
      })
      .catch(() => {}) // a plain background stays; the app still works
    return () => {
      cancelled = true
      sceneRef.current?.dispose()
      sceneRef.current = null
      setScene(null)
    }
  }, [])

  useEffect(() => sceneRef.current?.setAnimated(animated), [animated, ready])
  useEffect(() => sceneRef.current?.setPlace(place), [place, ready])
  useEffect(() => sceneRef.current?.setView(view), [view, ready])
  useEffect(() => sceneRef.current?.setRadio(radioOn), [radioOn, ready])

  // Keep the characters in view when a side sheet covers part of the screen.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const apply = () => sceneRef.current?.setFocusX(measureFocus(stage))
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [sheet, ready])

  return (
    <div className="backdrop" ref={stageRef} aria-hidden="true">
      <canvas ref={canvasRef} className="backdrop-canvas" data-ready={ready} />
      <div className="backdrop-flash" ref={flashRef} />
      <div className="backdrop-paper" />
      <div className="bubbles" ref={bubblesRef} />
    </div>
  )
}

/** Feed button on the Focus sheet; talks to the background scene. */
export function BirdFeeder() {
  const seeds = useBird((s) => s.seeds)
  const fed = useBird((s) => s.fed)
  const feed = useBird((s) => s.feed)

  const onFeed = () => {
    if (feed()) getScene()?.feed()
  }

  return (
    <div className="feeder">
      <button className="btn" onClick={onFeed} disabled={seeds === 0}>
        Feed the bird
      </button>
      <p className="feeder-note" aria-live="polite">
        {seeds === 0
          ? 'Finish a focus block to earn seeds.'
          : `${seeds} seed${seeds === 1 ? '' : 's'} saved`}
        {fed > 0 && ` · fed ${fed} time${fed === 1 ? '' : 's'}`}
      </p>
    </div>
  )
}
