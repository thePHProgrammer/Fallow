# Fallow

A calm, cozy, local-first focus app: a hybrid Pomodoro/Flowtime timer, a
cozy 3D lofi room with a little bird you feed with focus, lofi radio, procedural noise, restorative
breaks, an Eisenhower board, gentle habits, a private
journal, and a field that grows as you focus.

Land left fallow recovers. So does attention.

- **Local-first.** No backend, no account, no analytics. Everything persists
  to your browser's localStorage.
- **Indivisible focus blocks.** No pause button; a block either completes or
  is deliberately abandoned.
- **Procedural sound.** White, pink, and brown noise plus rain and ocean
  waves, all generated with the
  Web Audio API — no audio files, works offline.
- **A cozy lofi 3D wallpaper.** A little cut-away room floating on a soft
  gradient, seen from above at an isometric angle, drawn live with
  three.js: toon-shaded low-poly furniture, a warm lamp against a cool
  window, soft shadows, gentle bloom, dust in the light, film grain. Pick a
  scene in Settings: the **study** — a girl in a green hoodie and
  headphones writing at a kotatsu under the window, mushroom lamp glowing,
  tea steaming, fairy lights, bookshelf and bed — or the **ramen shop** —
  red paper lanterns, a chef stirring a steaming pot, a waving lucky cat,
  the girl slurping noodles at the counter. A little bird and Mochi, a
  hovering helper robot (an original design with a TV-screen face and a
  sprout antenna), keep her company in both; Mochi bobs along to the radio.
- **The sound mixer changes the weather — the whole scene, not just the
  window.** With sound on, **Waves** turns the room into a little stilt
  house on the open sea, with a lighthouse on a rocky islet (its beam
  sweeps at dusk and night) and a sailboat riding the swell. **Rain** rolls
  clouds in and rain falls across the whole picture. **Both** make a storm:
  heavy swell and whitecaps, dark clouds, lightning bolts — and thunder you
  can hear. The camera pulls back so it all fits. The light follows your
  clock: day, dusk, and a lamp-lit night.
- **Feed the bird.** Each completed focus block earns seeds; feed them and
  they drop onto the ledge, the bird hops over and pecks them up, a heart
  floats up and it chirps. Tap the bird and it hops too. It never gets hungry or leaves.
- **The girl and Mochi have a little life.** Every so often she puts her
  pencil down: she gets up and walks over to Mochi for a chat, chats from
  her seat, or picks up her phone and scrolls. Mochi turns to her and
  answers. Lines pop up as speech bubbles (some change with the weather,
  the hour and the radio). Tap either of them to start a chat. Calm Mode
  and reduced motion keep her seated and quiet.
- **Easy to find your way around.** The logo and name sit in the top
  corner. The menu at the bottom uses plain words — Timer, Sounds, To-Do,
  Habits, Diary, Garden, Settings, Help — on colourful, bouncy buttons, and
  every panel says in one sentence what it's for. First-time visitors get
  a short welcome guide (the Help button or the logo brings it back).
- **A live wallpaper.** The scene fills the whole screen — no tabs, no
  panels. Only a quiet clock sits in a corner (it becomes the countdown while
  a focus block runs). Move the mouse or tap and a small dock fades in:
  Focus, Sound, Board, Habits, Journal, Field, Settings, Fullscreen. Each
  opens one frosted sheet over the scene; Esc or × puts it away and the dock
  fades out again. On phones the scene re-frames around the characters and
  sheets slide up from the bottom. Fullscreen keeps the screen awake — made
  for a second monitor. Calm Mode and reduced motion hold the scene still.
- **Lofi radio (opt-in).** Streams live lofi when you press play, picking a
  working station from the public Radio Browser directory with fallbacks.
  The one feature that needs a connection; it never autoplays.
- **Growth-only gamification.** Completed blocks grow plants in the field;
  nothing decays, nothing is lost, rest is part of the cycle.
- **Installable PWA.** Works offline; export/import your data as JSON.
- **Calm by default.** Charcoal on off-white, generous line-height, visible
  focus rings, `prefers-reduced-motion` respected, and a Calm Mode toggle
  that mutes colour and motion entirely.

## Run it

```sh
npm install
npm run dev      # local dev server
npm run build    # type-check + production build in dist/
```

Deploys as a static site (e.g. Vercel) with zero configuration.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the staged plan and the
reasoning behind what was cut.
