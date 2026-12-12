// Skerryvore — the look: quality tiers, post-processing, PBR surfaces, environment,
// beam / sea / dust shaders, and the dev tuning panel. Nothing in here touches gameplay.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// ── Tunable defaults (the dev panel prints a block like this to paste back) ─────
export const LOOK = {
  exposureDark: 1.55,    // eye adapted to the dark, before the lamp is lit
  exposureLit: 0.92,     // once the mantle is at full brightness
  adaptSec: 1.0,         // time constant: settles in ~3 s
  bloomStrength: 0.42, bloomRadius: 0.4, bloomThreshold: 1.0, // only HDR-bright things bloom
  grain: 0.045, vignette: 0.55, desaturate: 0.12,
  envIntensity: 0.22,    // night environment: reflections only
  keyLight: 1.1,         // omni fill from the burner (no shadows)
  spotLight: 22.0,       // shadow-casting spots through the panels (shared between them)
  hazeIntensity: 0.07,   // light shafts inside the room
  dustCount: 380,
};

// ── Quality tiers ────────────────────────────────────────────────────────────
export const TIERS = {
  high: { name: 'high', lensMesh: [96, 140], pixelRatio: 1.5, post: true, bloom: 'full', shadows: 4, shadowSize: 512, transmission: true, dust: 1, haze: true, beamNoise: true, mist: 18, reef: 14, roomReflect: 3 },
  med: { name: 'med', lensMesh: [64, 92], pixelRatio: 1.25, post: true, bloom: 'half', shadows: 2, shadowSize: 512, transmission: false, dust: 0.4, haze: true, beamNoise: true, mist: 12, reef: 10, roomReflect: 0 },
  low: { name: 'low', lensMesh: [36, 52], pixelRatio: 1.0, post: false, bloom: 'off', shadows: 1, shadowSize: 256, transmission: false, dust: 0, haze: false, beamNoise: false, mist: 8, reef: 8, roomReflect: 0 },
};
const ORDER = ['low', 'med', 'high'];

// ?q=high|med|low, or a hash token (#q-high, #dev-q-low) for the artifact viewer, which passes only #names.
export function qualityOverride() {
  const q = new URLSearchParams(location.search).get('q');
  const h = (location.hash || '').replace('#', '').split('-');
  const k = h.indexOf('q');
  const v = q || (k >= 0 ? h[k + 1] : null);
  return v && TIERS[v] ? v : null;
}
export function devFromUrl() {
  return new URLSearchParams(location.search).has('dev') || (location.hash || '').replace('#', '').split('-').includes('dev');
}

// Auto-select: start at a tier, measure the real frame rate over 5 s, step down if needed (up to twice).
export function createAutoTier(start, onChange, locked) {
  let tier = start, t0 = 0, frames = 0, checks = 0, warm = 0;
  const samples = [];
  return {
    get tier() { return tier; },
    samples,
    tick() { // measured in wall-clock time, so very slow frames count as slow
      if (locked || checks >= 2) return;
      const now = performance.now();
      if (document.hidden) { t0 = 0; frames = 0; return; }
      if (!t0) { t0 = now; frames = 0; return; }
      if (warm < 1) { if (now - t0 > 1000) { warm = 1; t0 = now; frames = 0; } return; } // skip the first second (shader compiles)
      frames++;
      const acc = (now - t0) / 1000;
      if (acc < 5) return;
      const fps = frames / acc; samples.push({ tier, fps: +fps.toFixed(1) });
      t0 = now; frames = 0; checks++;
      const i = ORDER.indexOf(tier);
      const next = fps >= 50 ? i : fps >= 30 ? Math.max(0, i - 1) : 0;
      if (next !== i) { tier = ORDER[next]; onChange(tier, fps); } else checks = 2;
    },
  };
}

