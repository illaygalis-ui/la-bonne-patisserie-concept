# Lighthouse Down

An arcade survival game for the browser. You keep a lighthouse through the worst storm in a hundred years: aim the beam to show ships the hidden rocks, keep the lamp fed with oil, and hold out from 9 pm until dawn.

Plain HTML, CSS and JavaScript (ES modules). No build step, no image files: everything is drawn on a canvas in code, and the sound is generated with Web Audio.

## Run it

ES modules don't load from `file://`, so serve the folder over HTTP:

```sh
cd lighthouse-down
python3 -m http.server 8000
# then open http://localhost:8000
```

Any static server works (`npx serve`, nginx, GitHub Pages, and so on).

### Controls

| | Desktop | Phone / tablet (landscape) |
|---|---|---|
| Aim the beam | move the mouse | drag a finger |
| Focus | hold the beam still | hold your finger still |
| Collect oil | click a floating barrel | tap it |
| Foghorn (once you have it) | `F` or `Space` | the Foghorn button |
| Pick an upgrade | click a card or press `1`–`3` | tap a card |

### Debug options

- `?speed=4` runs the night four times faster, for testing a full run quickly.
- `?fps` shows a frame-rate counter.
- `window.__LD` exposes `{ game, renderer, ui }` in the console.

## Tuning difficulty

Every tuning number lives in **`js/config.js`**, grouped by system. The values that matter most:

| To make it… | Change |
|---|---|
| **Harder overall** | raise `ships.speedRampEnd`, lower `ships.spawnIntervalEnd`, raise `rocks.initial` / `rocks.max` |
| **Easier overall** | the opposite, or raise `beam.halfWidth` (a wider cone shows more rocks at once) |
| **Tighter on oil** | raise `oil.burnPerSec` or `oil.focusBurnMult`, lower `oil.barrelAmount` |
| **More forgiving ships** | in `ships.types`, lower `reactTime` (how long a rock must stay lit before the ship sees it) and raise `memory` (how long a ship keeps avoiding a rock after the light moves on) |
| **Swingier beam** | lower `beam.damping` (more overshoot) or raise `beam.windJitter` |
| **Nastier gusts** | raise `gust.force`, shorten `gust.intervalStorm` |
| **Shorter or longer night** | `night.durationSec` (default 360 s = 6 minutes) |
| **More or fewer lives** | `rules.maxSinkings` |
| **Upgrade strength** | the `upgrades` block: `every` (ships per pick), `wideBeam`, `oilBurn`, `steadyDamping`, `steadyGust`, `foghornSec`, `foghornSlow`, `lifeboatCharges` |

Night progress runs from 0 (9 pm) to 1 (6 am). Several settings are keyed to it:

- `ships.groupSize` is a list of `[progress, max ships per group]` steps.
- `ships.ghostFrom` defaults to `6/9`, which is 3 am.
- `storm.peakAt` sets when the storm is at its worst.
- `storm.clearFrom` sets when it starts easing toward dawn.

## Code map

```
index.html        screens and HUD markup
css/style.css     all UI styling (fonts: Fraunces + Barlow Semi Condensed from Google Fonts)
js/config.js      every tuning number
js/main.js        boot and the game loop (requestAnimationFrame, dt capped at 50 ms)
js/game.js        rules: the night clock, spawning, oil, saving and sinking, upgrades, tutorial, endings
js/entities.js    rocks, ships (steering and rock avoidance), oil barrels, lifeboat
js/beam.js        beam physics: damped spring with overshoot, focus
js/weather.js     storm curve, rain, lightning, gusts
js/particles.js   spray, debris, sparks, distress flares
js/render.js      canvas rendering: sky, layered sea, ships, the lit and lightning passes, overlays
js/ui.js          DOM screens: title, HUD, hints, upgrade cards, end screen
js/input.js       mouse, touch and keyboard
js/audio.js       procedural Web Audio: rain, wind, thunder, foghorn, bells
js/save.js        best score and settings in localStorage
```

### How the light works

The scene is drawn in up to three passes. The **dark** pass is the storm as you'd see it without the lamp. The **lit** pass draws the same scene in lamp-gold on an off-screen canvas, which is then masked by a soft, blurred cone (rendered at quarter resolution) and composited on top. The **flash** pass redraws everything in cold white while lightning strikes.

The game logic uses the same cone (`Beam.illumination`) to decide which rocks are lit. A rock counts as seen by a ship only after it has stayed lit for that ship's `reactTime`.
