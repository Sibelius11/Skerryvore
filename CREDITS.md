# Credits

## Code
- **three.js** r170 (MIT): `vendor/three/`, including the EffectComposer, UnrealBloomPass, OutputPass and BufferGeometryUtils add-ons. Licence in `vendor/three/LICENSE.txt`.

## Fonts (via Fontsource, files in `vendor/fonts/`)
- Cedarville Cursive, Homemade Apple, Limelight: SIL Open Font License 1.1
- Poiret One: Apache License 2.0 / OFL as published by Fontsource

## Textures and environment
- **Procedural:** every surface texture (brass, painted cast iron, chequer floor plate, wood, canvas, plaster, granite, aged paper, glass smudges, condensation) is generated in code at load time (`src/look.js`). There are no third-party image files.
- **Night environment map:** also generated in code. No HDRI file is used.
- **CC0 drop-in:** to use CC0 sets from Poly Haven or ambientCG instead, put the ≤1K JPGs in `assets/` and list them in `assets/textures.json`, for example:
  `{ "brass": { "map": "assets/brass_diff_1k.jpg", "normalMap": "assets/brass_nor_gl_1k.jpg", "roughnessMap": "assets/brass_rough_1k.jpg" } }`
  Available keys: brass, iron, floor, wood, canvas, plaster, stone, copper. Credit the sets you use here.

## Sound
All sound is synthesised in `src/audio.js`. There are no samples.
