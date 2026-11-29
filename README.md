# Fallow

A calm, cozy, local-first focus app: a hybrid Pomodoro/Flowtime timer, a
little 3D bird you feed with focus, lofi radio, procedural noise, restorative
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
- **A living lo-fi diorama.** Drawn live with three.js: matte clay shapes
  in deep twilight fog, one warm amber lamp casting soft shadows, 150
  drifting fireflies, and a gentle bloom on everything that glows. A bird
  sits in a nest on a desk by a rainy window — tea steaming, fairy lights
  twinkling, a little radio that lights up when the lofi radio plays.
- **The sound mixer changes the weather.** Turn on sound and raise Waves:
  the bird flies out over a sunset sea of rolling waves with cream foam,
  past lighthouses and fishing boats that ride the swell. Add Rain and it
  becomes a storm — black skies, big waves, rain, lightning.
  Rain alone keeps it home, with heavier rain on the window.
- **Feed the bird.** Each completed focus block earns seeds; feed them and
  the bird pecks them up (or catches them mid-air), hearts float up, and
  it chirps. It never gets hungry or leaves.
- **A live wallpaper.** The scene fills the whole screen — no tabs, no
  panels. Only a quiet clock sits in a corner (it becomes the countdown while
  a focus block runs). Move the mouse or tap and a small dock fades in:
  Focus, Sound, Board, Habits, Journal, Field, Settings, Fullscreen. Each
  opens one frosted sheet over the scene; Esc or × puts it away and the dock
  fades out again. On phones the camera re-frames for a tall screen and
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

## Credits

Bird model: "Bird" by Kelli Ray (Google Poly), CC-BY.
