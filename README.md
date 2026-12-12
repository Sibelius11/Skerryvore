# Skerryvore — Night 1 (lantern room)

Playable prototype. One question: is tending a 1920s lighthouse lamp satisfying enough to hold someone for 10–15 minutes?

## Run
Plain static files, no build. Serve the folder (e.g. `python3 -m http.server`) or push to a GitHub repo and turn on Pages (root of `main`). three.js (r170, MIT) and the fonts (Fontsource, OFL/Apache) are bundled in `vendor/`, so nothing loads from a CDN. That matters because the artifact viewer, and some networks, block CDN files.

Opening `index.html` straight from disk (`file://`) won't work, because browsers block ES modules there. Use a server.

## Controls
- Desktop: click to capture the mouse, mouse to look, click to use, WASD to shuffle. Hold the click on the pump, valve and winding handle. If the browser refuses pointer lock (for example inside an iframe), you drag to look and click where you point.
- Phone: drag to look, tap to use, hold on the pump, valve and handle, tap the floor to shuffle there.
- Stopwatch: pick it up from the desk, then click or tap anywhere (or press Space/E) to start, and again to stop. Click the log book to put it down.

## Tutorial
The guide is on by default. A panel tells you the next action, the object you need pulses, and an arrow at the screen edge points to it when it's out of view. Once the light is lit, the guide switches to watch duties and shows pressure and clockwork meters. **H** hides it (on a phone, the ? / × button). To test the original notes-only version, open `index.html?tutorial=0`. Whether the guide was on is saved in each session's data (`tutorial`).

## Graphics and quality tiers
- **The look:** a 1920s photograph come alive. The lamp is the key light; the shadow-casting spots ride the rotating carriage, so the panel frames and prism rings throw moving shadows. The bullseye lens uses physical glass (transmission, IOR 1.5, a little dispersion, clearcoat) on the high tier. There is a beam broken up by drifting fog noise, fog banks that catch the beam, highlights on the sea, interior haze, dust motes, and smudged glazing that mists up as the fog thickens.
- **Post-processing chain:** Render, then Bloom (only HDR-bright things), then grain and vignette, then Output (ACES tone mapping, sRGB). Exposure adapts over about 3 s when the lamp lights.
- **Tiers:**
  - **High:** 4 shadow spots, transmissive lens, full bloom, dust, room reflections in the glass.
  - **Med:** 2 spots, clear-coated lens without transmission, half-resolution bloom.
  - **Low:** 1 spot, no bloom and no post (CSS grain instead), no dust, a simpler beam.
- **Choosing a tier:** desktop starts on high, phones on med. After 5 seconds the game measures the real frame rate and steps down if it's below 50 fps (to low below 30). To force a tier, add `?q=high|med|low`, or in the artifact viewer, which passes only #names, use `#q-high`.
- **Dev look panel:** `?dev` or `#dev` adds toggles (bloom, grain, shadows, beam, fog, haze, dust), sliders (exposure, bloom strength), a tier switch and an fps readout. **Print values** prints them, ready to paste into `LOOK` in `src/look.js`.
- **Benchmark:** `#dev-bench-q-high` (or `-med` / `-low`) lights the lamp and jumps to a foggy 22:30, so you can read the fps under full load. On GitHub Pages, use `?dev&q=high#dev-bench`.

## Look
- **Visual style:** a 1930s look in the spirit of Mafia: The City of Lost Heaven. Surfaces are procedural period textures: varnished planks, chipped bottle-green paint, tarnished brass, granite and linen.
- **Film grade:** a warm sepia grade, vignette and grain (`FilmShader` in `room.js`). On desktop there is also a light bloom.
- **Type:** Limelight and Poiret One for the Art Deco titles.

## Visibility
- **Fog through the night:** it follows `C.FOG_KEYS` (it rolls in, thins, then rolls in again) plus a slow drift.
- **Landmarks:** you judge visibility by what disappears, in order:
  - Tiree's lights to the north-east (gone above `VIS_GOOD_MAX`)
  - the steamer to the south-west (gone above `VIS_MODERATE_MAX`)
  - the surf on the reef below (gone above `VIS_POOR_MAX`)
- **Fog banks:** they drift around the tower and catch the beam. In thick fog, the lamp's own light turns the night into a glowing murk.

## Barometer
- **Close-up:** clicking the glass opens a close-up. The needle sticks until you tap the glass.
- **Reading:** you read the needle against the brass set-hand from the last reading, then pick the reading and whether it is falling, steady or rising.
- **Log:** both go into the log. The true values are kept in the session data, so you can see how well players read it.

## Files
- `src/systems.js`: lamp simulation, log, hints, metrics. **All tunables are in `C` at the top.**
- `src/room.js`: three.js greybox scene, input, picking, Principal Keeper's notes (`NOTES`).
- `src/audio.js`: all sound, synthesised with Web Audio.
- `src/look.js`: quality tiers, post-processing, procedural PBR surfaces, the night environment, beam, sea and dust shaders, and the dev look panel. Tunable defaults are in `LOOK` at the top.
- `vendor/`: three.js with the add-ons it uses, and the four font files.
- `assets/textures.json`: optional CC0 texture overrides (see CREDITS.md).
- `src/ui.js`: subtitles, notes, the log book and hourly form, title and end screens, dev panel.

## Dev mode
`index.html?dev` shows every system's state. **T** skips +1 in-game hour (the simulation runs in small steps, so neglect is logged honestly). **R** restarts. Sim events also go to the console.

## Evaluation data
This data is anonymous and never leaves the browser. Each session is saved to `localStorage["skerryvore.night1.sessions"]` (the last 50 are kept) and records:
- `lightingUpSec`: real seconds from the start until "Light lit" was written
- `hints`, `hintKeys`
- `pressureLowGameMin`, `lensStoppedGameMin`, `lensSlowGameMin`
- `floods`, `entriesWritten`, `entriesLate`, `entriesMissed`
- `stayedToEnd`, `leftAtGameMin`: set on `beforeunload` if the player leaves early
- `events`: a timestamped list, including stopwatch readings against the true flash period and wind/visibility choices against the truth

To read the data on a tester's machine, run `JSON.parse(localStorage['skerryvore.night1.sessions'])` in the console.
