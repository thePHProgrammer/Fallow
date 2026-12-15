import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { Bird } from './cozy/bird'
import { World } from './cozy/world'
import { buildStudy } from './cozy/study'
import { buildRamen } from './cozy/ramen'
import type { Place3D } from './cozy/room'
import type { TimeOfDay, View } from './pixel/outside'

/**
 * The cozy lofi wallpaper: a little cut-away room floating on a soft
 * gradient, seen from above at an isometric angle with a slow drift.
 * Toon-shaded low-poly furniture, warm lamps against a cool window, soft
 * shadows, gentle bloom on the lights, film grain and a vignette.
 *
 * Two places (study, ramen shop); the bird comes along to both. The sound
 * mixer picks the view through the window; the local clock picks the
 * light. Calm Mode / reduced motion render still frames.
 */

export type PlaceId = 'study' | 'ramen'

export interface CozySceneOptions {
  animated: boolean
  place: PlaceId
  view: View
  radioOn: boolean
  onChirp: () => void
  onFlash: (v: number) => void
  /** A lightning strike just happened (play thunder). */
  onThunder?: () => void
  /** Where speech bubbles (girl ↔ Mochi) are drawn, over the canvas. */
  bubbleLayer?: HTMLElement
}

export interface CozySceneHandle {
  feed: () => void
  setAnimated: (on: boolean) => void
  setPlace: (p: PlaceId) => void
  setView: (v: View) => void
  setRadio: (on: boolean) => void
  setFocusX: (fx: number) => void
  dispose: () => void
}

export function timeOfDay(d = new Date()): TimeOfDay {
  const h = d.getHours() + d.getMinutes() / 60
  if (h >= 7 && h < 17) return 'day'
  if ((h >= 17 && h < 20) || (h >= 5.5 && h < 7)) return 'dusk'
  return 'night'
}