// ── Post-processing: Render → Bloom → grain + vignette → Output (tone map, sRGB) ─
const FilmShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uGrain: { value: 0.04 }, uVig: { value: 0.5 }, uDesat: { value: 0.1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uGrain, uVig, uDesat; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);                       // linear HDR here, before tone mapping
      float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
      c.rgb = mix(c.rgb, vec3(l), uDesat);                     // a photograph's restraint
      vec2 d = (vUv - 0.5) * vec2(uRes.x/uRes.y, 1.0);
      c.rgb *= mix(1.0 - uVig, 1.0, smoothstep(0.95, 0.2, length(d)));
      float n = hash(floor(vUv*uRes/1.5) + fract(uTime*7.3)*91.0) - 0.5;
      c.rgb *= 1.0 + n * uGrain * 2.0;                          // grain scales with the image, so blacks stay black
      c.rgb += n * uGrain * 0.02;
      gl_FragColor = c;
    }`,
};
export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), LOOK.bloomStrength, LOOK.bloomRadius, LOOK.bloomThreshold);
  const origSize = bloom.setSize.bind(bloom);
  let half = false;
  bloom.setSize = (w, h) => origSize(half ? Math.round(w / 2) : w, half ? Math.round(h / 2) : h);
  composer.addPass(bloom);
  const film = new ShaderPass(FilmShader); composer.addPass(film);
  composer.addPass(new OutputPass());
  return {
    composer, bloom, film,
    setHalfBloom(v) { half = v; },
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); film.uniforms.uRes.value.set(w * pr, h * pr); },
  };
}

// ── Procedural 1K PBR surfaces (albedo + roughness + normal) ─────────────────
// If ./assets/textures.json exists (CC0 sets from Poly Haven / ambientCG), those files replace these.
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function blot(g, w, h, n, col, r0, r1) { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = r0 + rnd() * (r1 - r0); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
function speck(g, w, h, n, col, r = 1) { g.fillStyle = col; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * r + 0.3, 0, 7); g.fill(); } }
function toTex(c, rep, srgb) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Height canvas → tangent-space normal map (Sobel)
function normalFrom(hc, strength) {
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, g] = cnv(w, h); const out = g.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz);
    const i = (y * w + x) * 4; out.data[i] = (nx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; out.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0); return c;
}
function surface(size, rep, drawAlbedo, drawHeight, drawRough, nStrength) {
  const [a, ga] = cnv(size, size); drawAlbedo(ga, size, size);
  const [hc, gh] = cnv(size, size); gh.fillStyle = '#808080'; gh.fillRect(0, 0, size, size); drawHeight(gh, size, size);
  const [r, gr] = cnv(size, size); drawRough(gr, size, size);
  return { map: toTex(a, rep, true), normalMap: toTex(normalFrom(hc, nStrength), rep, false), roughnessMap: toTex(r, rep, false) };
}
export function makeSurfaces(tier) {
  const S = tier === 'low' ? 256 : 512, B = tier === 'low' ? 512 : 1024;
  const out = {};
  // Brass: polished where hands go, tarnished in the crevices, fine scratches
  out.brass = surface(S, [2, 2], (g, w, h) => {
    g.fillStyle = '#a5803c'; g.fillRect(0, 0, w, h);
    blot(g, w, h, 40, 'rgba(70,52,22,0.45)', w * 0.02, w * 0.12); blot(g, w, h, 14, 'rgba(60,75,48,0.22)', w * 0.02, w * 0.06); blot(g, w, h, 18, 'rgba(255,226,160,0.22)', w * 0.04, w * 0.14);
  }, (g, w, h) => { for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.25})`; g.lineWidth = 0.6; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 6); g.stroke(); } },
  (g, w, h) => { g.fillStyle = '#5c5c5c'; g.fillRect(0, 0, w, h); blot(g, w, h, 30, 'rgba(200,200,200,0.5)', w * 0.03, w * 0.12); blot(g, w, h, 30, 'rgba(25,25,25,0.45)', w * 0.03, w * 0.1); }, 1.2);
  // Painted cast iron: dark green-grey paint, chipped to rusty iron, cast surface pitting
  out.iron = surface(S, [2, 2], (g, w, h) => {
    g.fillStyle = '#2c3430'; g.fillRect(0, 0, w, h);
    blot(g, w, h, 40, 'rgba(70,82,74,0.35)', w * 0.04, w * 0.16); blot(g, w, h, 30, 'rgba(8,10,9,0.4)', w * 0.05, w * 0.18);
    for (let i = 0; i < 110; i++) { const x = rnd() * w, y = rnd() * h, r = 1 + rnd() * w * 0.012; g.fillStyle = rnd() < 0.55 ? '#3b2618' : '#5a3a22'; g.beginPath(); g.ellipse(x, y, r * 1.7, r, rnd() * 3, 0, 7); g.fill(); }
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(16,12,8,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, (g, w, h) => { speck(g, w, h, 1800, 'rgba(0,0,0,0.35)', 1.6); speck(g, w, h, 900, 'rgba(255,255,255,0.2)', 1.2); },
  (g, w, h) => { g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, h); blot(g, w, h, 30, 'rgba(240,240,240,0.5)', w * 0.02, w * 0.08); }, 2.0);
  // Floor: painted cast-iron chequer plate, paint worn through along the walking ring
  out.floor = surface(B, [1, 1], (g, w, h) => {
    g.fillStyle = '#2a2e2b'; g.fillRect(0, 0, w, h);
    const s = w / 48; g.fillStyle = 'rgba(80,88,82,0.5)';
    for (let y = 0; y < h; y += s) for (let x = ((y / s) % 2) * s / 2; x < w; x += s) { g.save(); g.translate(x, y); g.rotate(((x / s + y / s) % 2) ? 0.8 : -0.8); g.fillRect(-s * 0.32, -s * 0.07, s * 0.64, s * 0.14); g.restore(); }
    g.save(); g.globalCompositeOperation = 'source-over';
    const cx = w / 2, cy = h / 2; for (let i = 0; i < 160; i++) { const a = rnd() * 6.283, r = w * (0.31 + rnd() * 0.08); blot(g, w, h, 0, '', 0, 0); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, rr = w * (0.01 + rnd() * 0.03); const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(92,80,66,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }
    g.restore(); blot(g, w, h, 40, 'rgba(0,0,0,0.3)', w * 0.02, w * 0.1);
  }, (g, w, h) => { const s = w / 48; g.fillStyle = '#d8d8d8'; for (let y = 0; y < h; y += s) for (let x = ((y / s) % 2) * s / 2; x < w; x += s) { g.save(); g.translate(x, y); g.rotate(((x / s + y / s) % 2) ? 0.8 : -0.8); g.fillRect(-s * 0.32, -s * 0.07, s * 0.64, s * 0.14); g.restore(); } },
  (g, w, h) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2; g.strokeStyle = 'rgba(70,70,70,0.6)'; g.lineWidth = w * 0.06; g.beginPath(); g.arc(cx, cy, w * 0.34, 0, 7); g.stroke(); }, 3.0);
  // Worn wood: dark varnished desk
  out.wood = surface(S, [1, 1], (g, w, h) => {
    g.fillStyle = '#3a2214'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '14,7,3' : '105,62,32'},${0.1 + rnd() * 0.25})`; g.lineWidth = 0.6 + rnd() * 2; g.beginPath(); let y = rnd() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) { y += (rnd() - 0.5) * 2.6; g.lineTo(x, y); } g.stroke(); }
    blot(g, w, h, 10, 'rgba(160,120,80,0.12)', w * 0.05, w * 0.2); blot(g, w, h, 8, 'rgba(10,5,2,0.3)', w * 0.05, w * 0.15);
  }, (g, w, h) => { for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(0,0,0,${0.1 + rnd() * 0.2})`; g.lineWidth = 1; g.beginPath(); let y = rnd() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) { y += (rnd() - 0.5) * 2.6; g.lineTo(x, y); } g.stroke(); } },
  (g, w, h) => { g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, w, h); blot(g, w, h, 20, 'rgba(40,40,40,0.5)', w * 0.05, w * 0.2); blot(g, w, h, 12, 'rgba(200,200,200,0.4)', w * 0.05, w * 0.2); }, 1.0);
  // Heavy canvas curtains
  out.canvas = surface(S, [1, 1], (g, w, h) => {
    g.fillStyle = '#8f8169'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(50,40,24,${0.05 + rnd() * 0.09})`; g.fillRect(x, 0, 1, h); }
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(255,240,210,${0.03 + rnd() * 0.05})`; g.fillRect(0, y, w, 1); }
    blot(g, w, h, 14, 'rgba(40,30,18,0.15)', w * 0.05, w * 0.2); g.fillStyle = 'rgba(60,40,20,0.35)'; g.fillRect(0, h - 10, w, 3);
  }, (g, w, h) => { for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.1})`; g.fillRect(x, 0, 1, h); } for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${0.1 + rnd() * 0.1})`; g.fillRect(0, y, w, 1); } },
  (g, w, h) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h); }, 1.4);
  // Walls: whitewashed plaster above a dark painted dado, grubby low down
  out.plaster = surface(B, [3, 1], (g, w, h) => {
    g.fillStyle = '#c9c4b6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f3532'; g.fillRect(0, h * 0.58, w, h * 0.42); g.fillStyle = '#1c201e'; g.fillRect(0, h * 0.58 - 5, w, 6);
    blot(g, w, h, 90, 'rgba(100,86,60,0.12)', w * 0.01, w * 0.06); blot(g, w, h, 40, 'rgba(0,0,0,0.14)', w * 0.02, w * 0.08);
    for (let i = 0; i < 50; i++) { const x = rnd() * w, len = h * (0.05 + rnd() * 0.25); g.strokeStyle = 'rgba(90,70,40,0.18)'; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 3, len); g.stroke(); }
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0.75, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(12,9,6,0.45)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, (g, w, h) => { blot(g, w, h, 300, 'rgba(255,255,255,0.18)', w * 0.003, w * 0.015); blot(g, w, h, 300, 'rgba(0,0,0,0.18)', w * 0.003, w * 0.015); },
  (g, w, h) => { g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#9a9a9a'; g.fillRect(0, h * 0.58, w, h * 0.42); }, 1.6);
  // Granite tower outside
  out.stone = surface(S, [6, 8], (g, w, h) => {
    g.fillStyle = '#5c5953'; g.fillRect(0, 0, w, h);
    const ch = h / 10; for (let y = 0; y < h; y += ch) { const off = (y / ch) % 2 ? 0 : w / 8; for (let x = -off; x < w; x += w / 4) { g.fillStyle = `rgb(${84 + rnd() * 24},${80 + rnd() * 22},${74 + rnd() * 20})`; g.fillRect(x + 2, y + 2, w / 4 - 4, ch - 4); } }
    speck(g, w, h, 2500, 'rgba(20,20,20,0.35)'); blot(g, w, h, 30, 'rgba(30,40,30,0.3)', w * 0.04, w * 0.15);
  }, (g, w, h) => { const ch = h / 10; g.fillStyle = '#202020'; for (let y = 0; y < h; y += ch) g.fillRect(0, y, w, 3); }, (g, w, h) => { g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, w, h); }, 2.0);
  // Sooty copper roof plates
  out.copper = surface(S, [6, 1], (g, w, h) => { g.fillStyle = '#251b16'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += w / 8) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, 0, 2, h); } blot(g, w, h, 25, 'rgba(60,80,66,0.22)', w * 0.04, w * 0.15); blot(g, w, h, 30, 'rgba(0,0,0,0.5)', w * 0.08, w * 0.2); },
    (g, w, h) => { for (let x = 0; x < w; x += w / 8) { g.fillStyle = '#d0d0d0'; g.fillRect(x, 0, 3, h); } }, (g, w, h) => { g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, w, h); }, 2.0);
  return out;
}

