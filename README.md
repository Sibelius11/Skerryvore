# Skerryvore — Night 1 (lantern room)

Playable prototype. One question: is tending a 1920s lighthouse lamp satisfying enough to hold someone for 10–15 minutes?

## Run
Plain static files, no build. Serve the folder (e.g. `python3 -m http.server`) or push to a GitHub repo and turn on Pages (root of `main`). three.js (r170, MIT) and the fonts (Fontsource, OFL/Apache) are bundled in `vendor/`, so nothing loads from a CDN. That matters because the artifact viewer, and some networks, block CDN files.

Opening `index.html` straight from disk (`file://`) won't work, because browsers block ES modules there. Use a server.

## Controls
- Desktop: click to capture the mouse, mouse to look, click to use, WASD to shuffle. Hold the click on the pump, valve and winding handle. If the browser refuses pointer lock (for example inside an iframe), you drag to look and click where you point.
- Phone: drag to look, tap to use, hold on the pump, valve and handle, tap the floor to shuffle there.
- Stopwatch: pick it up from the desk, then click or tap anywhere (or press Space/E) to start, and again to stop. Click the log book to put it down.

## What the keeper is doing, and why
The job comes down to one rule: from sunset to sunrise, the light has to show its proper **character** (here one white flash every 10 seconds), bright, with no break. A navigator identifies a lighthouse by its flash pattern, which is printed in the List of Lights. A steady light, a slow flash or a dim yellow glow can be mistaken for another light, a ship or a cottage window. Each task protects part of that rule.

**Lighting up**
1. **Draw the curtains back.** By day they shield the lens. A lens that sends lamplight twenty miles out to sea would also focus sunlight onto the burner and could scorch it or start a fire. At night, closed curtains would block the beam.
2. **Preheat with methylated spirit.** The burner is an incandescent paraffin-vapour burner, the standard lighthouse lamp of the 1920s. It burns paraffin *vapour*, like a blowtorch, not liquid oil. The vaporiser tubes have to be hot before any oil reaches them, and the spirit flame in the cup gives that first heat. The cup spits while the tubes are still too cold.
3. **Pump up the pressure.** The oil is in a sealed tank. Pumping air in forces the oil up to the burner, and the working band (55–70 lb/in²) gives a steady flow. Past the red mark the safety valve lifts. Pumping while the spirit burns saves time before the vaporiser cools.
4. **Open the valve, then light the mantle.** The valve lets pressurised oil into the hot vaporiser, where it turns to vapour. Lit, the vapour heats a **mantle** (a fine oxide mesh) until it glows white, which gives far more light than a wick flame on the same oil. If the vaporiser is cold, the oil arrives as liquid, **floods** the burner and smokes. Soot then dims everything, so you wait for it to clear and start again.
5. **Brake off, wind the clockwork.** A heavy weight hangs down the tower. Winding raises it, and as it sinks it drives the clockwork that turns the lens. Each lens panel gathers the light into a beam, so a ship sees a flash each time a beam sweeps past it. Four panels and one turn every 40 seconds make one flash every 10 seconds.
6. **Write "Light lit" and the time.** The log is the station's official record. After a wreck, the first question is whether the light was showing and from when.

**On watch**
- **Keep the pressure in the band.** The burner uses oil, so the pressure falls. Less oil reaches the mantle, and the light goes dim, yellow and short-ranged.
- **Wind every half hour.** A full wind lasts about 36 minutes. As the weight nears the bottom the lens slows, which stretches the character. Then it stops and shows a steady light, the worst failure short of going out.
- **The hourly entry:**
  - **Barometer.** Tap the glass first, because an aneroid needle sticks. The trend matters more than the number: a falling glass means weather is coming.
  - **Wind.** Judged by ear on the glazing.
  - **Visibility.** Judged by which landmarks you can still see. It tells you how far your light is reaching tonight.
  - **Character, timed with the stopwatch.** You can't see your own light from outside, so timing it is how you check the machine runs at the right speed.
- **Sound the fog signal once the steamer is lost.** In fog a ship can pass a mile off and never see the light, but sound still carries. Once the steamer to the south-west disappears (visibility poor), the keeper fires an explosive charge every 10 minutes until she can be seen again:
  1. Take a charge from the **charge box** by the south-east window. It goes on the line.
  2. Hold the **winch** on the sill to wind it right up the **jib** outside, clear of the lantern.
  3. Press the **firing key**. It only fires once the charge is at the top, a safety interlock. A charge that goes off too close damages the light room, as one did at the Bell Rock.

  The interval is the fog signal's own character, just as the flash is the light's. The log records when the signal started, any report that was overdue, and when it stopped.

In the game the guide panel shows each of these reasons under the current step (the **Why** block). The log form repeats them for barometer, wind and visibility.

## Historical notes
- **Fog signal.** Skerryvore opened in 1844 with two fog bells, struck once every half minute. The 1954 fire set off fog-signal charges stored in the tower, so by then it used an explosive signal. I couldn't find the date of the change. Explosive (tonite) signals were the Northern Lighthouse Board's standard for rock stations: the Bell Rock had one from 1890, fired by battery and only once the charge was raised to the top of the lantern. The 10-minute interval is a game choice: the real Skerryvore interval isn't known here, and other stations used 5 to 20 minutes. All fog-signal tunables are in `C` (`FOG_SIGNAL_*`, `HOIST_SEC`).
- **The light's character.** One flash every 10 seconds is today's character (since 1959). The original 1844 light was brightest once a minute, and what it showed in 1925 isn't confirmed. The game keeps 10 seconds because timing a one-minute flash with a stopwatch would be tedious.
- **The burner.** The pressurised incandescent paraffin-vapour burner, methylated-spirit preheating and the working pressure of roughly 55–70 lb/in² match 1920s lighthouse practice. Skerryvore had an incandescent mantle by 1940.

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
- `fogShots`, `fogStartLateGameMin` (if the signal started more than 4 game minutes after the steamer was lost), `fogOverdueGameMin`, `fogShotsClear` (fired when not needed), `fogShotsEarly`
- `stayedToEnd`, `leftAtGameMin`: set on `beforeunload` if the player leaves early
- `events`: a timestamped list, including stopwatch readings against the true flash period and wind/visibility choices against the truth

To read the data on a tester's machine, run `JSON.parse(localStorage['skerryvore.night1.sessions'])` in the console.
