// Skerryvore — the lantern room. Greybox three.js scene, camera, input, interaction.
import * as THREE from 'three';
import { C } from './systems.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOOK, TIERS, qualityOverride, createAutoTier, createPost, makeSurfaces, paperCanvas, curledSheet, glassMaps, loadAssetSurfaces,
  makeNightEnv, beamMaterial, seaMaterial, dustPoints, createLookPanel } from './look.js';

// World layout (metres). Lens at the centre; you start on the −x side facing it.
export const POS = {
  burner: [0, 1.9, 0], cup: [0, 1.56, 0], valve: [0, 1.0, 0.44],
  clock: [-0.5, 0.6, 0], crank: [-0.56, 0.62, 0.17], brake: [-0.55, 0.95, -0.17],
  pump: [0.32, 0.6, 1.5], gauge: [0, 0.98, 1.4], tank: [0, 0.42, 1.58],
  can: [-0.55, 0.12, -0.45], desk: [0, 0.82, -1.52], baro: [0.48, 1.42, -1.79],
  hatch: [1.25, -0.6, 0],
  // Fog signal, on the south-east glazing: charge box on the floor, hoisting winch on the sill, firing key on the frame,
  // and outside, the jib the charge is wound up before it can be fired.
  fogBox: [0.975, 0.14, -1.393], winch: [1.466, 1.14, -1.145], fireKey: [1.699, 1.3, -0.757], jib: [2.36, 3.55, -1.84],
};
const JIB_A = -38 * Math.PI / 180, JIB_TIP_R = 3.0, JIB_Y = 3.55, CHARGE_LOW_Y = 1.5;
const ROOM_R = 2.0, GLASS_R = 1.95, CURTAIN_R = 1.84, SILL = 1.0, TOP = 3.05, EYE = 1.62;
const HL = new THREE.Color(0.16, 0.11, 0.05);
const GUIDE = new THREE.Color(0.55, 0.38, 0.12); // tutorial pulse

export const NOTES = {
  curtains: "Curtains stay drawn all day. That lens would take the sun and set the place alight.\n\nDraw them back at sunset, every one, afore ye touch anything else.\n\n— J.M., P.K.",
  spirit: "Spirit cup. Fill it from the can and put a match tae it.\n\nWait till she stops spitting. Light the oil cold and you'll be cleaning soot till Tuesday.",
  pump: "Pump to the red mark. Not past it.\n\nShe falls off through the night. Let her drop out the band and the light goes yellow, and the ships'll take us for a cottage window.",
  valve: "When the cup's done spitting, open the valve SLOW. Hold her steady.\n\nThen a match tae the mantle. Mind your eyebrows.",
  clock: "Brake off, then wind.\n\nWind her every half hour. If that lens stops, I'll know before you do.",
  fog: "Lose the steamer in the fog and ye fire the signal. A charge from the box, wind her right up the jib, then the key.\n\nEvery ten minutes till ye can see her again. She'll no' fire till she's at the top, and thank God for that.\n\nWrite down the time ye started.",
  log: "Write 'Light lit' and the time the minute she's turning.\n\nEvery hour after: the glass, the wind, how far ye can see, and time her wi' the watch. One flash every ten seconds. If it's no' ten, find out why.\n\nWrite what happened. Not what ye wish had.",
  baro: "Tap the glass afore ye read it.\n\nThe watch: pick it up, click her on at one flash, off at the next. Put it down by the book.",
};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData = { canvas: c, g };
  return t;
}
function wrap(g, text, x, y, maxW, lh) {
  for (const para of text.split('\n')) {
    if (!para) { y += lh * 0.6; continue; }
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); y += lh; line = word; } else line = test;
    }
    g.fillText(line, x, y); y += lh;
  }
  return y;
}