// Aged paper: fibres, foxing, darker edges. Used under the handwriting of notes and the log.
export function paperCanvas(w, h, tone = '#e3d6b4') {
  const [c, g] = cnv(w, h);
  g.fillStyle = tone; g.fillRect(0, 0, w, h);
  blot(g, w, h, 18, 'rgba(150,110,60,0.10)', Math.min(w, h) * 0.04, Math.min(w, h) * 0.2);
  speck(g, w, h, Math.floor(w * h / 900), 'rgba(110,80,40,0.18)', 1.1);
  for (let i = 0; i < w * h / 2500; i++) { g.strokeStyle = `rgba(120,95,60,${0.05 + rnd() * 0.08})`; g.lineWidth = 0.5; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 14, y + (rnd() - 0.5) * 5); g.stroke(); }
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,60,25,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  return c;
}
// A sheet that curls a little at the corners (for pinned notes)
export function curledSheet(w, h, curl = 0.012) {
  const geo = new THREE.PlaneGeometry(w, h, 8, 10), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2); p.setZ(i, curl * (Math.pow(Math.abs(x), 3) * 0.6 + Math.max(0, -y) ** 3 * 0.8 + (x * y > 0.5 ? 0.4 : 0) * (x * y - 0.5))); }
  geo.computeVertexNormals(); return geo;
}

