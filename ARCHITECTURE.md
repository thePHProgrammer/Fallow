# Fallow — architecture

A personal focus app. The design constraint that outranks every other: **this
app must not become the procrastination.** The smallest useful version ships in
a weekend; everything after it is optional and earns its place only by being
used.

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| UI | React + Vite SPA | Already familiar; deploys to Vercel like the portfolio |
| State | Zustand + `persist` middleware | Tiny, no boilerplate; persists to localStorage |
| Audio | Web Audio API, procedural | Zero audio assets, tiny bundle |
| Drag & drop | dnd-kit (Phase 3) | Accessible, headless |
| Async & timelines | Effect | Interruptible fibers for the radio lookup/tuning and the girl & Mochi timeline; timeouts, retries and cleanup without hand-rolled counters |
| Backend | **None for v1** | Single-user, local-first, private, offline |

Data lives on the device. A backend (optional Supabase, never hand-rolled AWS)
enters only in Phase 6, and only for cross-device sync.

## Deliberate cuts

- **No binaural/monaural beats.** The evidence is weak-to-negative (unguided
  binaural beats can impair performance). White/pink/brown noise is generated
  procedurally instead.
- **No pause button.** Focus blocks are indivisible: once running, the only
  exit is a hard stop that doesn't count. Pausing is how blocks quietly
  dissolve.
- **No "scroll social media" break option.** Breaks are restorative by
  construction.
- **Streaks and journaling come last, gently, or not at all.** A streak engine
  can become a source of anxiety; a journal holds emotional content and must
  never be casually synced to a cloud database.

## Phases

Each phase is shippable on its own. **Stop and use the app for a week between
phases** — usage, not completeness, decides whether the next phase gets built.

### Phase 0 — Foundation & calm design system ✅
App shell, stable tab navigation (WCAG 3.2.3), global settings store, and
accessibility tokens baked in from the start: left-aligned body text,
line-height ≥ 1.5, 70–80 character measure, charcoal on off-white, visible
focus rings, `prefers-reduced-motion` respected globally. One **Calm Mode**
toggle wired to a root `data-calm` attribute that all CSS reads.
Retrofitting this later is expensive; doing it first is nearly free.

### Phase 1 — Focus core (the MVP) ✅
- **Hybrid timer.** Pomodoro (default 25/5, long break after 4 blocks) and
  Flowtime (count-up; finishing earns a proportional break, elapsed ÷ 5,
  clamped to 2–30 min).
- **Indivisibility rule.** No pause. "Stop" abandons the block behind a
  confirm, and it doesn't count.
- **Timing correctness.** Background tabs throttle `setTimeout`/`setInterval`,
  so all elapsed/remaining time is derived from wall-clock timestamps
  (`startedAt` / `endsAt`); the render interval only refreshes the display.
  Phase-change chimes run on the Web Audio clock, which is not throttled.
- **Noise mixer.** White noise from a random buffer, pink via Paul Kellet's
  filter, brown via leaky integration, rain as high-passed hiss plus random
  droplet transients, and waves as brown noise on a slow swell envelope with
  crest hiss — all procedural, each a seamlessly crossfaded loop with its own
  gain node and a low default level.

### Phase 2 — Restorative breaks ✅
Triggered on timer completion (the break phase shows an activity picker) plus
a gentle nudge after 90 continuous minutes of focus. Breathing widget (4s in /
6s out, reduced-motion aware), 40-second green visualization (inline SVG, no
assets), stretch prompts, silent mindful pause. No doom-scroll option, by
construction. Small, because it's tightly coupled to the timer.

### Phase 3 — Prioritization board ✅
Eisenhower Kanban with dnd-kit: four quadrants, hard cap of 10 tasks per
quadrant, separate work/personal boards, and an implementation-intention
prompt on task creation ("If X happens, then I will Y").

### Phase 4 — Habit engine (optional, gentle) ✅
Max three habits, each tied to a trigger; sub-30-second logging;
"never miss twice"; streak freezes and a grace window; streak math in the
local timezone; encouraging language on a broken streak, never a punitive
reset. **If it starts feeling like pressure, drop it.**

### Phase 5 — Reflective journal (private by design) ✅
Two prompts (feelings, thoughts) to steer away from rumination.
Distraction-free editor, spellcheck/grammar off, autosave, optional gratitude
prompt. Local-only or client-side encrypted. Plain-text export. Zero content
analytics.