export function createRoom(canvas, sim, opts = {}) {
  const mobile = !!opts.mobile;
  const forced = qualityOverride();
  let tier = forced || (mobile ? 'med' : 'high');
  let Q = TIERS[tier];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile || devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = LOOK.exposureDark; // physically based lights (three r155+ default)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.environment = makeNightEnv(renderer); scene.environmentIntensity = LOOK.envIntensity; // reflections only, never the background
  scene.fog = new THREE.FogExp2(0x445058, 0.008);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 2000);
  camera.rotation.order = 'YXZ';
  const player = { x: -1.3, z: 0.05, yaw: -Math.PI / 2, pitch: 0.08, vx: 0, vz: 0, walkTo: null };
  scene.add(camera);

  // PBR surfaces (albedo, roughness, normal). Procedural 1K by default; CC0 sets in ./assets replace them if present.
  const T = makeSurfaces(tier);
  loadAssetSurfaces(T).then(used => { if (used.length && opts.dev) console.log('[look] CC0 textures from ./assets:', used); });
  const mats = {
    brass: new THREE.MeshStandardMaterial({ ...T.brass, metalness: 0.85, roughness: 0.55, normalScale: new THREE.Vector2(0.4, 0.4) }),
    iron: new THREE.MeshStandardMaterial({ ...T.iron, metalness: 0.35, roughness: 0.85, normalScale: new THREE.Vector2(0.6, 0.6) }),
    paint: new THREE.MeshStandardMaterial({ ...T.iron, metalness: 0.25, roughness: 0.8, normalScale: new THREE.Vector2(0.6, 0.6) }),
    stone: new THREE.MeshStandardMaterial({ ...T.stone, roughness: 1 }),
    wood: new THREE.MeshStandardMaterial({ ...T.wood, roughness: 0.7, normalScale: new THREE.Vector2(0.5, 0.5) }),
    floor: new THREE.MeshStandardMaterial({ ...T.floor, metalness: 0.3, roughness: 0.9, normalScale: new THREE.Vector2(0.8, 0.8) }),
    copper: new THREE.MeshStandardMaterial({ ...T.copper, metalness: 0.5, roughness: 0.8, side: THREE.BackSide }),
    dark: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }),
  };
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, opacity: 0 });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // ── Lights ───────────────────────────────────────────
  const hemi = new THREE.HemisphereLight(0x6f86a6, 0x141210, 0.35); scene.add(hemi); // blue-hour light through the glazing
  const lamp = new THREE.PointLight(0xffa860, 0.55, 5, 2); lamp.position.set(0.3, 0.98, -1.66); scene.add(lamp); // little paraffin hand-lamp on the desk
  const burnerLight = new THREE.PointLight(0xfff0d0, 0, 12, 2); burnerLight.position.set(...POS.burner); scene.add(burnerLight); // key light, no shadows
  const cupLight = new THREE.PointLight(0x8fb0ff, 0, 3, 2); cupLight.position.set(...POS.cup); scene.add(cupLight);

  // ── Sky, sea ─────────────────────────────────────────
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, fogAmt: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 glow; uniform float fogAmt; varying vec3 vP;
      void main(){ float h = clamp(vP.y,-0.2,1.0); vec3 c = mix(hor, top, pow(max(h,0.0),0.55));
        float sun = pow(max(dot(normalize(vec3(-0.6,0.0,-0.8)), normalize(vec3(vP.x,0.0,vP.z))),0.0),6.0)*smoothstep(0.35,0.0,abs(h));
        c += glow*sun*(1.0-fogAmt*0.6); c = mix(c, hor, fogAmt*smoothstep(0.5,-0.1,h)); gl_FragColor = vec4(c,1.0); }`,
  });
  const sky = add(new THREE.SphereGeometry(900, 24, 16), skyMat); sky.renderOrder = -1;
  const seaMat = seaMaterial();
  const sea = add(new THREE.PlaneGeometry(4000, 4000, 1, 1), seaMat, 0, -46, 0); sea.rotation.x = -Math.PI / 2;
  // The rock and tower below (barely seen)
  add(new THREE.CylinderGeometry(3.2, 4.6, 44, 20, 1, true), mats.stone, 0, -22.2, 0);

  // ── Out at sea: what you judge visibility by ─────────
  // Tiree to the north-east (gone first), a steamer passing (gone next), surf on the reef below (gone last).
  const SEA_Y = -46;
  const dotTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const lightSprite = (col, size) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.scale.set(size, size, 1); return sp; };
  const TIREE_A = -0.75, TIREE_D = 1500;
  const tiree = new THREE.Group(); tiree.position.set(Math.cos(TIREE_A) * TIREE_D, SEA_Y, Math.sin(TIREE_A) * TIREE_D); tiree.lookAt(0, SEA_Y, 0); scene.add(tiree);
  const landShape = new THREE.Shape(); landShape.moveTo(-900, 0);
  [[-820, 14], [-640, 22], [-500, 18], [-380, 30], [-250, 26], [-120, 40], [-40, 36], [60, 28], [200, 33], [330, 20], [470, 24], [600, 12], [760, 9], [900, 0]].forEach(([x, y]) => landShape.lineTo(x, y));
  const landMat = new THREE.MeshBasicMaterial({ color: 0x1a1d1f, transparent: true, fog: false, depthWrite: false });
  tiree.add(new THREE.Mesh(new THREE.ShapeGeometry(landShape), landMat));
  const tireeLights = [[-560, 6], [-470, 9], [-300, 12], [-80, 10], [140, 8], [180, 7], [420, 6]].map(([x, y]) => { const l = lightSprite(0xffc070, 26 + rnd2() * 10); l.position.set(x, y, 1); tiree.add(l); return l; });
  const steamer = new THREE.Group(); scene.add(steamer);
  const hullMat = new THREE.MeshBasicMaterial({ color: 0x15171a, transparent: true, fog: false, depthWrite: false });
  { const hull = new THREE.Mesh(new THREE.BoxGeometry(46, 5, 7), hullMat); hull.position.y = 2.5; steamer.add(hull);
    const house = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 6), hullMat); house.position.set(-4, 7, 0); steamer.add(house);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 8, 8), hullMat); funnel.position.set(2, 12, 0); steamer.add(funnel);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.5, 18, 0.5), hullMat); mast.position.set(14, 12, 0); steamer.add(mast); }
  const shipLights = { mast: lightSprite(0xfff4dc, 10), port: lightSprite(0xff4030, 8), stbd: lightSprite(0x40ff70, 8), deck: [lightSprite(0xffc070, 5), lightSprite(0xffc070, 5), lightSprite(0xffc070, 5)] };
  shipLights.mast.position.set(14, 21, 0); shipLights.port.position.set(6, 8, 3.8); shipLights.stbd.position.set(6, 8, -3.8);
  shipLights.deck.forEach((l, i) => l.position.set(-10 + i * 4, 7, 3.2));
  steamer.add(shipLights.mast, shipLights.port, shipLights.stbd, ...shipLights.deck);
  const foamTex = canvasTex(256, 128, (g, w, h) => { // breaking surf: soft streaks along the swell
    for (let i = 0; i < 22; i++) { const x = 40 + Math.random() * 176, y = 30 + Math.random() * 68; g.save(); g.translate(x, y); g.scale(1, 0.22); const r = 18 + Math.random() * 30; const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }
    g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(128, 64, 10, 128, 64, 120); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, w, h);
  });
  const reef = Array.from({ length: 14 }, (_, i) => {
    const a = -2.2 + (i / 14) * 2.8 + (rnd2() - 0.5) * 0.3, d = 65 + rnd2() * 80;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(22 + rnd2() * 26, 12 + rnd2() * 12), new THREE.MeshBasicMaterial({ map: foamTex, color: 0xd8d4c8, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = -a + Math.PI / 2 + (rnd2() - 0.5) * 0.4; m.position.set(Math.cos(a) * d, SEA_Y + 0.3, Math.sin(a) * d); scene.add(m);
    return { m, a, ph: rnd2() * 6 };
  });
  // Drifting fog banks around the tower, lit up when the beam sweeps through them
  const mistTex = canvasTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 26; i++) { const x = 60 + Math.random() * 136, y = 80 + Math.random() * 96, r = 25 + Math.random() * 45; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(128, 128, 20, 128, 128, 126); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  });
  const mist = Array.from({ length: 18 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    const o = { sp, a: rnd2() * Math.PI * 2, d: 14 + rnd2() * 110, y: -38 + rnd2() * 46, size: 40 + rnd2() * 70, spd: (0.004 + rnd2() * 0.006) * (rnd2() < 0.5 ? 1 : 0.6) };
    sp.scale.set(o.size, o.size * 0.55, 1); scene.add(sp); return o;
  });
  const beamNear = (a, L) => { let best = 0; for (let i = 0; i < C.LENS_PANELS; i++) { let d = Math.abs(((a - (L + i * Math.PI * 2 / C.LENS_PANELS)) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); best = Math.max(best, Math.exp(-d * d / 0.02)); } return best; };
  const fadeOut = (f, edge) => 1 - THREE.MathUtils.smoothstep(f, edge - 0.05, edge + 0.05);

  // ── Room shell ───────────────────────────────────────
  const floor = add(new THREE.CircleGeometry(ROOM_R, 40), mats.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.dynamic = true;
  const parapet = add(new THREE.CylinderGeometry(ROOM_R, ROOM_R, SILL, 40, 1, true), new THREE.MeshStandardMaterial({ ...T.plaster, roughness: 0.95, side: THREE.DoubleSide, normalScale: new THREE.Vector2(0.5, 0.5) }), 0, SILL / 2, 0);
  parapet.receiveShadow = true;
  add(new THREE.TorusGeometry(ROOM_R - 0.06, 0.06, 6, 48), mats.paint, 0, SILL, 0).rotation.x = Math.PI / 2; // sill ledge
  // Glazing: brass mullions, rails, glass
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + Math.PI / 12;
    const m = add(new THREE.BoxGeometry(0.05, TOP - SILL, 0.07), mats.brass, Math.cos(a) * GLASS_R, (SILL + TOP) / 2, Math.sin(a) * GLASS_R);
    m.rotation.y = -a;
  }
  for (const y of [SILL + 0.03, 2.05, TOP]) add(new THREE.TorusGeometry(GLASS_R, 0.025, 6, 60), mats.brass, 0, y, 0).rotation.x = Math.PI / 2;
  const GM = glassMaps();
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xa9bccb, transparent: true, opacity: 0.06, roughness: 0.08, roughnessMap: GM.rough, metalness: 0.0, envMapIntensity: 0.6, side: THREE.BackSide, depthWrite: false });
  const glass = add(new THREE.CylinderGeometry(GLASS_R, GLASS_R, TOP - SILL, 48, 1, true), glassMat, 0, (SILL + TOP) / 2, 0);
  const condMat = new THREE.MeshStandardMaterial({ color: 0x9aa6ae, transparent: true, opacity: 0, alphaMap: GM.cond, roughness: 0.6, side: THREE.BackSide, depthWrite: false });
  const cond = add(new THREE.CylinderGeometry(GLASS_R - 0.01, GLASS_R - 0.01, TOP - SILL, 48, 1, true), condMat, 0, (SILL + TOP) / 2, 0); // condensation, thickens with fog
  const roof = add(new THREE.ConeGeometry(ROOM_R + 0.05, 1.1, 40, 1, true), mats.copper, 0, TOP + 0.55, 0); roof.receiveShadow = true; roof.userData.dynamic = true;
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 12), mats.iron, 0, TOP + 0.95, 0); // vent

  // Stair hatch on the far side
  add(new THREE.BoxGeometry(0.62, 0.02, 0.62), mats.dark, 1.25, 0.005, 0);
  for (const [dx, dz, w, d] of [[0, 0.32, 0.66, 0.04], [0, -0.32, 0.66, 0.04], [0.32, 0, 0.04, 0.66], [-0.32, 0, 0.04, 0.66]]) add(new THREE.BoxGeometry(w, 0.04, d), mats.wood, 1.25 + dx, 0.02, dz);
  const lid = add(new THREE.BoxGeometry(0.6, 0.03, 0.6), mats.wood, 1.25 + 0.3, 0.3, 0); lid.rotation.z = Math.PI / 2.4; lid.position.x = 1.25 + 0.42;

  // ── Pedestal, clockwork, carriage, lens ──────────────
  const pedestal = add(new THREE.CylinderGeometry(0.36, 0.42, 1.2, 24), mats.paint, 0, 0.6, 0);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24), mats.brass, 0, 1.2, 0);
  const clockBox = add(new THREE.BoxGeometry(0.2, 0.62, 0.52), mats.paint, -0.42, 0.62, 0);
  // weight indicator: brass slot and pointer on the clock face
  const slotTex = canvasTex(64, 512, (g, w, h) => {
    g.fillStyle = '#c9b98d'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2116'; g.font = '30px serif'; g.textAlign = 'center';
    for (let i = 0; i <= 10; i++) { const y = 20 + i * (h - 40) / 10; g.fillRect(i % 5 ? 36 : 22, y - 2, i % 5 ? 20 : 34, 4); }
    g.fillStyle = '#8a1a14'; g.fillRect(14, h - 84, 36, 64);
  });
  const slot = add(new THREE.PlaneGeometry(0.07, 0.46), new THREE.MeshStandardMaterial({ map: slotTex, roughness: 0.7 }), -0.521, 0.62, -0.02);
  slot.rotation.y = -Math.PI / 2;
  const weightPtr = add(new THREE.BoxGeometry(0.03, 0.02, 0.1), mats.brass, -0.53, 0.42, -0.02); weightPtr.userData.dynamic = true;
  // crank (hold to wind)
  const crankG = new THREE.Group(); crankG.position.set(-0.53, 0.62, 0.17); scene.add(crankG);
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 8), mats.iron, -0.04, 0, 0, crankG).rotation.z = Math.PI / 2;
  const arm = new THREE.Group(); arm.position.x = -0.08; crankG.add(arm);
  add(new THREE.BoxGeometry(0.02, 0.14, 0.03), mats.iron, 0, 0.06, 0, arm);
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 8), mats.wood, -0.045, 0.12, 0, arm).rotation.z = Math.PI / 2;
  // brake lever
  const brakeG = new THREE.Group(); brakeG.position.set(-0.53, 0.92, -0.17); scene.add(brakeG);
  add(new THREE.BoxGeometry(0.025, 0.2, 0.025), new THREE.MeshStandardMaterial({ color: 0x7a1d16, roughness: 0.6 }), 0, 0.09, 0, brakeG);
  add(new THREE.SphereGeometry(0.025, 10, 8), mats.brass, 0, 0.2, 0, brakeG);
  brakeG.rotation.x = 0.3;

  const carriage = new THREE.Group(); carriage.position.set(0, 1.22, 0); scene.add(carriage);
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 28), mats.brass, 0, 0.03, 0, carriage);
  // THE LENS. Each panel is a bullseye: a convex centre and stepped dioptric rings, so it really bends the flame.
  const lensPhysical = () => new THREE.MeshPhysicalMaterial({
    color: 0xf2fbff, metalness: 0, roughness: 0.03, ior: 1.5, transmission: 1, thickness: 0.05, dispersion: 0.25,
    attenuationColor: new THREE.Color(0xdff2e8), attenuationDistance: 1.2, clearcoat: 1, clearcoatRoughness: 0.04,
    specularIntensity: 1, envMapIntensity: 1.6, emissive: new THREE.Color(0xfff3d6), emissiveMap: flashMap, emissiveIntensity: 0, side: THREE.DoubleSide,
  });
  const lensSimple = () => new THREE.MeshPhysicalMaterial({
    color: 0xd8f0ff, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6,
    emissive: new THREE.Color(0xfff3d6), emissiveMap: flashMap, emissiveIntensity: 0, side: THREE.DoubleSide, depthWrite: false,
  });
  function bullseyeGeo(w, h, seg) { // a convex lens face with smooth Fresnel steps (fine mesh so the rings don't alias)
    const g = new THREE.PlaneGeometry(w, h, seg[0], seg[1]), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y);
      const dome = 0.03 * Math.max(0, 1 - (r / 0.13) ** 2) ** 2;                                // central bullseye (meets the rings without a crease)
      const f = r > 0.13 ? ((r - 0.13) / 0.06) % 1 : 0;
      const ring = r > 0.13 ? 0.008 * (1 - f) * THREE.MathUtils.smoothstep(f, 0, 0.25) * THREE.MathUtils.smoothstep(r, 0.13, 0.16) : 0; // dioptric prism rings
      const edge = THREE.MathUtils.clamp((0.3 - Math.max(Math.abs(x), Math.abs(y) * 0.69)) / 0.03, 0, 1);
      p.setZ(i, (dome + ring) * edge);
    }
    g.computeVertexNormals(); return g;
  }
  // The flash: a bright bullseye fading to the panel edges, not a flat sheet
  const flashMap = canvasTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 140); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#d8d8d8'); gr.addColorStop(0.7, '#3a3a3a'); gr.addColorStop(1, '#080808');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = 'lighter'; for (let r = 40; r < 130; r += 19) { g.strokeStyle = 'rgba(90,90,90,0.5)'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
  });
  let paneGeo = bullseyeGeo(0.62, 0.9, Q.lensMesh);
  const ringGeo = mergeGeometries([1, 2, 3, 4].map(r => new THREE.TorusGeometry(r * 0.07 + 0.04, 0.006, 4, 32)));
  const lensMat = lensSimple(); lensMat.emissiveMap = null; lensMat.envMapIntensity = 0.7; lensMat.color.set(0xb8c8d0); lensMat.opacity = 0.28; // top & bottom prism rings
  const panels = [];
  for (let i = 0; i < C.LENS_PANELS; i++) {
    const a = i / C.LENS_PANELS * Math.PI * 2;
    const p = new THREE.Group(); p.rotation.y = -a; carriage.add(p);
    const mat = Q.transmission ? lensPhysical() : lensSimple();
    const pane = add(paneGeo, mat, 0.42, 0.68, 0, p); pane.rotation.y = Math.PI / 2;
    const rings = add(ringGeo, mats.brass, 0.418, 0.68, 0, p); rings.rotation.y = Math.PI / 2; rings.castShadow = true; // brass ring frames throw moving shadows
    for (const z of [0.31, -0.31]) add(new THREE.BoxGeometry(0.03, 0.95, 0.03), mats.brass, 0.42, 0.68, z, p).castShadow = true;
    for (const y of [0.22, 1.14]) add(new THREE.BoxGeometry(0.03, 0.03, 0.64), mats.brass, 0.42, y, 0, p).castShadow = true;
    panels.push({ a, mat, pane });
  }
  for (const [y, r] of [[1.25, 0.32], [1.33, 0.36], [0.13, 0.42], [0.2, 0.36]]) { const m = add(new THREE.TorusGeometry(r, 0.03, 6, 36), lensMat, 0, y, 0, carriage); m.rotation.x = Math.PI / 2; m.castShadow = true; } // prism rings
  const cap = add(new THREE.ConeGeometry(0.35, 0.2, 16, 1, true), mats.brass, 0, 1.44, 0, carriage); cap.castShadow = true;
  carriage.children[0].castShadow = true; carriage.children[0].receiveShadow = true;
  // Shadow-casting spots ride on the carriage, one through each panel (fewer on lower tiers).
  const spotGroup = new THREE.Group(); spotGroup.position.set(0, 0.68, 0); carriage.add(spotGroup);
  const spots = [];
  for (let i = 0; i < C.LENS_PANELS; i++) {
    const a = i / C.LENS_PANELS * Math.PI * 2;
    const sp = new THREE.SpotLight(0xfff0d0, 0, 9, 0.62, 0.35, 2); // a panel-shaped throw of light
    sp.target.position.set(Math.cos(a), -0.05, Math.sin(a)); // panel i faces (cos a, 0, sin a) in the carriage frame
    sp.shadow.bias = -0.0008; sp.shadow.normalBias = 0.02; sp.shadow.camera.near = 0.08; sp.shadow.camera.far = 9;
    spotGroup.add(sp); spotGroup.add(sp.target); spots.push(sp);
  }

  // Burner, mantle, spirit cup (fixed, inside the lens)
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 8), mats.brass, 0, 1.55, 0).userData.dynamic = true;
  const cupMesh = add(new THREE.CylinderGeometry(0.07, 0.05, 0.035, 16, 1, true), mats.brass, ...POS.cup);
  const spiritFlame = add(new THREE.ConeGeometry(0.045, 0.12, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x6a8cff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), POS.cup[0], POS.cup[1] + 0.08, POS.cup[2]);
  spiritFlame.visible = false;
  const mantleMat = new THREE.MeshStandardMaterial({ color: 0x777066, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0, roughness: 0.9 });
  const mantle = add(new THREE.CylinderGeometry(0.035, 0.03, 0.1, 14), mantleMat, ...POS.burner);
  const collar = add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), mats.brass, POS.burner[0], POS.burner[1] - 0.065, POS.burner[2]);
  const glareTex = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.2, 'rgba(255,230,180,0.5)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
  glare.position.set(...POS.burner); glare.scale.set(1.2, 1.2, 1); scene.add(glare);
  // Interior haze: a wide soft halo round the lamp, and faint shafts from the lens (on the carriage, so they turn with it)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
  halo.position.set(...POS.burner); halo.scale.set(3.4, 3.4, 1); scene.add(halo);
  const shaftGeo = new THREE.CylinderGeometry(0.5, 0.45, 1.6, 20, 1, false); shaftGeo.translate(0, -0.8, 0); shaftGeo.rotateZ(Math.PI / 2); shaftGeo.translate(0.4, 0, 0);
  const shaftMat = beamMaterial({ start: 0.4, len: 1.6, noise: Q.beamNoise, inside: true }); shaftMat.uniforms.uO.value.set(...POS.burner);
  const shafts = new THREE.Group(); shafts.position.y = POS.burner[1]; scene.add(shafts);
  for (let i = 0; i < C.LENS_PANELS; i++) { const m = new THREE.Mesh(shaftGeo, shaftMat); m.rotation.y = -i / C.LENS_PANELS * Math.PI * 2; shafts.add(m); }
  // Dust motes near the light
  const dust = dustPoints(LOOK.dustCount); scene.add(dust);
  // Smoke after a flood
  const smokeTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(120,112,104,0.9)'); gr.addColorStop(1, 'rgba(120,112,104,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const smoke = Array.from({ length: 14 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false })); scene.add(sp); return { sp, life: Math.random() }; });

  // Valve on the feed pipe
  add(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), mats.iron, 0, 0.04, 0.95).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.98, 8), mats.iron, 0, 0.52, 0.42);
  const valveWheel = add(new THREE.TorusGeometry(0.07, 0.012, 6, 20), new THREE.MeshStandardMaterial({ color: 0x6b1d18, roughness: 0.5, metalness: 0.3 }), ...POS.valve);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.14, 0.01, 0.01), valveWheel.material, 0, 0, 0, valveWheel).rotation.z = i * Math.PI / 3;
  add(new THREE.SphereGeometry(0.03, 10, 8), mats.brass, POS.valve[0], POS.valve[1], POS.valve[2] - 0.03);

  // Pressure tank, pump, gauge
  const tank = add(new THREE.CylinderGeometry(0.22, 0.22, 0.72, 20), mats.brass, ...POS.tank);
  add(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mats.brass, POS.tank[0], POS.tank[1] + 0.36, POS.tank[2]);
  add(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6), mats.iron, POS.gauge[0], POS.gauge[1] - 0.12, POS.gauge[2] + 0.06);
  const gaugeTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e9e1c8'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#2b241a'; g.stroke();
    const ang = (p) => (-225 + p / 100 * 270) * Math.PI / 180;
    g.lineWidth = 16; g.strokeStyle = 'rgba(70,110,60,0.55)'; g.beginPath(); g.arc(128, 128, 92, ang(C.PRESSURE_BAND_LOW), ang(C.PRESSURE_RED)); g.stroke();
    g.strokeStyle = '#b01a10'; g.lineWidth = 8; g.beginPath(); g.moveTo(128 + Math.cos(ang(C.PRESSURE_RED)) * 78, 128 + Math.sin(ang(C.PRESSURE_RED)) * 78); g.lineTo(128 + Math.cos(ang(C.PRESSURE_RED)) * 118, 128 + Math.sin(ang(C.PRESSURE_RED)) * 118); g.stroke();
    g.fillStyle = '#2b241a'; g.strokeStyle = '#2b241a'; g.lineWidth = 3; g.font = 'bold 20px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let p = 0; p <= 100; p += 10) {
      const a = ang(p); g.beginPath(); g.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); g.stroke();
      if (p % 20 === 0) g.fillText(p, 128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80);
    }
    g.font = 'italic 15px Georgia'; g.fillText('lb. per sq. in.', 128, 180);
  });
  const gaugeFace = add(new THREE.CircleGeometry(0.1, 28), new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.4 }), ...POS.gauge);
  gaugeFace.rotation.y = Math.PI;
  add(new THREE.TorusGeometry(0.1, 0.012, 6, 28), mats.brass, POS.gauge[0], POS.gauge[1], POS.gauge[2] + 0.002).rotation.y = Math.PI;
  const needle = new THREE.Group(); needle.position.set(POS.gauge[0], POS.gauge[1], POS.gauge[2] - 0.006); needle.rotation.y = Math.PI; scene.add(needle);
  add(new THREE.BoxGeometry(0.004, 0.085, 0.003), new THREE.MeshBasicMaterial({ color: 0x111111 }), 0, 0.035, 0, needle);
  // pump barrel + lever
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.7, 12), mats.brass, POS.pump[0], 0.35, POS.pump[2]);
  const pumpG = new THREE.Group(); pumpG.position.set(POS.pump[0], 0.74, POS.pump[2]); scene.add(pumpG);
  add(new THREE.BoxGeometry(0.03, 0.03, 0.5), mats.iron, 0, 0, -0.22, pumpG);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8), mats.wood, 0, 0, -0.47, pumpG).rotation.z = Math.PI / 2;
  pumpG.rotation.x = 0.35;

  // Spirit can
  const can = add(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 14), new THREE.MeshStandardMaterial({ color: 0x24406a, roughness: 0.5, metalness: 0.5 }), POS.can[0], 0.1, POS.can[2]);
  add(new THREE.CylinderGeometry(0.01, 0.015, 0.1, 6), mats.brass, POS.can[0] + 0.05, 0.24, POS.can[2]).rotation.z = -0.6;

  // Desk, log book, stopwatch, hand lamp, barometer
  const deskTop = add(new THREE.BoxGeometry(0.95, 0.04, 0.48), mats.wood, 0, 0.78, -1.52); deskTop.userData.dynamic = true; deskTop.castShadow = deskTop.receiveShadow = true;
  for (const [x, z] of [[-0.43, -1.32], [0.43, -1.32], [-0.43, -1.72], [0.43, -1.72]]) add(new THREE.BoxGeometry(0.04, 0.78, 0.04), mats.wood, x, 0.39, z);
  const bookTex = canvasTex(1024, 704, () => {});
  const book = new THREE.Group(); book.position.set(-0.1, 0.81, -1.5); book.rotation.x = -0.12; scene.add(book);
  add(new THREE.BoxGeometry(0.46, 0.02, 0.32), new THREE.MeshStandardMaterial({ color: 0x3a1a12, roughness: 0.8 }), 0, -0.005, 0, book);
  const pageGeo = new THREE.PlaneGeometry(0.44, 0.3, 24, 4); { const pp = pageGeo.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i); pp.setZ(i, 0.012 * Math.sin(Math.abs(x) / 0.22 * Math.PI) * (Math.abs(x) > 0.004 ? 1 : 0)); } pageGeo.computeVertexNormals(); } // the open book's pages bow
  const pages = add(pageGeo, new THREE.MeshStandardMaterial({ map: bookTex, roughness: 0.92 }), 0, 0.007, 0, book);
  pages.rotation.x = -Math.PI / 2; pages.receiveShadow = true;
  const bookPaper = paperCanvas(1024, 704);
  const swTex = canvasTex(256, 256, (g) => drawStopwatch(g, 0));
  const swDesk = add(new THREE.CylinderGeometry(0.035, 0.035, 0.015, 20), new THREE.MeshStandardMaterial({ color: 0xbfbfb5, metalness: 0.9, roughness: 0.25 }), 0.3, 0.81, -1.42);
  const swFaceDesk = add(new THREE.CircleGeometry(0.031, 20), new THREE.MeshStandardMaterial({ map: swTex, roughness: 0.4 }), 0.3, 0.818, -1.42); swFaceDesk.rotation.x = -Math.PI / 2;
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.04, 12), mats.brass, 0.3, 0.82, -1.66);
  add(new THREE.CylinderGeometry(0.045, 0.04, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa040, emissiveIntensity: 1.2, transparent: true, opacity: 0.6 }), 0.3, 0.9, -1.66);
  const baroTex = canvasTex(512, 512, (g) => drawBaroDial(g, 512));
  const baroG = new THREE.Group(); baroG.position.set(...POS.baro); baroG.lookAt(0, POS.baro[1], 0); scene.add(baroG);
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 28), mats.wood, 0, 0, -0.02, baroG).rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(0.11, 28), new THREE.MeshStandardMaterial({ map: baroTex, roughness: 0.4 }), 0, 0, 0.001, baroG);
  const baroNeedle = new THREE.Group(); baroNeedle.position.z = 0.006; baroG.add(baroNeedle);
  add(new THREE.BoxGeometry(0.004, 0.1, 0.002), new THREE.MeshBasicMaterial({ color: 0x111111 }), 0, 0.04, 0, baroNeedle);
  const baroSetHand = new THREE.Group(); baroSetHand.position.z = 0.004; baroG.add(baroSetHand);
  add(new THREE.BoxGeometry(0.006, 0.085, 0.002), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.8, roughness: 0.3 }), 0, 0.045, 0, baroSetHand);
  add(new THREE.TorusGeometry(0.115, 0.01, 6, 28), mats.brass, 0, 0, 0.004, baroG);
  // Stopwatch in hand (child of camera)
  const swHand = new THREE.Group(); swHand.position.set(0.17, -0.15, -0.33); swHand.rotation.x = 0.9; camera.add(swHand); swHand.visible = false;
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.015, 20), swDesk.material, 0, 0, 0, swHand);
  const swHandFace = add(new THREE.CircleGeometry(0.031, 24), new THREE.MeshBasicMaterial({ map: swTex }), 0, 0.009, 0, swHand); swHandFace.rotation.x = -Math.PI / 2;
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 8), swDesk.material, 0, 0, -0.042, swHand).rotation.x = Math.PI / 2;

  // ── Curtains ─────────────────────────────────────────
  const curtainMat = new THREE.MeshStandardMaterial({ ...T.canvas, roughness: 1, side: THREE.DoubleSide, emissive: new THREE.Color(0x6c6a74), emissiveIntensity: 0.0, normalScale: new THREE.Vector2(0.7, 0.7) });
  const STRIPS = 14;
  const curtains = [];
  const stripGeo = new THREE.PlaneGeometry(CURTAIN_R * Math.PI / 2 / STRIPS * 1.08, TOP - SILL - 0.1);
  const stripInst = new THREE.InstancedMesh(stripGeo, curtainMat, C.CURTAIN_COUNT * STRIPS); stripInst.receiveShadow = true; scene.add(stripInst);
  let stripN = 0;
  for (let c = 0; c < C.CURTAIN_COUNT; c++) {
    const a0 = c * Math.PI / 2 + Math.PI / 4 - Math.PI / 4 + Math.PI / 4; // centred on 45°, 135°, ...
    const start = a0 - Math.PI / 4, span = Math.PI / 2;
    const strips = [];
    for (let i = 0; i < STRIPS; i++) {
      const m = new THREE.Object3D(); m.position.y = (SILL + TOP) / 2 + 0.02; m.userData.idx = stripN++;
      strips.push(m);
    }
    add(new THREE.TorusGeometry(CURTAIN_R, 0.008, 4, 24, span), mats.brass, 0, TOP - 0.04, 0).rotation.set(Math.PI / 2, 0, start);
    const hit = add(new THREE.CylinderGeometry(CURTAIN_R - 0.02, CURTAIN_R - 0.02, TOP - SILL, 10, 1, true, Math.PI / 2 - start - span, span), hitMat, 0, (SILL + TOP) / 2, 0);
    hit.material = hitMat.clone(); hit.material.side = THREE.DoubleSide; hit.visible = false;
    curtains.push({ start, span, strips, open: 0, hit });
  }
  function layoutCurtain(cu) {
    const n = cu.strips.length, half = n / 2, o = cu.open;
    cu.strips.forEach((m, i) => {
      const closedA = cu.start + (i + 0.5) / n * cu.span;
      const left = i < half;
      const k = left ? i : n - 1 - i;
      const edge = left ? cu.start + 0.03 + k * 0.012 : cu.start + cu.span - 0.03 - k * 0.012;
      const a = closedA + (edge - closedA) * o;
      const r = CURTAIN_R - (i % 2) * 0.03 * (1 - o) - o * 0.02 * (i % 2);
      m.position.x = Math.cos(a) * r; m.position.z = Math.sin(a) * r;
      const fold = (i % 2 ? 0.28 : -0.28) * (1 - o) + (left ? 1 : -1) * (i % 2 ? 1.25 : 1.1) * o;
      m.rotation.y = -a + Math.PI / 2 + fold;
      m.scale.x = 1 - 0.55 * o;
      m.updateMatrix(); stripInst.setMatrixAt(m.userData.idx, m.matrix);
    });
    stripInst.instanceMatrix.needsUpdate = true;
  }
  curtains.forEach(layoutCurtain);

  // ── Beams ────────────────────────────────────────────
  // Fake volumetric beam: back faces of a cone; each pixel integrates a soft gaussian
  // around the beam axis (closest approach of the view ray to the axis), fading with fog.
  const BEAM_LEN = 320, BEAM_START = GLASS_R + 0.05;
  const beamGeo = new THREE.CylinderGeometry(1.2, 34, BEAM_LEN, 28, 1, false);
  beamGeo.translate(0, -BEAM_LEN / 2, 0); beamGeo.rotateZ(Math.PI / 2); beamGeo.translate(BEAM_START, 0, 0);
  let beamMat = beamMaterial({ start: BEAM_START, len: BEAM_LEN - BEAM_START, noise: Q.beamNoise }); beamMat.uniforms.uO.value.set(...POS.burner);
  const beams = new THREE.Group(); beams.position.y = POS.burner[1]; scene.add(beams);
  for (let i = 0; i < C.LENS_PANELS; i++) { const b = new THREE.Mesh(beamGeo, beamMat); b.rotation.y = -i / C.LENS_PANELS * Math.PI * 2; beams.add(b); }

  // ── Fog signal: charge box, winch, firing key; jib and charge outside ──
  const boxMat = new THREE.MeshStandardMaterial({ ...T.wood, color: 0x8a6a48, roughness: 0.75 });
  const fogBoxG = new THREE.Group(); fogBoxG.position.set(...POS.fogBox); fogBoxG.lookAt(0, POS.fogBox[1], 0); scene.add(fogBoxG);
  add(new THREE.BoxGeometry(0.4, 0.26, 0.28), boxMat, 0, 0, 0, fogBoxG).castShadow = true;
  const boxLid = add(new THREE.BoxGeometry(0.42, 0.03, 0.3), new THREE.MeshStandardMaterial({ color: 0x7a2418, roughness: 0.6 }), 0, 0.145, 0, fogBoxG);
  { const lab = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#d9c9a4'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a1a10'; g.font = 'bold 34px Georgia'; g.textAlign = 'center'; g.fillText('TONITE', w / 2, 42); g.font = '20px Georgia'; g.fillText('FOG SIGNAL · DANGER', w / 2, 76); });
    add(new THREE.PlaneGeometry(0.26, 0.1), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.9 }), 0, 0.02, 0.141, fogBoxG); }
  // winch on the sill: drum, crank, and the line running up the glazing and out through the roof
  const winchG = new THREE.Group(); winchG.position.set(...POS.winch); winchG.lookAt(0, POS.winch[1], 0); scene.add(winchG);
  add(new THREE.BoxGeometry(0.26, 0.12, 0.08), mats.iron, 0, -0.07, -0.02, winchG);
  const winchDrum = add(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 14), new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.8, metalness: 0.3 }), 0, 0.02, 0, winchG);
  winchDrum.rotation.z = Math.PI / 2;
  const winchArm = new THREE.Group(); winchArm.position.set(0.1, 0.02, 0); winchG.add(winchArm);
  add(new THREE.BoxGeometry(0.015, 0.11, 0.02), mats.iron, 0.01, 0.045, 0, winchArm);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 8), mats.wood, 0.045, 0.09, 0, winchArm).rotation.z = Math.PI / 2;
  { const a = Math.atan2(POS.winch[2], POS.winch[0]), r = 1.9, h = TOP - POS.winch[1];
    add(new THREE.CylinderGeometry(0.005, 0.005, h, 5), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 1 }), Math.cos(a) * r, POS.winch[1] + h / 2, Math.sin(a) * r); }
  // firing key: a battery box on the window frame with a brass plunger key
  const keyG = new THREE.Group(); keyG.position.set(...POS.fireKey); keyG.lookAt(0, POS.fireKey[1], 0); scene.add(keyG);
  const keyBox = add(new THREE.BoxGeometry(0.17, 0.13, 0.07), new THREE.MeshStandardMaterial({ color: 0x2a2a26, roughness: 0.5, metalness: 0.3 }), 0, 0, -0.02, keyG);
  const keyPlunger = add(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xb08a3a, metalness: 0.85, roughness: 0.35 }), 0, 0.01, 0.035, keyG);
  keyPlunger.rotation.x = Math.PI / 2;
  const keyLamp = add(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshStandardMaterial({ color: 0x401010, emissive: 0xff3010, emissiveIntensity: 0 }), 0.055, 0.04, 0.02, keyG);
  // the jib: an iron arm out from above the lantern, with a pulley; the charge rides its line up to the tip
  { const ca = Math.cos(JIB_A), sa = Math.sin(JIB_A), r0 = ROOM_R - 0.05, L = JIB_TIP_R - r0, jm = new THREE.MeshStandardMaterial({ color: 0x1c1d1e, roughness: 0.8, metalness: 0.4 });
    const arm = add(new THREE.BoxGeometry(L, 0.05, 0.05), jm, ca * (r0 + L / 2), JIB_Y, sa * (r0 + L / 2)); arm.rotation.y = -JIB_A;
    const sL = Math.hypot(L * 0.7, JIB_Y - TOP), strut = add(new THREE.BoxGeometry(sL, 0.035, 0.035), jm, ca * (r0 + L * 0.35), (JIB_Y + TOP) / 2, sa * (r0 + L * 0.35));
    strut.rotation.order = 'YZX'; strut.rotation.y = -JIB_A; strut.rotation.z = Math.atan2(JIB_Y - TOP, L * 0.7);
    const pulley = add(new THREE.TorusGeometry(0.05, 0.015, 6, 14), jm, ca * JIB_TIP_R, JIB_Y - 0.06, sa * JIB_TIP_R); pulley.rotation.y = -JIB_A + Math.PI / 2; }
  const jibLine = add(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), new THREE.MeshBasicMaterial({ color: 0x3a342a, fog: false }), 0, 0, 0); jibLine.userData.dynamic = true;
  const chargeMesh = add(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 12), new THREE.MeshStandardMaterial({ color: 0x9a6a44, roughness: 0.9, emissive: 0x2a1a10, emissiveIntensity: 0.4 }), 0, 0, 0); chargeMesh.userData.dynamic = true;
  // the report: a flash at the jib tip that lights up the fog
  const bangLight = new THREE.PointLight(0xfff0d0, 0, 40, 1.6); bangLight.position.set(...POS.jib); scene.add(bangLight);
  const bangFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
  bangFlash.position.set(...POS.jib); bangFlash.material.depthTest = false; bangFlash.renderOrder = 10; scene.add(bangFlash); // the glow fills the fog, roof or no roof
  let bang = 0, keyPress = 0;

  // ── Notes pinned beside each device ──────────────────
  const noteMeshes = {};
  function noteTex(text) {
    return canvasTex(256, 320, (g, w, h) => {
      g.drawImage(paperCanvas(w, h, '#e8dcbd'), 0, 0);
      g.fillStyle = '#231a12'; g.font = '22px "Homemade Apple", cursive';
      wrap(g, text.split('\n\n')[0], 16, 42, w - 30, 30);
      g.fillStyle = '#6a1a10'; g.beginPath(); g.arc(w / 2, 12, 6, 0, Math.PI * 2); g.fill();
    });
  }
  const notePlacements = {
    curtains: { p: [-1.86, 1.5, 0.5], look: [0, 1.5, 0] },
    spirit: { p: [-0.25, 1.0, -0.33], look: [-1, 1.0, -1.3] },
    pump: { p: [-0.1, 0.6, 1.355], look: [-0.1, 0.6, 0] },
    valve: { p: [0.16, 1.08, 0.41], look: [0.5, 1.08, 2] },
    clock: { p: [-0.523, 0.85, 0.09], look: [-2, 0.85, 0.09] },
    log: { p: [0.36, 0.8025, -1.34], flat: true },
    baro: { p: [-0.48, 1.45, -1.80], look: [0, 1.45, 0] },
    fog: { p: [1.612, 1.6, -0.969], look: [0, 1.6, 0] },
  };
  const noteGeo = curledSheet(0.1, 0.125);
  for (const [k, v] of Object.entries(notePlacements)) {
    const m = add(noteGeo, new THREE.MeshStandardMaterial({ map: noteTex(NOTES[k]), roughness: 0.92, side: THREE.DoubleSide }), ...v.p);
    if (v.flat) { m.rotation.x = -Math.PI / 2; m.rotation.z = 0.25; } else { m.lookAt(...v.look); m.rotation.z += (Math.random() - 0.5) * 0.15; }
    noteMeshes[k] = m;
  }

  // ── Static batching: merge fixed meshes that share a material (fewer draw calls for phones)
  {
    const shared = new Set(Object.values(mats).concat([parapet.material]));
    const groups = new Map();
    for (const m of [...scene.children]) {
      if (!m.isMesh || m.userData.dynamic || !shared.has(m.material) || [pedestal, parapet, tank, clockBox, cupMesh, collar].includes(m)) continue;
      m.updateMatrixWorld();
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!groups.has(m.material)) groups.set(m.material, []);
      groups.get(m.material).push(g); scene.remove(m);
    }
    for (const [mat, list] of groups) { const merged = mergeGeometries(list); if (!merged) continue; const mm = new THREE.Mesh(merged, mat); mm.receiveShadow = true; mm.castShadow = mat === mats.wood; scene.add(mm); }
    for (const m of [pedestal, clockBox, tank]) { m.castShadow = true; m.receiveShadow = true; }
  }

  // ── Interactives ─────────────────────────────────────
  const inter = [];
  function hitSphere(p, r) { const m = add(new THREE.SphereGeometry(r, 8, 6), hitMat, ...p); m.visible = false; return m; } // raycast ignores visibility
  function reg(def) {
    def.highlight = (def.highlight || []).map(m => { m.material = m.material.clone(); return { m, base: m.material.emissive ? m.material.emissive.clone() : null }; });
    def.hit.userData.inter = def; inter.push(def); return def;
  }
  const A = sim.act;
  curtains.forEach((cu, i) => reg({ id: 'curtain' + i, kind: 'click', hit: cu.hit, enabled: () => !sim.s.curtains[i], highlight: [], strips: cu.strips, down: () => A.curtain(i) }));
  reg({ id: 'can', kind: 'click', hit: hitSphere([POS.can[0], 0.14, POS.can[2]], 0.15), highlight: [can], down: () => A.pour() });
  reg({ id: 'cup', kind: 'click', hit: hitSphere(POS.cup, 0.13), highlight: [cupMesh], down: () => A.lightCup() });
  reg({ id: 'mantle', kind: 'click', hit: hitSphere(POS.burner, 0.14), highlight: [collar], down: () => A.lightMantle() });
  reg({ id: 'valve', kind: 'hold', hit: hitSphere(POS.valve, 0.13), highlight: [valveWheel], down: () => A.valveDown(), up: () => A.valveUp() });
  reg({ id: 'pump', kind: 'hold', hit: hitSphere([POS.pump[0], 0.72, POS.pump[2] - 0.25], 0.26), highlight: [pumpG.children[0]], down: () => A.pumpDown(), up: () => A.pumpUp() });
  reg({ id: 'gauge', kind: 'look', hit: hitSphere(POS.gauge, 0.11), highlight: [] });
  reg({ id: 'crank', kind: 'hold', hit: hitSphere([-0.62, 0.66, 0.17], 0.12), highlight: [arm.children[0]], down: () => A.windDown(), up: () => A.windUp() });
  reg({ id: 'brake', kind: 'click', hit: hitSphere([-0.56, 1.0, -0.17], 0.1), highlight: [brakeG.children[0]], down: () => A.brake() });
  reg({ id: 'log', kind: 'click', hit: hitSphere([-0.1, 0.83, -1.5], 0.2), highlight: [pages], down: () => opts.onLog && opts.onLog(A.logClick()) });
  reg({ id: 'stopwatch', kind: 'click', hit: hitSphere([0.3, 0.82, -1.42], 0.08), enabled: () => !sim.s.stopwatch.held, highlight: [swDesk], down: () => A.stopwatchPick() });
  reg({ id: 'baro', kind: 'click', hit: hitSphere(POS.baro, 0.15), highlight: [baroG.children[0]], down: () => A.readBarometer() });
  reg({ id: 'fogbox', kind: 'click', hit: hitSphere([POS.fogBox[0], 0.2, POS.fogBox[2]], 0.24), highlight: [boxLid], down: () => A.takeCharge() });
  reg({ id: 'winch', kind: 'hold', hit: hitSphere(POS.winch, 0.16), highlight: [winchDrum], down: () => A.hoistDown(), up: () => A.hoistUp() });
  reg({ id: 'firekey', kind: 'click', hit: hitSphere(POS.fireKey, 0.12), highlight: [keyBox], down: () => A.fire() });
  for (const [k, m] of Object.entries(noteMeshes)) reg({ id: 'note:' + k, kind: 'click', hit: m, highlight: [m], down: () => opts.onNote && opts.onNote(k) });
  const hitList = inter.map(d => d.hit);
  const occluders = [pedestal, clockBox, tank, parapet];

  function targetPoint(id) {
    const d = inter.find(x => x.id === id); if (!d) return null;
    const p = new THREE.Vector3();
    if (d.id.startsWith('curtain')) { const cu = curtains[+d.id.slice(7)]; const a = cu.start + cu.span / 2; return p.set(Math.cos(a) * CURTAIN_R, 1.7, Math.sin(a) * CURTAIN_R); }
    return d.hit.getWorldPosition(p);
  }

  // ── Picking ──────────────────────────────────────────
  const ray = new THREE.Raycaster(); ray.far = C.REACH_M;
  let hovered = null, holding = null;
  let guide = new Set();
  const v2 = new THREE.Vector2();
  function pick(ndcX = 0, ndcY = 0) {
    v2.set(ndcX, ndcY); ray.setFromCamera(v2, camera);
    const hits = ray.intersectObjects([...hitList, ...occluders], false);
    for (const h of hits) {
      const d = h.object.userData.inter;
      if (!d) return null; // occluded
      if (d.enabled && !d.enabled()) continue;
      return d;
    }
    return null;
  }
  function setHover(d) {
    if (hovered === d) return;
    hovered = d;
    opts.onHover && opts.onHover(d);
  }
  function press(d) {
    if (sim.s.stopwatch.held && (!d || !['log', 'stopwatch'].includes(d.id))) { A.stopwatchToggle(); return; }
    if (!d) return;
    if (d.kind === 'look') return;
    d.down && d.down();
    if (d.kind === 'hold') holding = d;
  }
  function release() { if (holding) { holding.up && holding.up(); holding = null; } }

  // ── Input ────────────────────────────────────────────
  const keys = {};
  const locked = () => document.pointerLockElement === canvas;
  addEventListener('keydown', (e) => { keys[e.code] = true; if ((e.code === 'Space' || e.code === 'KeyE') && sim.s.stopwatch.held && opts.active()) { e.preventDefault(); A.stopwatchToggle(); } });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; release(); });
  // Mouse: pointer lock when the browser allows it; otherwise (e.g. inside a sandboxed iframe)
  // fall back to drag-to-look and click-where-you-point.
  let freeMouse = !('requestPointerLock' in canvas), drag = null, mouseNdc = { x: 0, y: 0 };
  document.addEventListener('pointerlockerror', () => { freeMouse = true; });
  const ndcOf = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }; };
  document.addEventListener('mousemove', (e) => {
    if (locked()) { player.yaw -= e.movementX * 0.0022; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - e.movementY * 0.0022)); return; }
    mouseNdc = ndcOf(e);
    if (drag && !drag.held) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true;
      player.yaw += dx * 0.004; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch + dy * 0.004));
    }
  });
  canvas.addEventListener('mousedown', (e) => {
    if (!opts.active() || e.button !== 0) return;
    if (locked()) { press(pick()); return; }
    if (!freeMouse) { opts.requestLock(); return; }
    const n = ndcOf(e), d = pick(n.x, n.y);
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, held: false };
    if (d && d.kind === 'hold') { press(d); drag.held = true; }
  });
  addEventListener('mouseup', (e) => {
    if (drag) {
      if (!drag.held && !drag.moved && opts.active()) { const n = ndcOf(e); press(pick(n.x, n.y)); }
      drag = null;
    }
    release();
  });

  // Touch: drag to look, tap to interact, hold devices to pump/wind/open, tap floor to shuffle there
  let touch = null;
  canvas.addEventListener('touchstart', (e) => {
    if (!opts.active()) return;
    e.preventDefault();
    const t = e.changedTouches[0];
    if (touch) return;
    const ndc = toNdc(t);
    const d = pick(ndc.x, ndc.y);
    touch = { id: t.identifier, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t0: e.timeStamp, d, moved: false, held: false };
    if (d && d.kind === 'hold') { press(d); touch.held = true; }
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (!touch || t.identifier !== touch.id) continue;
      const dx = t.clientX - touch.x, dy = t.clientY - touch.y; touch.x = t.clientX; touch.y = t.clientY;
      if (Math.hypot(t.clientX - touch.sx, t.clientY - touch.sy) > 10) touch.moved = true;
      if (touch.held) continue;
      player.yaw += dx * 0.005; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch + dy * 0.005));
    }
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (!touch || t.identifier !== touch.id) continue;
      if (touch.held) release();
      else if (!touch.moved) { // a still finger is a tap, however long (slow frames must not swallow taps)
        const ndc = toNdc(t);
        const d = pick(ndc.x, ndc.y);
        if (d || sim.s.stopwatch.held) press(d);
        else walkToTap(ndc);
      }
      touch = null;
    }
  });
  function toNdc(t) { const r = canvas.getBoundingClientRect(); return { x: (t.clientX - r.left) / r.width * 2 - 1, y: -((t.clientY - r.top) / r.height) * 2 + 1 }; }
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function walkToTap(ndc) {
    v2.set(ndc.x, ndc.y); ray.setFromCamera(v2, camera); ray.far = 50;
    const p = new THREE.Vector3(); if (ray.ray.intersectPlane(floorPlane, p)) player.walkTo = { x: p.x, z: p.z };
    ray.far = C.REACH_M;
  }

  function collide() {
    let r = Math.hypot(player.x, player.z);
    const rMin = 0.82, rMax = 1.45;
    if (r < rMin) { player.x *= rMin / r; player.z *= rMin / r; }
    if (r > rMax) { player.x *= rMax / r; player.z *= rMax / r; }
    for (const [cx, cz, cr] of [[0.1, 1.5, 0.55], [0, -1.5, 0.55], [-0.62, 0, 0.25]]) {
      const dx = player.x - cx, dz = player.z - cz, d = Math.hypot(dx, dz);
      if (d < cr) { player.x = cx + dx / d * cr; player.z = cz + dz / d * cr; }
    }
  }

  // ── Book & stopwatch drawing ─────────────────────────
  function drawStopwatch(g, sec) {
    const w = 256;
    g.fillStyle = '#f4f0e4'; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#222'; g.fillStyle = '#222'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 300; i++) { // fifths of a second, one turn = 60 s
      const a = i / 300 * Math.PI * 2 - Math.PI / 2, big = i % 25 === 0, mid = i % 5 === 0;
      g.lineWidth = big ? 3 : 1; g.beginPath(); g.moveTo(128 + Math.cos(a) * (big ? 100 : mid ? 108 : 114), 128 + Math.sin(a) * (big ? 100 : mid ? 108 : 114)); g.lineTo(128 + Math.cos(a) * 120, 128 + Math.sin(a) * 120); g.stroke();
    }
    g.font = 'bold 18px Georgia'; for (let s = 5; s <= 60; s += 5) { const a = s / 60 * Math.PI * 2 - Math.PI / 2; g.fillText(s, 128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); }
    const a = sec / 60 * Math.PI * 2 - Math.PI / 2;
    g.strokeStyle = '#7a1010'; g.lineWidth = 4; g.beginPath(); g.moveTo(128 - Math.cos(a) * 20, 128 - Math.sin(a) * 20); g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); g.stroke();
    g.fillStyle = '#7a1010'; g.beginPath(); g.arc(128, 128, 7, 0, Math.PI * 2); g.fill();
  }
  let bookDirty = true, bookReveal = null;
  function drawBook(now) {
    const g = bookTex.userData.g, W = 1024, H = 704;
    g.drawImage(bookPaper, 0, 0);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(W / 2 - 6, 0, 12, H);
    g.strokeStyle = 'rgba(70,90,140,0.35)'; g.lineWidth = 1;
    for (let y = 70; y < H; y += 34) { g.beginPath(); g.moveTo(20, y); g.lineTo(W / 2 - 20, y); g.moveTo(W / 2 + 20, y); g.lineTo(W - 20, y); g.stroke(); }
    g.fillStyle = '#1f2a44'; g.font = '24px "Cedarville Cursive", cursive';
    const lines = [];
    const entries = sim.s.log.map((e, i) => [e, i]).sort((a, b) => a[0].min - b[0].min || a[1] - b[1]).map(x => x[0]);
    const shown = entries.slice(-14);
    for (const e of shown) {
      let txt = `${hhmmLocal(e.min)}  ${e.text}`;
      if (bookReveal && e === bookReveal.entry) txt = txt.slice(0, Math.floor(bookReveal.p * txt.length));
      lines.push(txt);
    }
    let col = 0, y = 64;
    for (const t of lines) {
      const x0 = col ? W / 2 + 28 : 28;
      g.font = '24px "Cedarville Cursive", cursive';
      const words = t.split(' '); let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (g.measureText(test).width > W / 2 - 60 && line) { g.fillText(line, x0, y); y += 34; line = '   ' + w; } else line = test;
        if (y > H - 20) { col++; y = 64; if (col > 1) return; }
      }
      g.fillText(line, col ? W / 2 + 28 : 28, y); y += 34;
      if (y > H - 20) { col++; y = 64; if (col > 1) return; }
    }
  }
  const hhmmLocal = (m) => { const mm = Math.floor(((m % 1440) + 1440) % 1440); return String(Math.floor(mm / 60)).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0'); };
  sim.on((type, d) => {
    if (type === 'write') { bookReveal = { entry: d.entry, p: d.sound === false ? 1 : 0 }; bookDirty = true; }
    if (type === 'curtain') curtains[d.i].anim = true;
    if (type === 'fogBang') { bang = 1; keyPress = 1; }
    if (type === 'keyClick') keyPress = 1;
  });

  // ── Resize ───────────────────────────────────────────
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 82 : 70; camera.updateProjectionMatrix();
    if (typeof post !== 'undefined') post.setSize(w, h, renderer.getPixelRatio());
  }
  addEventListener('resize', resize);
  // Post: Render → Bloom (HDR-bright only) → grain + vignette → Output. Low tier draws straight to screen.
  const post = createPost(renderer, scene, camera);
  const flags = { bloom: true, grain: true, shadows: true, beam: true, fog: true, haze: true, dust: true };
  const tune = { exposure: 1, bloomStrength: LOOK.bloomStrength };
  // Room reflections for the glazing (high tier): a cube snapshot of the room every few seconds.
  const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
  const cubeCam = new THREE.CubeCamera(0.1, 12, cubeRT); cubeCam.position.set(-0.9, 1.7, 0); scene.add(cubeCam);
  let cubeAge = 99;
  function applyTier(name) {
    tier = name; Q = TIERS[name];
    renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pixelRatio));
    post.setHalfBloom(Q.bloom === 'half');
    spots.forEach((sp, i) => {
      const on = i < Q.shadows && (Q.shadows === 4 || (Q.shadows === 2 ? i % 2 === 0 : i === 0));
      sp.visible = on; sp.castShadow = on;
      if (on && sp.shadow.mapSize.x !== Q.shadowSize) { sp.shadow.mapSize.set(Q.shadowSize, Q.shadowSize); if (sp.shadow.map) { sp.shadow.map.dispose(); sp.shadow.map = null; } }
    });
    if (paneGeo.parameters.widthSegments !== Q.lensMesh[0]) { const old = paneGeo; paneGeo = bullseyeGeo(0.62, 0.9, Q.lensMesh); panels.forEach(p => (p.pane.geometry = paneGeo)); old.dispose(); }
    panels.forEach(p => { const want = Q.transmission; if (!!p.mat.transmission !== want) { const m = want ? lensPhysical() : lensSimple(); p.mat.dispose(); p.mat = m; p.pane.material = m; } });
    if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = 0.75;
    const nb = beamMaterial({ start: BEAM_START, len: BEAM_LEN - BEAM_START, noise: Q.beamNoise }); nb.uniforms.uO.value.set(...POS.burner);
    beams.children.forEach(m => (m.material = nb)); beamMat.dispose(); beamMat = nb;
    mist.forEach((m, i) => (m.sp.visible = i < Q.mist)); reef.forEach((r, i) => (r.m.visible = i < Q.reef));
    dust.geometry.setDrawRange(0, Math.floor(LOOK.dustCount * Q.dust));
    glassMat.envMap = Q.roomReflect ? cubeRT.texture : null; glassMat.needsUpdate = true;
    document.body.classList.toggle('lowfx', !Q.post);
    resize();
    if (opts.dev) console.log('[look] quality tier:', name);
  }
  const auto = createAutoTier(tier, (t, fps) => { if (opts.dev) console.log(`[look] ${fps.toFixed(1)} fps → ${t}`); applyTier(t); }, !!forced);
  const look = {
    get tier() { return tier; }, flags, auto,
    setTier(t) { applyTier(t); },
    setFlag(k, v) { flags[k] = v; if (k === 'shadows') { renderer.shadowMap.enabled = v; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => (m.needsUpdate = true)); }); } },
    get(k) { return tune[k]; }, set(k, v) { tune[k] = v; },
    print() {
      const out = { tier, ...flags, exposureScale: +tune.exposure.toFixed(2), bloomStrength: +tune.bloomStrength.toFixed(2) };
      return '// Skerryvore look — paste into LOOK in src/look.js\n' + JSON.stringify(out, null, 2);
    },
  };
  const panel = opts.dev ? createLookPanel(look) : null;
  applyTier(tier);

  // ── Per-frame ────────────────────────────────────────
  const fwd = new THREE.Vector3(), tmp = new THREE.Vector3(), lensC = new THREE.Vector3(...POS.burner);
  let flick = 0, swLast = -1, time = 0;
  const cDusk = { top: new THREE.Color(0x1b2a44), hor: new THREE.Color(0x5f6f86), glow: new THREE.Color(0x7a5a4c) }; // blue hour, faint warm horizon
  const cNight = { top: new THREE.Color(0x02040a), hor: new THREE.Color(0x0c1218), glow: new THREE.Color(0x000000) };
  const fogGrey = new THREE.Color(0x3a4148);

  function update(dt, active) {
    const s = sim.s; time += dt;
    // movement
    if (active) {
      const sp = 1.0;
      let mx = 0, mz = 0;
      if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1;
      if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
      if (mx || mz) player.walkTo = null;
      const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
      let tx = (fx * mz - fz * mx), tz = (fz * mz + fx * mx);
      if (player.walkTo) {
        const dx = player.walkTo.x - player.x, dz = player.walkTo.z - player.z, d = Math.hypot(dx, dz);
        if (d < 0.06) player.walkTo = null; else { tx = dx / d; tz = dz / d; }
      }
      const l = Math.hypot(tx, tz) || 1;
      player.vx += ((tx / l) * sp - player.vx) * Math.min(1, dt * 8); player.vz += ((tz / l) * sp - player.vz) * Math.min(1, dt * 8);
      if (!(mx || mz || player.walkTo)) { player.vx *= Math.max(0, 1 - dt * 10); player.vz *= Math.max(0, 1 - dt * 10); }
      player.x += player.vx * dt; player.z += player.vz * dt;
      const before = [player.x, player.z]; collide();
      if (player.walkTo && Math.hypot(before[0] - player.x, before[1] - player.z) > 0.001 && Math.hypot(player.vx, player.vz) > 0.2) { /* blocked */ if (Math.random() < 0.05) player.walkTo = null; }
    }
    const bob = Math.sin(time * 7) * 0.008 * Math.min(1, Math.hypot(player.vx, player.vz));
    camera.position.set(player.x, EYE + bob, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    if (bang > 0.4) { const k = (bang - 0.4) * 0.012; camera.rotation.x += (Math.random() - 0.5) * k; camera.rotation.y += (Math.random() - 0.5) * k; }
    camera.getWorldDirection(fwd);

    // sky & fog
    const dusk = Math.min(1, Math.max(0, (s.gameMin - C.START_MIN) / (C.DARK_MIN - C.START_MIN)));
    const fogAmt = sim.fog();
    skyMat.uniforms.top.value.copy(cDusk.top).lerp(cNight.top, dusk);
    skyMat.uniforms.hor.value.copy(cDusk.hor).lerp(cNight.hor, dusk);
    skyMat.uniforms.glow.value.copy(cDusk.glow).lerp(cNight.glow, dusk);
    skyMat.uniforms.fogAmt.value = fogAmt;
    const murk = new THREE.Color(0.085, 0.1, 0.12).multiplyScalar(THREE.MathUtils.smoothstep(fogAmt, 0.35, 0.95) * sim.brightness() * (s.curtains.every(Boolean) ? 1 : 0.3));
    skyMat.uniforms.hor.value.add(murk.clone().multiplyScalar(0.9)); skyMat.uniforms.top.value.add(murk.clone().multiplyScalar(0.35));
    const fogCol = skyMat.uniforms.hor.value.clone().lerp(fogGrey, 0.25 * (1 - dusk));
    scene.fog.color.copy(fogCol); scene.fog.density = flags.fog ? 0.004 + 0.03 * fogAmt : 0.002;
    seaMat.uniforms.uFogCol.value.copy(fogCol); seaMat.uniforms.uFogD.value = scene.fog.density; seaMat.uniforms.uTime.value = time;
    seaMat.uniforms.uL.value = s.lensAngle; seaMat.uniforms.uB.value = sim.brightness() * (s.curtains.every(Boolean) ? 1 : 0.1);
    condMat.opacity = 0.05 + 0.3 * THREE.MathUtils.smoothstep(fogAmt, 0.3, 0.9);
    sky.position.copy(camera.position);
    const daylight = 1 - dusk;
    const openFrac = s.curtains.filter(Boolean).length / s.curtains.length;
    hemi.intensity = 0.03 + daylight * (0.12 + 0.55 * openFrac);
    hemi.color.copy(skyMat.uniforms.top.value).lerp(new THREE.Color(0x9fb4d0), 0.5);
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
    const curtainGuided = inter.some(d => d.strips && guide.has(d.id));
    curtainMat.emissiveIntensity = (hovered && hovered.strips ? 0.12 : 0) + daylight * 0.35 + (curtainGuided ? 0.1 + 0.3 * pulse : 0);
    for (const d of inter) {
      const g = guide.has(d.id), hv = d === hovered;
      for (const h of d.highlight) if (h.base) {
        h.m.material.emissive.copy(h.base);
        if (hv) h.m.material.emissive.add(HL);
        if (g) h.m.material.emissive.add(GUIDE.clone().multiplyScalar(0.35 + 0.65 * pulse));
      }
    }
    curtainMat.emissive.copy(fogCol);

    // out at sea
    {
      const night = dusk, L = s.lensAngle, bb = sim.brightness();
      const vL = fadeOut(fogAmt, C.VIS_GOOD_MAX), vS = fadeOut(fogAmt, C.VIS_MODERATE_MAX), vR = fadeOut(fogAmt, C.VIS_POOR_MAX);
      landMat.color.copy(new THREE.Color(0x2a2c2e)).lerp(new THREE.Color(0x07090b), night).lerp(fogCol, 1 - vL);
      landMat.opacity = vL * (1 - 0.6 * night) + 0.02;
      tireeLights.forEach((l, i) => { l.material.opacity = vL * Math.min(1, night * 1.5) * (0.75 + 0.25 * Math.sin(time * (1.3 + i) + i)); });
      const sa = -2.6 + (s.gameMin - C.START_MIN) / (C.END_MIN - C.START_MIN) * 1.3, SD = 420; // steams slowly across from the south-west
      steamer.position.set(Math.cos(sa) * SD, SEA_Y, Math.sin(sa) * SD);
      steamer.rotation.y = -(sa + Math.PI / 2);
      hullMat.color.copy(new THREE.Color(0x202326)).lerp(new THREE.Color(0x06080a), night).lerp(fogCol, 1 - vS); hullMat.opacity = vS * (1 - 0.5 * night);
      const lit = vS * Math.min(1, 0.3 + night);
      shipLights.mast.material.opacity = lit; shipLights.deck.forEach(l => (l.material.opacity = lit * 0.8));
      shipLights.port.material.opacity = lit; shipLights.stbd.material.opacity = 0; // her port side faces us
      for (const r of reef) { const swell = Math.max(0, Math.sin(time * 0.55 + r.ph)); r.m.material.opacity = vR * (0.1 + 0.45 * swell * (0.4 + 0.6 * (1 - night)) + 0.45 * bb * beamNear(r.a, L)); }
      for (const m of mist) {
        m.a += m.spd * dt; const x = Math.cos(m.a) * m.d, z = Math.sin(m.a) * m.d; m.sp.position.set(x, m.y, z);
        const glow = bb * beamNear(m.a, L) * (s.curtains.every(Boolean) ? 1 : 0.2);
        m.sp.material.opacity = flags.fog ? Math.min(0.6, (0.04 + 0.5 * fogAmt) * (0.5 + 0.5 * (1 - night)) + glow * (0.08 + 0.4 * fogAmt)) : 0;
        m.sp.material.color.copy(fogCol).lerp(new THREE.Color(0.75, 0.68, 0.56), Math.min(1, glow * 0.8 + 0.1));
      }
    }

    // curtains
    curtains.forEach((cu, i) => { const target = s.curtains[i] ? 1 : 0; if (cu.open !== target) { cu.open = Math.min(1, cu.open + dt / 0.9); layoutCurtain(cu); } });

    // lens & light
    carriage.rotation.y = -s.lensAngle; beams.rotation.y = -s.lensAngle;
    const b = sim.brightness(), yel = sim.yellowness();
    flick += dt;
    // a small, smooth flame flicker: stronger as the pressure falls and the flame goes yellow
    const flickN = Math.sin(time * 13.1) * 0.5 + Math.sin(time * 7.3 + 1.7) * 0.3 + Math.sin(time * 23.7 + 0.4) * 0.2;
    const flickA = 1 + flickN * (0.012 + 0.12 * Math.max(0, yel - 0.15));
    const warm = new THREE.Color(1, 0.96, 0.86).lerp(new THREE.Color(1, 0.62, 0.25), Math.min(1, yel * 1.4));
    mantleMat.emissive.copy(warm); mantleMat.emissiveIntensity = b * 3 * flickA;
    burnerLight.color.copy(warm); burnerLight.intensity = b * LOOK.keyLight * flickA;
    const nSpots = spots.filter(sp => sp.visible).length || 1;
    spots.forEach(sp => { sp.color.copy(warm); sp.intensity = b * LOOK.spotLight * flickA / nSpots * (C.LENS_PANELS / 4) * (nSpots === 1 ? 2.2 : nSpots === 2 ? 1.5 : 1); sp.castShadow = sp.visible && flags.shadows; });
    beamMat.uniforms.uI.value = flags.beam ? b * flickA * 1.5 * (s.curtains.every(Boolean) ? 1 : 0.15) : 0;
    beamMat.uniforms.uCol.value.copy(warm); beamMat.uniforms.uFog.value = fogAmt; beamMat.uniforms.uTime.value = time;
    shafts.rotation.y = -s.lensAngle; shafts.visible = flags.haze && Q.haze;
    shaftMat.uniforms.uI.value = b * LOOK.hazeIntensity * flickA; shaftMat.uniforms.uCol.value.copy(warm); shaftMat.uniforms.uTime.value = time;
    halo.visible = flags.haze; halo.material.opacity = b * 0.16 * flickA; halo.material.color.copy(warm);
    dust.visible = flags.dust && Q.dust > 0;
    dust.material.uniforms.uTime.value = time; dust.material.uniforms.uB.value = b; dust.material.uniforms.uL.value = s.lensAngle;
    dust.material.uniforms.uPR.value = renderer.getPixelRatio() * (canvas.clientHeight || 720) / 720;
    dust.material.uniforms.uAmb.value = 0.02 * (1 - dusk) * openFrac;
    tmp.copy(camera.position).sub(lensC); tmp.y = 0; tmp.normalize();
    let flash = 0;
    panels.forEach((p, i) => {
      const a = s.lensAngle + p.a; // panel normal direction in world (x,z)
      const nx = Math.cos(a), nz = Math.sin(a);
      const f = Math.pow(Math.max(0, nx * tmp.x + nz * tmp.z), 40);
      flash = Math.max(flash, f);
      p.mat.emissiveIntensity = b * ((p.mat.transmission ? 0.03 : 0.05) + 2.2 * f);
      p.mat.color.setRGB(0.95 - s.soot * 0.55, 0.98 - s.soot * 0.6, 1 - s.soot * 0.65);
    });
    glare.material.opacity = b * (0.1 + 0.6 * flash); glare.material.color.copy(warm);
    const gs = 0.7 + 1.6 * flash; glare.scale.set(gs, gs, 1);
    lensMat.emissiveIntensity = b * 0.025;

    // spirit flame
    spiritFlame.visible = s.spirit === 'burning';
    if (spiritFlame.visible) {
      const sp = sim.spittingRate();
      const k = 0.8 + Math.random() * 0.4 * (0.3 + sp) ;
      spiritFlame.scale.set(1, k * (1 - Math.max(0, s.spiritT - C.SPIRIT_BURN_SEC + 8) / 8 * 0.7), 1);
      spiritFlame.material.color.setRGB(0.15 + sp * 0.75, 0.25 + sp * 0.3, 0.9 - sp * 0.75);
      cupLight.intensity = 0.6 * k;
    } else cupLight.intensity = 0;

    // smoke after flood
    for (const p of smoke) {
      p.life += dt * 0.35;
      if (p.life > 1) p.life -= 1;
      const on = s.flood > 0 ? Math.min(1, s.flood / 15) : 0;
      p.sp.position.set(Math.sin(p.life * 9 + p.sp.id) * 0.15 * p.life, POS.burner[1] - 0.2 + p.life * 1.4, Math.cos(p.life * 7 + p.sp.id) * 0.15 * p.life);
      const sc = 0.25 + p.life * 1.1; p.sp.scale.set(sc, sc, 1);
      p.sp.material.opacity = on * 0.75 * Math.sin(p.life * Math.PI);
    }

    // devices
    needle.rotation.z = -((-135 + Math.min(100, s.pressure) / 100 * 270) * Math.PI / 180);
    valveWheel.rotation.z = -s.valve * Math.PI * 3;
    if (s.pumping) pumpG.rotation.x = 0.35 + Math.sin((s.pumpT / C.PUMP_STROKE_SEC) * Math.PI * 2) * 0.28;
    else pumpG.rotation.x += (0.35 - pumpG.rotation.x) * Math.min(1, dt * 6);
    if (s.winding) arm.rotation.x -= dt * 2 * Math.PI / (C.CRANK_SEC * 2);
    brakeG.rotation.x += ((s.brakeOff ? -0.6 : 0.3) - brakeG.rotation.x) * Math.min(1, dt * 8);
    weightPtr.position.y = 0.62 - 0.2 + s.weight * 0.4;
    baroNeedle.rotation.z = -(baroAng(sim.baroNeedle()) + Math.PI / 2);
    baroSetHand.rotation.z = -(baroAng(s.baroSet) + Math.PI / 2);
    // fog signal: charge on the line, winch turning, key, and the report lighting the fog
    { const F = s.fs, ca = Math.cos(JIB_A), sa = Math.sin(JIB_A), tipY = JIB_Y - 0.08;
      const cy = CHARGE_LOW_Y + (tipY - 0.18 - CHARGE_LOW_Y) * F.hoist;
      chargeMesh.visible = F.charge; chargeMesh.position.set(ca * JIB_TIP_R, cy, sa * JIB_TIP_R);
      const top = tipY, bot = F.charge ? cy + 0.1 : tipY - 0.6;
      jibLine.position.set(ca * JIB_TIP_R, (top + bot) / 2, sa * JIB_TIP_R); jibLine.scale.y = Math.max(0.01, top - bot);
      if (F.hoisting) { winchArm.rotation.x -= dt * 9; winchDrum.rotation.x -= dt * 9; }
      keyPress = Math.max(0, keyPress - dt * 4); keyPlunger.position.z = 0.035 - 0.025 * Math.min(1, keyPress * 2);
      keyLamp.material.emissiveIntensity = F.charge && F.hoist >= 1 ? 1.5 + 0.5 * Math.sin(time * 6) : 0;
      if (bang > 0) bang = Math.max(0, bang - dt * 1.6);
      const bb2 = bang * bang;
      bangLight.intensity = bb2 * 1500; bangFlash.material.opacity = Math.min(1, bb2 * 1.6); const fs = 3 + 26 * bang; bangFlash.scale.set(fs, fs, 1);
      condMat.emissive.setRGB(1, 0.95, 0.85); condMat.emissiveIntensity = bb2 * 1.4; // the misted glazing lights up white
      if (bang > 0) { hemi.intensity += bb2 * 1.6; for (const m of mist) m.sp.material.opacity = Math.min(0.85, m.sp.material.opacity + bb2 * 0.35); }
    }

    // stopwatch
    swHand.visible = s.stopwatch.held; swDesk.visible = !s.stopwatch.held; swFaceDesk.visible = !s.stopwatch.held;
    const w = s.stopwatch, sec = w.running ? (s.t - w.startT) : (w.reading ?? 0);
    const q = Math.floor(sec * 5);
    if (q !== swLast) { swLast = q; drawStopwatch(swTex.userData.g, q / 5); swTex.needsUpdate = true; }

    // book handwriting
    if (bookReveal && bookReveal.p < 1) { bookReveal.p = Math.min(1, bookReveal.p + dt / 1.8); bookDirty = true; }
    if (bookDirty) { drawBook(); bookTex.needsUpdate = true; bookDirty = false; }

    // hover
    if (active) setHover(locked() || mobile ? pick() : freeMouse ? pick(mouseNdc.x, mouseNdc.y) : null); else setHover(null);

    // Eyes adapt: dark-adjusted before the lamp, settling to lit over ~3 s once the mantle burns.
    const target = THREE.MathUtils.lerp(LOOK.exposureDark, LOOK.exposureLit, Math.min(1, b * 1.2)) * tune.exposure;
    renderer.toneMappingExposure += (target - renderer.toneMappingExposure) * (1 - Math.exp(-dt / LOOK.adaptSec));
    // Room reflections in the glass (high tier only), refreshed every few seconds
    if (Q.roomReflect && (cubeAge += dt) > Q.roomReflect) { cubeAge = 0; glass.visible = cond.visible = false; cubeCam.update(renderer, scene); glass.visible = cond.visible = true; }
    auto.tick(); panel && panel.update(dt, tier);
    if (Q.post) {
      post.bloom.enabled = flags.bloom; post.bloom.strength = tune.bloomStrength; post.film.enabled = true;
      post.film.uniforms.uGrain.value = flags.grain ? LOOK.grain : 0; post.film.uniforms.uVig.value = flags.grain ? LOOK.vignette : 0;
      post.film.uniforms.uDesat.value = LOOK.desaturate; post.film.uniforms.uTime.value = time;
      post.composer.render(dt);
    } else renderer.render(scene, camera);
    return { pos: camera.position, fwd, flash };
  }

  return {
    update, renderer, camera, scene, player, pick, press, release, look,
    get freeMouse() { return freeMouse; },
    get hovered() { return hovered; },
    redrawBook: () => { bookDirty = true; },
    interactives: inter,
    // For tests: aim the view at a named interactive.
    setGuide(ids) { guide = new Set(ids || []); },
    // Where a target sits on screen (CSS px), for the tutorial marker / edge arrow.
    screenPos(id) {
      const p = targetPoint(id); if (!p) return null;
      const v = p.clone().applyMatrix4(camera.matrixWorldInverse);
      const behind = v.z > 0;
      p.project(camera);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      let x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h;
      if (behind) { x = w - x; y = h - y; }
      const on = !behind && x > 0 && x < w && y > 0 && y < h;
      return { x, y, on, behind, w, h };
    },
    aimAt(id) {
      const d = inter.find(x => x.id === id); if (!d) return false;
      const p = new THREE.Vector3(); d.hit.getWorldPosition(p);
      if (d.id.startsWith('curtain')) { const cu = curtains[+d.id.slice(7)]; const a = cu.start + cu.span / 2; p.set(Math.cos(a) * CURTAIN_R, 1.6, Math.sin(a) * CURTAIN_R); }
      const dx = p.x - player.x, dy = p.y - EYE, dz = p.z - player.z;
      player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      camera.position.set(player.x, EYE, player.z); camera.rotation.set(player.pitch, player.yaw, 0); camera.updateMatrixWorld();
      return true;
    },
    stand(x, z) { player.x = x; player.z = z; collide(); camera.position.set(player.x, EYE, player.z); camera.updateMatrixWorld(); },
  };
}

export const BARO_MIN = 28.5, BARO_MAX = 30.5;
export function baroAng(v) { return (-225 + (v - BARO_MIN) / (BARO_MAX - BARO_MIN) * 270) * Math.PI / 180; }
// The aneroid's face. Small marks every 0.05 in., numbers every 0.5. Hands optional (for the close-up).
export function drawBaroDial(g, S, needle = null, setHand = null) {
  const c = S / 2, R0 = S * 0.48;
  const k = S / 256;
  const gr = g.createRadialGradient(c, c * 0.8, 0, c, c, R0); gr.addColorStop(0, '#f3ead2'); gr.addColorStop(1, '#d9caa3');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, R0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2b241a'; g.fillStyle = '#2b241a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= 40; i++) {
    const v = BARO_MIN + i * 0.05, a = baroAng(v), big = i % 10 === 0, mid = i % 2 === 0;
    g.lineWidth = (big ? 2.5 : mid ? 1.6 : 1) * k;
    const r1 = R0 * (big ? 0.74 : mid ? 0.8 : 0.85);
    g.beginPath(); g.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); g.lineTo(c + Math.cos(a) * R0 * 0.93, c + Math.sin(a) * R0 * 0.93); g.stroke();
    if (mid && !big) { g.font = `${7.5 * k}px Georgia`; const t = (v % 1).toFixed(1).slice(1); g.fillText(t, c + Math.cos(a) * R0 * 0.68, c + Math.sin(a) * R0 * 0.68); }
  }
  g.font = `bold ${15 * k}px Georgia`;
  for (const v of [28.5, 29, 29.5, 30, 30.5]) { const a = baroAng(v); g.fillText(String(v), c + Math.cos(a) * R0 * 0.56, c + Math.sin(a) * R0 * 0.56); }
  g.font = `italic ${11 * k}px Georgia`; g.fillStyle = '#5a1a12';
  for (const [w, v] of [['STORMY', 28.7], ['RAIN', 29.2], ['CHANGE', 29.6], ['FAIR', 30.0], ['VERY DRY', 30.4]]) { const a = baroAng(v); g.fillText(w, c + Math.cos(a) * R0 * 0.36, c + Math.sin(a) * R0 * 0.36); }
  g.fillStyle = '#2b241a'; g.font = `${8 * k}px Georgia`; g.fillText('INCHES OF MERCURY', c, c + R0 * 0.55);
  const hand = (v, col, w, len) => { const a = baroAng(v); g.strokeStyle = col; g.lineWidth = w * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(c - Math.cos(a) * R0 * 0.15, c - Math.sin(a) * R0 * 0.15); g.lineTo(c + Math.cos(a) * R0 * len, c + Math.sin(a) * R0 * len); g.stroke(); };
  if (setHand != null) hand(setHand, '#b8902f', 4, 0.8);
  if (needle != null) { hand(needle, '#111', 2, 0.92); g.fillStyle = '#111'; g.beginPath(); g.arc(c, c, 5 * k, 0, Math.PI * 2); g.fill(); }
}

function rnd2() { return Math.random(); }