/** Backdrop gradient, sky/ground fill and sun for each hour. */
const MOOD: Record<TimeOfDay, { top: string; bottom: string; sky: string; ground: string; hemi: number; sun: string; sunI: number }> = {
  day: { top: '#f7dcc0', bottom: '#f2b9a2', sky: '#fff1dc', ground: '#b88a78', hemi: 1.6, sun: '#ffe7c4', sunI: 2.6 },
  dusk: { top: '#6e5a8e', bottom: '#f0a38a', sky: '#ffc9a8', ground: '#6a4a6a', hemi: 1.1, sun: '#ff9e6a', sunI: 2.0 },
  night: { top: '#1b1a36', bottom: '#4a3566', sky: '#7a74c0', ground: '#2a2038', hemi: 0.7, sun: '#8a9cff', sunI: 0.5 },
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFade: { value: 0 },
    uFadeColor: { value: new THREE.Color('#1b1a36') },
    uGrain: { value: 0.045 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uFade;
    uniform vec3 uFadeColor;
    uniform float uGrain;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      // Warm, slightly lifted blacks: a soft "printed" lofi look.
      c.rgb = mix(c.rgb, c.rgb * vec3(1.04, 0.99, 0.94), 0.6);
      c.rgb = c.rgb * 0.94 + vec3(0.025, 0.018, 0.03);
      // Vignette.
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - dot(d, d) * 0.55;
      // Film grain.
      float g = hash(vUv * vec2(1913.0, 1171.0) + fract(uTime * 13.7)) - 0.5;
      c.rgb += g * uGrain;
      c.rgb = mix(c.rgb, uFadeColor, uFade);
      gl_FragColor = c;
    }
  `,
}

function gradientTexture(top: string, bottom: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 4
  cv.height = 256
  const c = cv.getContext('2d')!
  const g = c.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  c.fillStyle = g
  c.fillRect(0, 0, 4, 256)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function createCozyScene(canvas: HTMLCanvasElement, opts: CozySceneOptions): CozySceneHandle {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const pixelRatio = Math.min(window.devicePixelRatio, small ? 1.75 : 2)
  renderer.setPixelRatio(pixelRatio)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)

  const hemi = new THREE.HemisphereLight('#fff1dc', '#b88a78', 1.4)
  const sun = new THREE.DirectionalLight('#ffe7c4', 2.4)
  sun.position.set(-7, 6, -1.5)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
  const sc = sun.shadow.camera
  sc.left = -5
  sc.right = 5
  sc.top = 5
  sc.bottom = -5
  sc.near = 1
  sc.far = 20
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 4
  scene.add(hemi, sun, sun.target)

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 0 : 4 }))
  composer.setPixelRatio(pixelRatio)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.7, 0.92)
  composer.addPass(bloom)
  const grade = new ShaderPass(GradeShader)
  composer.addPass(grade)
  composer.addPass(new OutputPass())

  const builders: Record<PlaceId, () => Place3D> = { study: buildStudy, ramen: buildRamen }
  const built: Partial<Record<PlaceId, Place3D>> = {}
  const getPlace = (id: PlaceId) => (built[id] ??= builders[id]())

  let animated = opts.animated
  let placeId = opts.place
  let place = getPlace(placeId)
  scene.add(place.group)
  let view: View = opts.view
  let radioOn = opts.radioOn
  let tod = timeOfDay()
  let focusX = 0.5
  let t = 0
  let raf = 0
  let last = performance.now()
  let disposed = false
  let flash = 0
  let bolt = 1
  let nextStrike = 3
  // Place change: fade out, swap, fade in.
  let fade = 0
  // Weather weights, eased so the sea and the rain roll in rather than pop.
  const wx = { sea: 0, rain: 0, storm: 0 }
  const wants = () => ({
    sea: view === 'sea' || view === 'storm' ? 1 : 0,
    rain: view === 'rain' || view === 'storm' ? 1 : 0,
    storm: view === 'storm' ? 1 : 0,
  })
  Object.assign(wx, wants())
  const world = new World()
  scene.add(world.group)
  let pending: PlaceId | null = null
  let pendingView: View | null = null

  const bird = new Bird(opts.onChirp)
  scene.add(bird.root)
  bird.setLedge(place.ledge)

  let bgTex: THREE.Texture | null = null
  function applyMood(): void {
    const m = MOOD[tod]
    const grey = view === 'rain' || view === 'storm'
    bgTex?.dispose()
    bgTex = gradientTexture(grey ? (tod === 'day' ? '#b9b4c4' : '#2a2a40') : m.top, grey ? (tod === 'day' ? '#8e8aa4' : '#4a4060') : m.bottom)
    scene.background = bgTex
    hemi.color.set(m.sky)
    hemi.groundColor.set(m.ground)
    hemi.intensity = m.hemi * (view === 'storm' ? 0.7 : grey ? 0.85 : 1)
    sun.color.set(grey ? '#c8d0e8' : m.sun)
    sun.intensity = m.sunI * (view === 'storm' ? 0.35 : grey ? 0.55 : 1)
    ;(grade.uniforms.uFadeColor.value as THREE.Color).set(m.top)
  }
  applyMood()

  function applyView(v: View): void {
    view = v
    if (v === 'storm') nextStrike = t + 1.5
    else flash = 0
    applyMood()
  }

  function frame(): void {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    const aspect = w / h
    const portrait = aspect < 1
    // Landscape: the whole room with a little air around it.
    // Portrait: fit the width, centred on the characters.
    // Pull back when the weather is out, so the sea and rain fill the scene.
    const out = 1 + wx.sea * 0.38 + wx.rain * (1 - wx.sea) * 0.12
    let hh = (portrait ? 2.6 / aspect : 2.95) * out
    if (portrait) hh = Math.min(hh, 5.6 * out)
    const hw = hh * aspect
    const shift = portrait ? 0 : (0.5 - focusX) * 2 * hw
    camera.left = -hw + shift
    camera.right = hw + shift
    camera.top = hh
    camera.bottom = -hh
    camera.updateProjectionMatrix()
    camera.userData.portrait = portrait
  }

  function resize(): void {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    composer.setSize(w, h)
    bloom.resolution.set(w, h)
    frame()
  }

  const camTarget = new THREE.Vector3()
  function placeCamera(): void {
    const portrait = camera.userData.portrait as boolean
    const sway = animated ? Math.sin(t * 0.06) * 0.07 : 0
    const az = Math.PI / 4 + sway
    const el = 0.62
    const d = 20
    camTarget.copy(portrait ? place.focus : place.target)
    if (portrait) camTarget.y += 0.4
    camera.position.set(camTarget.x + Math.sin(az) * Math.cos(el) * d, camTarget.y + Math.sin(el) * d, camTarget.z + Math.cos(az) * Math.cos(el) * d)
    camera.lookAt(camTarget)
  }

  // Speech bubbles: one element per speaker, positioned over its head.
  const bubbleEls = new Map<string, HTMLDivElement>()
  const bubblePos = new THREE.Vector3()
  function drawBubbles(): void {
    const layer = opts.bubbleLayer
    if (!layer) return
    const b = animated && fade < 0.3 ? place.cast?.bubble() : null
    for (const [who, el] of bubbleEls) if (!b || b.who !== who) el.dataset.show = 'false'
    if (!b) return
    let el = bubbleEls.get(b.who)
    if (!el) {
      el = document.createElement('div')
      el.className = 'bubble'
      el.dataset.who = b.who
      layer.appendChild(el)
      bubbleEls.set(b.who, el)
    }
    if (el.textContent !== b.text) {
      el.textContent = b.text
      // Restart the pop-in.
      el.dataset.show = 'false'
      void el.offsetWidth
    }
    el.dataset.show = 'true'
    b.anchor.getWorldPosition(bubblePos).project(camera)
    const x = (bubblePos.x * 0.5 + 0.5) * canvas.clientWidth
    const y = (-bubblePos.y * 0.5 + 0.5) * canvas.clientHeight
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
  }

  function render(dt: number): void {
    // Lightning in a storm.
    if (view === 'storm' && animated) {
      if (t > nextStrike) {
        flash = 1
        bolt = Math.floor(Math.random() * 1e6)
        nextStrike = t + 7 + Math.random() * 12
        opts.onThunder?.()
      }
    }
    flash = Math.max(0, flash - dt * 2.2)
    const shown = flash > 0.75 || (flash > 0.35 && flash < 0.5) ? flash : flash * 0.3
    opts.onFlash(shown)

    if (pendingView) {
      fade = Math.min(1, fade + dt * 2.6)
      if (fade >= 1 || !animated) {
        applyView(pendingView)
        pendingView = null
        wx.sea = wants().sea
        frame()
      }
    } else if (pending) {
      fade = Math.min(1, fade + dt * 2.6)
      if (fade >= 1) {
        scene.remove(place.group)
        placeId = pending
        place = getPlace(placeId)
        scene.add(place.group)
        bird.setLedge(place.ledge)
        pending = null
      }
    } else if (fade > 0) fade = Math.max(0, fade - dt * 2)
    grade.uniforms.uFade.value = fade * fade * (3 - 2 * fade)
    grade.uniforms.uTime.value = t
    grade.uniforms.uGrain.value = animated ? 0.045 : 0.03

    const want = wants()
    const k = animated ? Math.min(1, dt * 0.9) : 1
    let moved = false
    wx.sea = pendingView ? wx.sea : want.sea
    for (const key of ['rain', 'storm'] as const) {
      const v = wx[key] + (want[key] - wx[key]) * k
      if (Math.abs(v - wx[key]) > 1e-4) moved = true
      wx[key] = Math.abs(v - want[key]) < 0.002 ? want[key] : v
    }
    if (moved) frame()
    world.update({ t, dt, animated, ...wx, tod, flash: shown, bolt })
    hemi.intensity = MOOD[tod].hemi * (view === 'storm' ? 0.7 : view === 'rain' ? 0.85 : 1) + shown * 1.5
    place.update({ t, dt, animated, music: radioOn, weather: { view, tod, flash: shown, bolt } })
    bird.update(dt, t, animated)
    placeCamera()
    composer.render(dt)
    drawBubbles()
  }

  function tick(now: number): void {
    if (disposed) return
    raf = requestAnimationFrame(tick)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    t += dt
    render(dt)
  }

  function start(): void {
    cancelAnimationFrame(raf)
    if (animated) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    } else {
      flash = 0
      fade = 0
      if (pending) render(1)
      render(0)
    }
  }

  const raycaster = new THREE.Raycaster()
  const onPointer = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    raycaster.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
    if (raycaster.intersectObject(bird.hit, false).length) {
      bird.tap()
      if (!animated) render(0.3)
    } else if (place.cast && raycaster.intersectObjects(place.cast.hits, true).length) {
      place.cast.poke()
    }
  }
  canvas.addEventListener('pointerdown', onPointer)

  const ro = new ResizeObserver(() => {
    resize()
    if (!animated) render(0)
  })
  ro.observe(canvas)
  const todTimer = window.setInterval(() => {
    const next = timeOfDay()
    if (next !== tod) {
      tod = next
      applyMood()
    }
    if (!animated) render(0)
  }, 30_000)

  resize()
  start()

  return {
    feed() {
      bird.feed()
      if (!animated) {
        for (let i = 0; i < 120; i++) bird.update(0.05, t + i * 0.05, true)
        render(0)
      }
    },
    setAnimated(on) {
      if (on === animated) return
      animated = on
      start()
    },
    setPlace(p) {
      if (p === placeId && !pending) return
      pending = p
      if (!animated) {
        fade = 1
        render(0)
        fade = 0
        render(0)
      }
    },
    setView(v) {
      if (v === (pendingView ?? view)) return
      const isSea = (x: View) => x === 'sea' || x === 'storm'
      // Going to or from the sea changes the whole picture: fade through it.
      if (isSea(v) !== isSea(view)) {
        pendingView = v
        if (!animated) render(0)
      } else {
        pendingView = null
        applyView(v)
      }
      if (!animated) {
        fade = 0
        render(0)
      }
    },
    setRadio(on) {
      radioOn = on
      if (!animated) render(0)
    },
    setFocusX(fx) {
      focusX = fx
      frame()
      if (!animated) render(0)
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      clearInterval(todTimer)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onPointer)
      composer.dispose()
      renderer.dispose()
      for (const el of bubbleEls.values()) el.remove()
      for (const p of Object.values(built)) p?.cast?.dispose()
    },
  }
}