### Phase 6 — Polish ✅ (sync deferred)
Installable offline PWA (manifest + service worker with cached fallback) and
JSON export/import of every store, so data is never locked in. Optional
Supabase sync + auth remains deliberately unbuilt until single-device use
proves limiting.

### The field — gentle gamification
Gamification made it in, but growth-only by design: completed focus blocks
grow plants in a 14-day field. There is no decay, no loss state, no points,
no red numbers — a bare plot is soil resting, which is what "fallow" means.
Loss-framed mechanics (dying streaks, wilting plants) convert a focus tool
into an anxiety source, so they are banned here the same way the doom-scroll
break option is.

### The living scene & lofi radio — coziness
A three.js diorama in the "cozy isometric room" style: a cut-away room
(floor slab plus back and left walls) floating on a gradient, seen through
an orthographic camera from the open corner with a very slow drift.
Everything is built in code from primitives (`scene/cozy/kit.ts`) with
`MeshToonMaterial` on a soft four-step ramp (shadows stay warm and
readable), bevelled boxes, and canvas-painted textures — no model files.
Light is a hemisphere fill and a sun/moon through the window (soft PCF
shadows) plus warm point lights inside (lamps, lanterns) that carry the
mood; `UnrealBloomPass` makes only bulbs, shades and lanterns glow; a grade
pass adds warm lifted blacks, a vignette and film grain. Dust motes drift
in the light, steam curls off tea and pots, fairy lights twinkle, and the
girl breathes and nods along when the radio plays.

- **Two places**, picked in Settings → Scene: the **study** (the girl in a
  green hoodie and headphones writing at a kotatsu under the window;
  mushroom lamp, tea, mandarins, bookshelf, bed, plants, fairy lights) and
  the **ramen shop** (a chef stirring a steaming pot, red paper lanterns, a
  waving lucky cat, the girl lifting noodles at the counter). The bird
  comes along to both, on the window sill or the counter, and so does
  Mochi (`cozy/buddy.ts`), an original hovering helper robot that blinks,
  looks around and bounces along when the radio plays. The girl is a
  chibi rig whose arms are capsules placed between shoulder, elbow and
  hand each frame, so a pose is just hand positions.
- **The weather fills the scene** (`cozy/world.ts`). Waves: a solid
  low-poly ocean (vertex-animated swell, vertex-coloured troughs, crests
  and foam) surrounds the room, which stands on stilts; a 3D lighthouse
  with a sweeping beam and a sailboat ride along. Rain: line-segment rain
  across the whole view (never inside the room) and clouds behind the
  room. Storm: higher swell and whitecaps, dark clouds, a tube-geometry
  lightning bolt per strike. Rain and storm ease in; going to or from the
  sea fades through the backdrop. The camera pulls back while the weather
  is out.
- **The window matches.** The sound mixer picks the view outside —
  city (default), rain (Rain), sea (Waves), storm (Waves + Rain) with
  lightning — painted on a small canvas (`scene/pixel/outside.ts`) and
  shown softly focused behind the glass, set just behind the wall and a
  little low so the horizon and the lighthouse sit in the window. Each
  lightning strike also plays procedural thunder (`noiseEngine.thunder`: a
  crack and a rolling low-passed rumble, a moment after the flash). Grey weather dims the room and
  turns the backdrop grey.
- **The clock is the light.** Day, dusk and night pick the backdrop
  gradient, the hemisphere fill, the sun or moon, and how strongly the warm
  indoor lights burn. Changing place fades through the backdrop colour.
- **Layout: wallpaper first.** `.backdrop` is always fixed full-screen.
  `WallpaperChrome` (`components/Wallpaper.tsx`) draws only a corner clock,
  a dock that hides after 3.5 s idle (shown while hovered, focused, or a
  sheet is open), and one non-modal sheet at a time (side sheet on wide
  screens, bottom sheet on narrow ones). Landscape shows the whole room;
  portrait fits the width and centres on the characters; an open side
  sheet shifts the room into the free space.
- **Feeding** follows the field's rules: completed blocks earn seeds (3 per
  Pomodoro, ~1 per 10 Flowtime minutes, max 5), abandoned blocks earn none,
  and the bird has no hunger meter or sad state.
- **Fullscreen** (dock button) toggles browser fullscreen with a screen
  wake lock. Timer phase transitions live in an always-mounted
  `TimerDriver`; when a block ends it opens the Focus sheet for the break.