// Glazing: salt smudges (roughness) and condensation (alpha), both cheap textures.
export function glassMaps() {
  const [r, g] = cnv(512, 256); g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 512, 256);
  blot(g, 512, 256, 70, 'rgba(160,160,160,0.35)', 10, 60); for (let i = 0; i < 80; i++) { g.strokeStyle = 'rgba(200,200,200,0.12)'; g.lineWidth = 2; g.beginPath(); const x = rnd() * 512; g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 8, rnd() * 256); g.stroke(); }
  const [c, gc] = cnv(512, 256); gc.fillStyle = 'rgba(0,0,0,0)'; gc.clearRect(0, 0, 512, 256);
  const grd = gc.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, 'rgba(255,255,255,0.35)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0.85)'); gc.fillStyle = grd; gc.fillRect(0, 0, 512, 256);
  gc.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { gc.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.6})`; gc.beginPath(); gc.arc(rnd() * 512, rnd() * 256, 0.8 + rnd() * 2.2, 0, 7); gc.fill(); }
  for (let i = 0; i < 40; i++) { gc.strokeStyle = 'rgba(0,0,0,0.8)'; gc.lineWidth = 1.5 + rnd() * 2; gc.beginPath(); const x = rnd() * 512, y = rnd() * 120; gc.moveTo(x, y); gc.lineTo(x + (rnd() - 0.5) * 6, y + 40 + rnd() * 120); gc.stroke(); }
  const rough = toTex(r, [6, 1], false), cond = toTex(c, [6, 1], false);
  return { rough, cond };
}

// Load CC0 texture sets dropped into ./assets (optional). Manifest: { "brass": { "map": "assets/brass_diff_1k.jpg", "normalMap": "...", "roughnessMap": "..." }, ... }
export async function loadAssetSurfaces(surfaces) {
  let manifest;
  try { const r = await fetch('./assets/textures.json', { cache: 'no-cache' }); if (!r.ok) return []; manifest = await r.json(); } catch (e) { return []; }
  const loader = new THREE.TextureLoader(), used = [];
  for (const [k, set] of Object.entries(manifest)) {
    if (!surfaces[k]) continue;
    for (const [slot, url] of Object.entries(set)) {
      if (!surfaces[k][slot]) continue;
      try {
        const t = await loader.loadAsync(url); const old = surfaces[k][slot];
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.copy(old.repeat); t.anisotropy = 4; if (slot === 'map') t.colorSpace = THREE.SRGBColorSpace;
        old.image = t.image; old.needsUpdate = true; used.push(url);
      } catch (e) { /* keep the procedural one */ }
    }
  }
  return used;
}

// A small generated night environment, for reflections only (not shown as background).
export function makeNightEnv(renderer) {
  const s = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(vec3(0.05,0.065,0.085), vec3(0.012,0.016,0.025), smoothstep(0.0,0.7,h));
      c = mix(c, vec3(0.006,0.008,0.01), smoothstep(0.0,-0.25,h)); gl_FragColor = vec4(c, 1.0); }`,
  }));
  s.add(sky);
  const warm = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.4, 0.7) }));
  warm.position.set(0, 0.5, 0); s.add(warm); // the lamp, seen in reflections
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.04).texture; pm.dispose();
  return env;
}

