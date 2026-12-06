# Games Hub

Static HTML/JS/CSS games collection (Snake, Tetris, Arkanoid, Asteroids, Space Invaders, Minesweeper, El Gato, Una pregunta rara, Flappy, Hook Run). No build tools, no dependencies, no tests.

## Serve locally

```sh
# Any static server works, e.g.:
python3 -m http.server 8000
npx serve .
```

## Structure

- `index.html` — games hub listing (links to all games)
- `shared/arcade.css` — cabinet kit used by the games: round caps (`.cap`), joystick (`.joystick`), control deck (`.deck`), printed labels (`.arcade-key`), top bar (`.top-bar`) with the sound popover. Each game sets its palette and fonts as `:root` tokens.
- `shared/layout.css` — responsive layout for the arcade games, loaded AFTER each game's own stylesheet. The board lives in a `.board-slot` (a size container) and is sized with container units so it always fits. Three layouts: column (portrait), short landscape (stick left, board centre, buttons right; `.top-bar` and `.deck` dissolve with `display: contents`) and wide desktop (board plus a side column with HUD, `.key-help` keyboard legend and deck). Each game declares `--board-ar`, `--board-px`, `--board-py`, `--board-cap` and `--slot-min` in its `:root`; Minesweeper updates `--board-ar` from JS because its board ratio changes per difficulty.
- `shared/sound-menu.js` — toggles the sound popover (`#sound-controls`) opened by the `.sound-toggle` button.
- `shared/key-press.js` — mirrors the keyboard on the on-screen controls: while a key listed in a control's `data-keys` (space-separated `KeyboardEvent.code` values) is held, the control gets the `pressed` class. Visual only; keep `data-keys` in sync with each game's keyboard adapter.
- `snake/` — self-contained Snake game (shared files: `../shared/arcade.css`, `../shared/sound-menu.js`), hexagonal layout in `js/`
  - Pure domain state machine in `js/domain/snake.js` (no DOM, no localStorage, no audio); port contracts in `js/ports/`; adapters in `js/adapters/`; composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/snake.js` → `js/ports/*` → `js/adapters/*` → `js/game.js`
  - Input (keyboard + touch) is wired post-construction through `window.game.input`
- `minesweeper/` — Minesweeper, hexagonal layout in `js/`
  - Pure domain in `js/domain/board.js` + `js/domain/game.js`; port contracts in `js/ports/`; adapters in `js/adapters/`; composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/*` → `js/ports/*` → `js/adapters/*` → `js/game.js`
- `chalk-tic-tac-toe/` — El Gato (tris de tiza), hexagonal layout in `js/`
  - Pure domain in `js/domain/board.js` (rules), `js/domain/ai.js` (cat opponent: easy random, normal heuristic, hard minimax that never loses) and `js/domain/game.js` (round, score, streak, persistence); port contracts in `js/ports/`; adapters in `js/adapters/`; composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/*` → `js/ports/*` → `js/adapters/*` → `js/game.js`
- `tetris/` — Tetris, hexagonal layout in `js/`
  - Pure domain in `js/domain/` (`pieces.js`, `board.js`, `scoring.js`, `highScores.js`, `das.js`, `tetris.js` state machine; no DOM, no localStorage, no audio); port contracts in `js/ports/`; adapters in `js/adapters/`; composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/*` → `js/ports/*` → `js/adapters/*` → `js/game.js` (domain files in the order listed in `index.html`)
  - Board: 12×20 grid, 20px blocks
- `arkanoid/` — Arkanoid/Breakout with levels, hexagonal layout in `js/`
  - Pure domain in `js/domain/` (`levels.js` brick layouts, `physics.js` ball rules, `game.js` state machine; no DOM, no localStorage, no audio); port contracts in `js/ports/`; adapters in `js/adapters/`; composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/*` → `js/ports/*` → `js/adapters/*` → `js/game.js` (domain files in the order listed in `index.html`)
  - 3 levels with different brick layouts, special bricks, power-ups
  - Board: 480×400 canvas
- `asteroids/` — Asteroids with power-ups, UFO, achievements, hexagonal layout in `js/`
  - Pure domain in `js/domain/` (`ship`, `asteroid`, `bullets`, `ufo`, `powerups`, `hyperspace`, `collision`, `difficulty`, `skins`, `achievements`, `scores` rules and the `game.js` state machine; no DOM, no localStorage, no audio); port contracts in `js/ports/`; adapters in `js/adapters/` (canvas renderer with `SpriteLoader`, DOM UI, keyboard, touch, pinch-zoom, effects, repository, clock, sound); composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/*` → `js/ports/*` → `js/adapters/*` → `js/game.js` (domain files in the order listed in `index.html`)
  - Board: 800×600 canvas
  - 4 difficulty presets, ship skins, 5 achievements, tutorial
- `flappy/` — Flappy, hexagonal layout in `js/`
  - Pure domain in `js/domain/` (`bird.js`, `pipes.js`, `game.js` state machine; no DOM, no localStorage, no audio); port contracts in `js/ports/`; adapters in `js/adapters/` (canvas renderer, DOM UI, keyboard, touch, sound, frame loop, repository, random); composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/*` → `js/ports/*` → `js/adapters/*` → `js/game.js` (domain files in the order listed in `index.html`)
  - Board: 360×480 canvas
  - Pipes spawn every ~180 frames (~3 s at 60 Hz), gap ~110px, base speed 2.5 px/frame (increases with score). Simulation is delta-time based, with a 3 s countdown before each round; the bird then hovers until the first flap (hold to rise, release to fall).
- `hookrun/` — Hook Run, hexagonal layout in `js/`
  - Pure domain in `js/domain/` (`player.js` hook state machine, `world.js` obstacles/zombies/pickups/pellets/particles, `powers.js` power-up timers and shield, `game.js` state machine; no DOM, no localStorage, no audio); port contracts in `js/ports/`; adapters in `js/adapters/` (canvas renderer, DOM UI, keyboard, touch, sound, frame loop, repository, random); composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/*` → `js/ports/*` → `js/adapters/*` → `js/game.js` (domain files in the order listed in `index.html`)
  - Board: 480×360 canvas
  - Auto-run runner: walls and pits scroll in and are hooked over with ↑/W (hold) — the hunter hangs from the obstacle's plank while it scrolls underneath and drops once it is behind. Each press throws one hook: release and press again for the next. Fire, spiked fences and electric fences have no beam and must be jumped; free beams (`anchor`) sometimes arrive with a horde of 4–6 zombies to swing over; the world never stops, so obstacles stay solid and a late or early release crashes. A Space jump (~68 px, ~0.85 s) clears pits, traps and zombies but not walls; the hook can also be thrown mid-jump. Zombie packs (walker, crawler, runner, 3-hit brute; up to 4, unlocked by distance) come from the front and are dropped by X-fired pellets or crushed by dropping from the rope onto them; 3 s countdown, max 3 s hang. Power-ups appear between obstacles and are picked up by running into them: rapid fire (10 s), double jump (15 s, high enough to clear walls), shield (one hit, then 1.2 s invulnerable), piercing pellets (10 s, 3 zombies) and bomb (clears the road, from distance 2000). Music is "Midnight Hunt", a synthesized 16-bar loop in D minor at 132 BPM (`MusicPlayer` in `js/adapters/sound.js`).
- `space-invaders/` — Space Invaders with levels, hexagonal layout in `js/`
  - Pure domain in `js/domain/` (`invaders.js` state machine, `aliens.js`, `ufo.js`, `particles.js`, `highscores.js`; no DOM, no localStorage, no audio); port contracts in `js/ports/`; adapters in `js/adapters/` (canvas renderer with `SpriteLoader`, DOM HUD, input, keyboard, touch, sound, frame loop, repository); composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/*` → `js/ports/*` → `js/adapters/*` → `js/game.js` (domain files in the order listed in `index.html`)
  - Aliens speed up as fewer remain, difficulty increases per level
  - Board: 240×400 canvas
- `fluid/` — real-time particle fluid/sand simulation (sandbox, no score), hexagonal layout in `js/`
  - Pure domain in `js/domain/fluid.js` (`FluidSim`: rules, tools and physics; no DOM, no localStorage); port contracts in `js/ports/` (clock, renderer, pointer, hud, input, repository); adapters in `js/adapters/` (frame loop, canvas renderer with sprite LUT, pointer, DOM panel/HUD, keyboard, localStorage); composition root in `js/game.js`
  - Script load order: `js/constants.js` → `js/domain/fluid.js` → `js/ports/*` → `js/adapters/*` → `js/game.js` (files in the order listed in `index.html`)
  - Clavet et al. 2005 double-density relaxation, spatial hash grid, typed arrays (capacity 3200), fixed 60 Hz timestep with accumulator driven by `FrameAdapter`
  - Two materials: `water` (fluid, allows negative pressure/cohesion) and `sand` (granular: cohesion via high rest density `rho0` + negative pressure, tangential viscosity `tau`, and anisotropic `drag` aligned with gravity — damps the perpendicular component so the pile keeps its shape while the parallel component (falling) stays free)
  - Walls are strokes of collision circles, grid-indexed, rebuilt when dirty; tools (draw/push/wall) are domain rules that consume the `PointerAdapter` state each step
  - Rendering via pregenerated sprite LUT (48 velocity steps); water uses `lighter` compositing
  - Board: canvas sized to the stage, dpr capped at 2

## Game controls

**Snake:** Arrow keys / WASD to steer, Space to restart after game over. Direction reversal blocked.

**Tetris:** ← → ↓ to move, ↑ to rotate, Space hard-drop, P / Escape pause, R restart, Enter start. DAS/ARR input system (170ms delay, 50ms repeat).

**Arkanoid:** ← → to move paddle, P / Escape pause, R restart, Enter start. Mouse controls paddle position.

**Asteroids:** ←/→ or A/D to rotate, ↑/W to thrust, Space to shoot, H for hyperspace, P / Escape pause, R restart, Enter start. Pinch-zoom (1x-2x) and double-tap reset on the canvas in portrait orientation.

**Space Invaders:** ← → or A/D to move, Space/Enter to shoot, P / Escape pause, R restart, Enter start.

**Flappy:** Space / FLAP cap / tap or click on the board to flap. MODE cap or M switches between hold-to-rise and classic impulse modes (persisted in `flappy_flap_mode`). Each round begins with a 3-second countdown and the bird hovers until the first flap; tapping the board also starts and restarts a round. P / Escape pause, R restart, Enter start.

**Hook Run:** Hold ↑/W (or the GANCHO cap) to hook — the hunter swings over the obstacle — release to let go early. One press throws one hook, so release before the next one. Space (or the SALTAR cap) jumps. X / the DISPARAR cap fires a pellet (forward only, ~0.28 s cooldown); tapping the board also fires. P / Escape pause, R restart, Enter start.

## Audio

All games use Web Audio API with synthesized oscillators (no audio files). `SoundManager` handles SFX, `MusicPlayer` handles BGM via scheduler. Each game has its own duplicated copy.

Audio requires a user gesture to start (browser autoplay policy). All games call `SoundManager.ensureAudio()` on first sound play.

Volume (SFX + BGM) and mute states are persisted per game in `localStorage` for all 10 games.

## localStorage keys

- `snakeHighScore` — Snake high score (number)
- `snake_audio_volume` / `snake_sfx_muted` — Snake audio prefs
- `tetris_highscores` — Tetris top 5 (JSON array)
- `tetris_player_name` — Tetris player name (string)
- `tetris_audio_volume` / `tetris_sfx_muted` / `tetris_bgm_volume` / `tetris_bgm_muted` — Tetris audio prefs
- `arkanoid_highscores` — Arkanoid top 5 (JSON array)
- `arkanoid_player_name` — Arkanoid player name (string)
- `arkanoid_audio_volume` / `arkanoid_sfx_muted` / `arkanoid_bgm_volume` / `arkanoid_bgm_muted` — Arkanoid audio prefs
- `si_highscores` — Space Invaders top 5 (JSON array)
- `si_player_name` — Space Invaders player name (string)
- `si_audio_volume` / `si_sfx_muted` / `si_bgm_volume` / `si_bgm_muted` — Space Invaders audio prefs
- `asteroid_highscores` / `asteroid_player_name` — Asteroids high scores + name
- `asteroid_audio_volume` / `asteroid_sfx_muted` / `asteroid_bgm_volume` / `asteroid_bgm_muted` — Asteroids audio prefs
- `asteroid_difficulty` — Asteroids selected difficulty
- `asteroid_ship_skin` — Asteroids selected ship color (`cyan`/`amber`/`green`/`pink`/`white`/`magenta`)
- `asteroid_achievements` — Asteroids achievements map (JSON `{ id: { unlocked, date } }`)
- `asteroid_tutorial_dismissed` — Asteroids tutorial "do not show again" flag
- `gatoState` — El Gato state (JSON `{ diff, score, round, soundOn }`)
- `flappy_highscores` — Flappy top 5 (JSON array)
- `flappy_player_name` — Flappy player name (string)
- `flappy_flap_mode` — Flappy flap mode (`hold` / `classic`, defaults to `hold`)
- `flappy_audio_volume` / `flappy_sfx_muted` / `flappy_bgm_volume` / `flappy_bgm_muted` — Flappy audio prefs
- `hookrun_highscores` — Hook Run top 5 (JSON array)
- `hookrun_player_name` — Hook Run player name (string)
- `hookrun_audio_volume` / `hookrun_sfx_muted` / `hookrun_bgm_volume` / `hookrun_bgm_muted` — Hook Run audio prefs
- `fluid_prefs` — Fluid sandbox prefs (JSON: mode, count, radius, gravity, tools)

## Easter egg

Tetris player name `JonSnow` / `Jon` / `JSnow` (case-insensitive, whitespace-stripped) activates a "North theme": GoT-flavored game over messages, blue accent color (`#88ccff`), and darker CSS theme.

In Asteroids, the same aliases (`jsnow` / `jonsnow` / `jon` / legacy `jsnof`) also grant a gold medal in the high scores table.

In Flappy, the same aliases (`jonsnow` / `jon` / `jsnow`) activate a "North theme": GoT-flavored game over messages, blue accent color (`#88ccff`), and darker CSS theme.

## Touch controls

All games have on-screen touch controls made of `.touch-btn[data-action]` elements, using `touchstart`/`touchend` events with `e.preventDefault()`. Directional input is a joystick: four `.joy-zone` wedges (`joy-up/right/down/left`, or only `joy-left`/`joy-right` inside `.joystick--h` for paddles). Actions are round arcade caps (`.cap`) inside an `.arcade-key` wrapper with a printed `.arcade-label`. A pressed control gets the `pressed` class, which tilts the stick through sibling selectors. Keep `data-action` values in sync with the JS handlers. Snake also supports swipe gestures on the canvas. Touch buttons toggle `keys` object state (DAS system in Tetris/Arkanoid/Space Invaders handles held keys).

## Sprite loading

Asteroids and Space Invaders use SVG sprites loaded via a small `SpriteLoader` helper (defined inline at the top of each game's `game.js`). It fetches the SVG text, wraps it in a Blob URL, and loads it into an `Image` once; subsequent calls return from a `Map` cache. Draw code uses `ctx.drawImage(sprite, ...)` inside the existing canvas pipeline so `shadowBlur`/`globalAlpha`/`rotate`/`filter` keep working.

Assets live in `asteroids/sprites/` and `space-invaders/sprites/`:

- `asteroids/`: `ship.svg` (white, tinted per skin via `source-in` compositing), `asteroid.svg`, `ufo.svg`, `bullet.svg`, `ufo-bullet.svg`, `powerup-{shield,double,life}.svg`
- `space-invaders/`: `player.svg`, `alien-{small,medium,large}.svg`, `ufo.svg`, `bullet.svg`, `alien-bullet.svg`

The 6 ship skins in Asteroids share a single white `ship.svg` and are tinted per skin using `globalCompositeOperation = 'source-in'` with the skin color from the `SHIP_SKINS` array (via `getShipColor()` in `asteroids/js/game.js`). If a sprite fails to load (offline, 404), the code falls back to the previous canvas drawing so gameplay never breaks.

## Design system

Each game is an arcade cabinet with its own identity. Palette, fonts and board frame live in that game's stylesheet (`:root` tokens plus overrides). The physical parts come from `shared/arcade.css`: round caps with a barrel (`.cap` with `.c-*` colors, `.is-xl`/`.is-lg`/`.is-sm`, `.is-ring`, `.is-lit`), the metal bezel and printed label (`.arcade-key`), the joystick and the control deck (`.deck`). Snake, Tetris, Arkanoid, Space Invaders, Asteroids, Minesweeper, Flappy and Hook Run use it. El Gato loads it for its caps. Una pregunta rara has no arcade controls on purpose.

Shared across games:
- Sound controls (mute SFX, mute BGM, volume slider) in a popover opened by the ♪ button in the top bar (`shared/sound-menu.js`), with persisted settings
- High scores table with medals, name, score, date (`.hs-*` classes)
- `setupTouchButton()` helper for touch/mouse events
- `prefers-reduced-motion` support and `:focus-visible` outlines
- Overlays that hide with `display` from the JS: keep the same ids, because the JS toggles them

Per-game identity:
- Snake: phosphor terminal (VT323), green screen and a red joystick ball
- Tetris: teal/coral neon (Orbitron) with a perspective grid; `North` theme overrides the tokens
- Arkanoid: steel frame and hazard stripes (Bungee), horizontal paddle joystick
- Space Invaders: cream 1978 cabinet with printed labels and a red FIRE cap (Press Start 2P)
- Asteroids: oscilloscope graticule and vector glow (Share Tech Mono)
- Minesweeper: olive field plates, hazard tape and stencil titles (Saira Stencil One); canvas numbers still use Press Start 2P
- El Gato: chalkboard and wooden frame (Caveat + Nunito)
- Una pregunta rara: midnight letter, serif type and ruled paper (Instrument Serif + Caveat)
- Flappy: sunset synthwave (Chakra Petch + Inter), neon orange pipes and a glowing bird
- Hook Run: gothic night (Saira Stencil One + Chakra Petch + Inter), bone moon and rust/toxic-green accents
- Fluidos: dark lab, water-cyan / sand-amber accent switching (Chakra Petch)

## No tests, no CI, no linting, no formatting config