- Calm Mode / reduced motion render single still frames in any place.

The lofi radio is the one deliberate exception to "works offline": an
opt-in `<audio>` stream that never autoplays and is never cached. Stations
come from the Radio Browser directory at play time (stream URLs rot) with
hard-coded fallbacks. It's written with Effect: the directory request has a
4 s timeout and one retry and falls back to an empty list; tuning is one
fiber that tries stations in turn (each with a 12 s timeout) until one
plays. Stop and "Next station" interrupt that fiber, which removes its
listeners and aborts the pending request.

The girl's little life (walks to Mochi, chats, phone breaks) is also an
Effect fiber (`cozy/director.ts`). Each step waits on rendered frames, so
it runs on scene time and pauses with the scene. Tapping her interrupts
the idle wait and starts a chat; Calm Mode interrupts the fiber and sits
her back down.

## Data model

```
settings: { soundMix, calmMode, timerConfig, theme }
task:     { id, title, quadrant: I|II|III|IV, context, trigger, done, createdAt }
habit:    { id, name, trigger, freezes, log: [dates], createdAt }   // max 3 active
session:  { id, mode, start, end, taskId? }                          // light, optional
journal:  { id, createdAt, feelings, thoughts }                      // local/encrypted
bird:     { seeds, fed, lastFedAt }                                  // growth-only
```

All of it persists via Zustand `persist` (localStorage now; IndexedDB if the
journal ever needs client-side encryption).

## Source layout

```
src/
  main.tsx              entry
  App.tsx               wallpaper + chrome
  styles.css            Phase 0 tokens, Calm Mode, reduced motion
  store/
    settings.ts         calmMode, timerConfig, soundMix, scene place (persisted)
    timer.ts            phase machine, timestamps, session log (persisted)
    tasks.ts            Eisenhower tasks, 10-per-quadrant cap (persisted)
    habits.ts           max-3 habits, freezes, local-tz streaks (persisted)
    journal.ts          entries + autosaved draft (persisted, local-only)
    bird.ts             seeds earned by focus, lifetime feedings (persisted)
    ui.ts               session-only: mixer on/off, open sheet, fullscreen
    timerClock.ts       clock formatting + display hooks
  audio/
    noise.ts            procedural noise engine + chime + chirp + thunder
    radio.ts            opt-in lofi radio stream with station fallback
  scene/
    cozyScene.ts        renderer, camera, lights by hour, bloom + grade, lightning
    cozy/kit.ts         toon materials, rounded shapes, painted textures, plants
    cozy/room.ts        cut-away room shell with a window; shared place types
    cozy/fx.ts          window view, steam, dust motes, fairy lights
    cozy/world.ts       sea, stilts, lighthouse, boat, rain, clouds, lightning
    cozy/girl.ts        the girl: chibi rig, write/eat, stand, walk, phone, talk
    cozy/director.ts    her routine with Mochi as an Effect fiber; speech lines
    cozy/bird.ts        the bird: hops, pecks seeds, hearts
    cozy/buddy.ts       Mochi, the little helper robot
    cozy/study.ts       the study (kotatsu nook)
    cozy/ramen.ts       the ramen shop
    pixel/outside.ts    painted window views: city, rain, sea, storm × hour
    pixel/core.ts       small 2D drawing helpers used by the views
    handle.ts           shared reference to the live scene
  components/
    TimerPanel.tsx      hybrid timer UI + 90-minute nudge
    Wallpaper.tsx       corner clock, idle dock, sheets
    BirdScene.tsx       the scene's stage (lazy-loads it) + feed button
    AmbientMode.tsx     TimerDriver, wake lock, fullscreen helpers
    BreakPanel.tsx      restorative break activities (Phase 2)
    BoardPanel.tsx      Eisenhower board, dnd-kit drag between quadrants
    HabitsPanel.tsx     gentle habit cards, one-tap logging
    JournalPanel.tsx    two-prompt editor, plain-text export
    FieldPanel.tsx      growth-only field of completed blocks
    NoiseMixer.tsx      lofi radio controls + per-colour gain sliders
    SettingsPanel.tsx   Calm Mode + durations + JSON export/import
public/
  manifest.webmanifest  PWA install metadata
  sw.js                 offline cache (network-first navigations)
  icon.svg              app icon
```