// ── Shared GLSL: 3D value noise ─────────────────────────────────────────────
const NOISE = `
  float h3(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i+vec3(0,0,0)),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }
  float fbm(vec3 p){ return 0.55*vnoise(p) + 0.3*vnoise(p*2.03+7.1) + 0.15*vnoise(p*4.1+3.3); }`;

// Beam through fog: back faces of a cone; each pixel integrates a soft gaussian around the axis at the
// view ray's closest approach, broken up by drifting 3D noise. Also used, faint, for shafts inside the room.
export function beamMaterial({ start, len, noise, inside = false }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false,
    defines: noise ? { NOISE: 1 } : {},
    uniforms: { uI: { value: 0 }, uFog: { value: 0.3 }, uCol: { value: new THREE.Color(1, 0.93, 0.78) }, uO: { value: new THREE.Vector3() }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vW; varying vec3 vD;
      void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; vD = normalize((modelMatrix*vec4(1.0,0.0,0.0,0.0)).xyz);
        gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform float uI, uFog, uTime; uniform vec3 uCol, uO; varying vec3 vW; varying vec3 vD;
      ${NOISE}
      void main(){
        vec3 V = normalize(vW - cameraPosition); vec3 D = normalize(vD); vec3 w0 = cameraPosition - uO;
        float b = dot(V, D), d = dot(V, w0), e = dot(D, w0), den = max(1.0 - b*b, 1e-4);
        float s = (b*e - d) / den, t = (e - b*d) / den;
        t = clamp(t, ${start.toFixed(2)}, ${(start + len).toFixed(2)});
        vec3 P = cameraPosition + V*max(s,0.0); vec3 Q = uO + D*t;
        float dist = length(P - Q);
        float rad = ${inside ? '0.33 + 0.07*t' : '0.25 + 0.085*t'};
        float across = exp(-1.8*(dist*dist)/(rad*rad));
        ${inside
          ? 'float along = smoothstep(0.45, 0.8, t) * (1.0 - smoothstep(1.6, 1.95, t)); float a = uI * across * along;'
          : `float along = exp(-t/(12.0 + 110.0*(1.0-uFog))) * smoothstep(${start.toFixed(2)}, ${(start + 5).toFixed(2)}, t) * (0.25 + 0.75*smoothstep(${start.toFixed(2)}, ${(start + 30).toFixed(2)}, t));
             float a = uI * across * along * (0.32 + 1.05*uFog) * clamp(rad / 1.2, 0.3, 1.0); // thin near the glass, a broad shaft further out`}
        #ifdef NOISE
          vec3 np = (P*0.5 + Q*0.5) * ${inside ? '3.0' : '0.14'} + vec3(uTime*${inside ? '0.08' : '0.22'}, uTime*0.05, -uTime*0.12);
          a *= mix(1.0, 0.2 + 1.6*fbm(np), ${inside ? '0.6' : '0.45 + 0.5*uFog'});
        #endif
        gl_FragColor = vec4(uCol, clamp(a, 0.0, 1.0)); }`,
  });
}

// Sea far below: dark, low-detail water; faint moving highlights where the beam passes overhead.
export function seaMaterial() {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uFogCol: { value: new THREE.Color() }, uFogD: { value: 0.01 }, uL: { value: 0 }, uB: { value: 0 }, uTime: { value: 0 }, uBase: { value: new THREE.Color(0x070c10) }, uSky: { value: new THREE.Color(0x1a2230) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }',
    fragmentShader: `uniform vec3 uFogCol, uBase, uSky; uniform float uFogD, uL, uB, uTime; varying vec3 vW;
      ${NOISE}
      void main(){
        vec2 p = vW.xz; float r = length(p); float ang = atan(p.y, p.x);
        float beam = 0.0;
        for (int i = 0; i < 4; i++) { float d = mod(ang - (uL + float(i)*1.5707963) + 3.14159265, 6.2831853) - 3.14159265; beam = max(beam, exp(-d*d/0.004)); }
        float rip = fbm(vec3(p*0.09, uTime*0.25)) ; float glint = smoothstep(0.62, 0.9, rip);
        vec3 c = uBase + uSky * 0.25 * smoothstep(80.0, 900.0, r);
        c += vec3(1.0,0.9,0.72) * uB * beam * glint * 0.7 * exp(-r/260.0) * smoothstep(20.0, 60.0, r);
        float dist = length(vW - cameraPosition); float f = 1.0 - exp(-pow(uFogD*dist, 2.0));
        gl_FragColor = vec4(mix(c, uFogCol, f), 1.0);
      }`,
  });
}

// Dust motes drifting near the light: tiny, slow, lit by the lamp and the passing panels.
export function dustPoints(count) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(count * 3), seedA = new Float32Array(count);
  for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, r = 0.55 + Math.pow(Math.random(), 0.7) * 1.2; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0.6 + Math.random() * 2.3; pos[i * 3 + 2] = Math.sin(a) * r; seedA[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seedA, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uB: { value: 0 }, uL: { value: 0 }, uCol: { value: new THREE.Color(1, 0.85, 0.6) }, uAmb: { value: 0.03 }, uPR: { value: 1 } },
    vertexShader: `attribute float aSeed; uniform float uTime, uB, uL, uPR; varying float vA;
      void main(){
        vec3 p = position; float t = uTime*0.05 + aSeed*40.0;
        p += vec3(sin(t*1.3+aSeed*9.0), sin(t*0.7+aSeed*5.0)*0.6, cos(t*1.1+aSeed*7.0)) * 0.12;
        p.y = mod(p.y + uTime*0.004*(0.5+aSeed) - 0.6, 2.3) + 0.6;
        vec3 toL = p - vec3(0.0, 1.9, 0.0); float d = length(toL);
        float ang = atan(toL.z, toL.x); float beam = 0.0;
        for (int i = 0; i < 4; i++) { float dd = mod(ang - (uL + float(i)*1.5707963) + 3.14159265, 6.2831853) - 3.14159265; beam = max(beam, exp(-dd*dd/0.03)); }
        vA = uB * (0.35/(0.2 + d*d) + beam*0.8*smoothstep(0.4, 0.7, d)) * (0.4 + 0.6*fract(aSeed*13.7));
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
        gl_PointSize = uPR * (1.2 + aSeed*1.6) * (1.6 / max(0.25, -mv.z));
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAmb; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c,c); if (r > 0.25) discard; float a = (vA + uAmb) * (1.0 - r*4.0); gl_FragColor = vec4(uCol, a); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
}

// ── Dev panel: live toggles and sliders; prints values to paste back as defaults ─
export function createLookPanel(look) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;right:8px;top:60px;z-index:50;width:230px;padding:10px 12px;background:rgba(0,0,0,.78);color:#cfe7cf;font:11px/1.5 ui-monospace,Menlo,monospace;border-radius:4px;pointer-events:auto';
  const toggles = ['bloom', 'grain', 'shadows', 'beam', 'fog', 'haze', 'dust'];
  const sliders = [['exposure', 0.3, 2.5, 0.01], ['bloomStrength', 0, 2, 0.01]];
  el.innerHTML = `<div id="lkHead" style="color:#fff;cursor:pointer">LOOK <span id="lkTier"></span> <span id="lkArrow"></span> <span id="lkFps" style="float:right"></span></div>
    <div id="lkBody" style="margin-top:4px"><div><select id="lkQ">${ORDER.map(q => `<option value="${q}">${q}</option>`).join('')}</select></div>
    ${toggles.map(t => `<label style="display:inline-block;width:48%"><input type="checkbox" data-t="${t}" checked> ${t}</label>`).join('')}
    ${sliders.map(([k, a, b, st]) => `<div>${k} <span id="lkv_${k}"></span><input type="range" data-s="${k}" min="${a}" max="${b}" step="${st}" style="width:100%"></div>`).join('')}
    <button id="lkPrint" style="margin-top:4px;width:100%">Print values</button><textarea id="lkOut" style="width:100%;height:70px;margin-top:4px;display:none;font:10px ui-monospace,monospace"></textarea></div>`;
  document.body.appendChild(el);
  let open = innerWidth >= 700; // collapsed by default on phones so it doesn't cover the game
  const show = () => { el.querySelector('#lkBody').style.display = open ? '' : 'none'; el.querySelector('#lkArrow').textContent = open ? '\u25BE' : '\u25B8'; el.style.width = open ? '230px' : 'auto'; };
  el.querySelector('#lkHead').onclick = () => { open = !open; show(); }; show();
  el.addEventListener('mousedown', (e) => e.stopPropagation()); el.addEventListener('touchstart', (e) => e.stopPropagation());
  el.querySelectorAll('input[data-t]').forEach(i => { i.checked = look.flags[i.dataset.t]; i.onchange = () => look.setFlag(i.dataset.t, i.checked); });
  el.querySelectorAll('input[data-s]').forEach(i => { i.value = look.get(i.dataset.s); el.querySelector('#lkv_' + i.dataset.s).textContent = (+i.value).toFixed(2); i.oninput = () => { look.set(i.dataset.s, +i.value); el.querySelector('#lkv_' + i.dataset.s).textContent = (+i.value).toFixed(2); }; });
  const q = el.querySelector('#lkQ'); q.value = look.tier; q.onchange = () => look.setTier(q.value, true);
  el.querySelector('#lkPrint').onclick = () => { const txt = look.print(); const o = el.querySelector('#lkOut'); o.style.display = 'block'; o.value = txt; console.log(txt); };
  let fr = 0, acc = 0;
  return {
    update(dt, tier) {
      fr++; acc += dt; if (acc > 0.5) { el.querySelector('#lkFps').textContent = (fr / acc).toFixed(0) + ' fps'; fr = 0; acc = 0; }
      el.querySelector('#lkTier').textContent = tier; if (q.value !== tier) q.value = tier;
    },
  };
}
