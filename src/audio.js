// Skerryvore — synthesised sound. Everything is generated with Web Audio; no samples.

const MASTER = 2.6;

export function createAudio() {
  let ctx = null, master, dry, verbSend, comp;
  let noise = {};
  let pos = {};
  let mobile = false;
  const L = {}; // continuous layers
  let tickAcc = 0, tickAlt = false, spitAcc = 0, gullNext = 4, snoreNext = 70, t = 0;
  let valveLoop = null;

  // ── Setup ──────────────────────────────────────────────
  function makeNoise(seconds, kind) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w * 0.5;
      else if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    // crossfade ends so the loop is seamless
    const fade = Math.floor(ctx.sampleRate * 0.05);
    for (let i = 0; i < fade; i++) { const a = i / fade; d[i] = d[i] * a + d[len - fade + i] * (1 - a); }
    return buf;
  }
  function makeIR(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  const loop = (buf, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * buf.duration); return s; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  function panner(p) {
    const pn = ctx.createPanner();
    pn.panningModel = mobile ? 'equalpower' : 'HRTF';
    pn.distanceModel = 'inverse'; pn.refDistance = 0.8; pn.rolloffFactor = 1.1; pn.maxDistance = 30;
    if (pn.positionX) { pn.positionX.value = p[0]; pn.positionY.value = p[1]; pn.positionZ.value = p[2]; }
    else pn.setPosition(p[0], p[1], p[2]);
    pn.connect(dry); pn.connect(verbSend);
    return pn;
  }
  const out = (p) => (p ? panner(p) : (() => { const g = gain(1); g.connect(dry); g.connect(verbSend); return g; })());
  const set = (param, v, tc = 0.08) => param.setTargetAtTime(v, ctx.currentTime, tc);

  function init(positions, isMobile) {
    if (ctx) { ctx.resume(); return; }
    mobile = !!isMobile; pos = positions;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = gain(0); master.connect(comp); comp.connect(ctx.destination);
    master.gain.setTargetAtTime(MASTER, ctx.currentTime, 1.5);
    dry = gain(1); dry.connect(master);
    const verb = ctx.createConvolver(); verb.buffer = makeIR(0.9, 3.2);
    verbSend = gain(0.18); verbSend.connect(verb); verb.connect(master);
    noise.white = makeNoise(3, 'white'); noise.pink = makeNoise(5, 'pink'); noise.brown = makeNoise(6, 'brown');

    // Sea: deep swell (L and R, independent), plus wash on the rock
    L.sea = [-0.6, 0.6].map((pan, i) => {
      const src = loop(noise.brown, 0.9 + i * 0.07);
      const lp = filt('lowpass', 420, 0.5), g = gain(0.0), sp = ctx.createStereoPanner(); sp.pan.value = pan;
      chain(src, lp, g, sp, master);
      return { g, lp, ph: Math.random() * 10 };
    });
    { const src = loop(noise.pink); const bp = filt('bandpass', 1100, 0.6); const g = gain(0); chain(src, bp, g, master); L.wash = { g, bp }; }
    // Wind on the glazing
    { const src = loop(noise.pink, 1.1); const bp = filt('bandpass', 650, 1.4); const g = gain(0); chain(src, bp, g); g.connect(dry); L.wind = { g, bp }; }
    { const src = loop(noise.white); const bp = filt('bandpass', 1300, 28); const g = gain(0); chain(src, bp, g); g.connect(dry); L.whistle = { g, bp }; }
    // Burner roar (positional)
    { const p = panner(pos.burner);
      const a = loop(noise.brown, 1.4), lp = filt('lowpass', 300, 0.8), ga = gain(0);
      const b = loop(noise.pink), bp = filt('bandpass', 900, 1.1), gb = gain(0);
      chain(a, lp, ga, p); chain(b, bp, gb, p); L.roar = { ga, gb, lp }; }
    // Preheat hiss (positional)
    { const p = panner(pos.cup); const src = loop(noise.white), hp = filt('highpass', 2600, 0.7), g = gain(0); chain(src, hp, g, p); L.hiss = { g, p }; }
    // Flood smoke hiss/sputter bed
    { const p = panner(pos.burner); const src = loop(noise.white), bp = filt('bandpass', 1800, 0.8), g = gain(0); chain(src, bp, g, p); L.flood = { g }; }
  }

  // ── One-shots ──────────────────────────────────────────
  function burst({ at, f = 1500, q = 1, type = 'bandpass', dur = 0.05, vol = 0.3, attack = 0.002, when = 0, src = 'white', rate = 1 }) {
    const n = ctx.createBufferSource(); n.buffer = noise[src]; n.playbackRate.value = rate;
    const fl = filt(type, f, q), g = gain(0);
    chain(n, fl, g, out(at));
    const t0 = ctx.currentTime + when;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + dur);
    n.start(t0, Math.random() * 2); n.stop(t0 + attack + dur + 0.05);
    return { fl, t0 };
  }
  function tone({ at, f = 440, f2 = null, type = 'sine', dur = 0.1, vol = 0.2, attack = 0.003, when = 0, filter = null }) {
    const o = ctx.createOscillator(); o.type = type; const g = gain(0);
    const t0 = ctx.currentTime + when;
    o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    if (filter) chain(o, filter, g, out(at)); else chain(o, g, out(at));
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + dur);
    o.start(t0); o.stop(t0 + attack + dur + 0.05);
    return o;
  }

  const S = {
    curtain(p) { // fabric swish: rising then falling band of noise
      const { fl, t0 } = burst({ at: p, f: 700, q: 0.8, dur: 0.75, attack: 0.12, vol: 0.7, src: 'pink' });
      fl.frequency.setValueAtTime(500, t0); fl.frequency.linearRampToValueAtTime(2200, t0 + 0.35); fl.frequency.linearRampToValueAtTime(900, t0 + 0.8);
      burst({ at: p, f: 300, type: 'lowpass', dur: 0.15, vol: 0.12, when: 0.62 }); // rings on the rail
      tone({ at: p, f: 2400, f2: 2100, type: 'triangle', dur: 0.12, vol: 0.02, when: 0.05 });
    },
    pour() { // spirit glugging into the cup
      for (let i = 0; i < 7; i++) {
        const w = i * 0.11 + Math.random() * 0.04;
        tone({ at: pos.cup, f: 500 + Math.random() * 300, f2: 900 + Math.random() * 400, dur: 0.06, vol: 0.06, when: w });
        burst({ at: pos.cup, f: 1200, q: 2, dur: 0.05, vol: 0.05, when: w });
      }
    },
    match(p = pos.cup) {
      const { fl, t0 } = burst({ at: p, f: 3000, q: 1.2, dur: 0.18, attack: 0.01, vol: 0.25 });
      fl.frequency.setValueAtTime(4500, t0); fl.frequency.linearRampToValueAtTime(1800, t0 + 0.18);
      burst({ at: p, f: 600, type: 'lowpass', dur: 0.4, attack: 0.03, vol: 0.12, when: 0.16, src: 'pink' });
    },
    cupLit() { burst({ at: pos.cup, f: 250, type: 'lowpass', dur: 0.6, attack: 0.05, vol: 0.35, src: 'brown', when: 0.2 }); },
    spit() { burst({ at: pos.cup, f: 1500 + Math.random() * 2500, q: 2, dur: 0.012 + Math.random() * 0.02, vol: 0.1 + Math.random() * 0.12 }); },
    pop() {
      tone({ at: pos.burner, f: 120, f2: 45, dur: 0.25, vol: 0.5 });
      burst({ at: pos.burner, f: 700, type: 'lowpass', dur: 0.3, vol: 0.45, src: 'brown' });
      burst({ at: pos.burner, f: 2000, q: 0.6, dur: 0.12, vol: 0.12, when: 0.02 });
    },
    splutter() { for (let i = 0; i < 5; i++) burst({ at: pos.burner, f: 400 + Math.random() * 600, type: 'lowpass', dur: 0.05, vol: 0.25, when: i * 0.09 + Math.random() * 0.05, src: 'brown' }); },
    flood() {
      for (let i = 0; i < 26; i++) burst({ at: pos.burner, f: 300 + Math.random() * 2000, q: 1.5, dur: 0.02 + Math.random() * 0.05, vol: 0.2 + Math.random() * 0.25, when: i * 0.06 + Math.random() * 0.1 });
      tone({ at: pos.burner, f: 90, f2: 40, dur: 0.4, vol: 0.4 });
    },
    pump(up) {
      if (up) { // squeak of the leather and the lever
        const f = 950 + Math.random() * 150;
        tone({ at: pos.pump, f, f2: f * 1.35, type: 'sawtooth', dur: 0.13, vol: 0.05, filter: filt('bandpass', 1400, 4) });
      } else { // thunk
        tone({ at: pos.pump, f: 110, f2: 55, dur: 0.12, vol: 0.4 });
        burst({ at: pos.pump, f: 900, q: 1, dur: 0.03, vol: 0.18 });
        burst({ at: pos.pump, f: 400, type: 'lowpass', dur: 0.12, vol: 0.12, src: 'brown', when: 0.01 });
      }
    },
    gaugeTick() { burst({ at: pos.gauge, f: 5000, q: 3, dur: 0.008, vol: 0.06 }); },
    safety() {
      const { fl, t0 } = burst({ at: pos.pump, f: 3500, q: 0.9, dur: 1.2, attack: 0.02, vol: 0.4 });
      fl.frequency.setValueAtTime(4500, t0); fl.frequency.linearRampToValueAtTime(2500, t0 + 1.2);
    },
    valveStart() {
      if (valveLoop) return;
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 260;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 13; const lg = gain(40); lfo.connect(lg); lg.connect(o.frequency);
      const bp = filt('bandpass', 1500, 6), g = gain(0); chain(o, bp, g, out(pos.valve));
      g.gain.setTargetAtTime(0.03, ctx.currentTime, 0.05);
      const src = loop(noise.white), hp = filt('highpass', 3500), gh = gain(0); chain(src, hp, gh, out(pos.valve)); gh.gain.setTargetAtTime(0.02, ctx.currentTime, 0.3);
      o.start(); lfo.start();
      valveLoop = { o, lfo, g, gh, src };
    },
    valveStop() {
      if (!valveLoop) return; const v = valveLoop; valveLoop = null;
      v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); v.gh.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      setTimeout(() => { try { v.o.stop(); v.lfo.stop(); v.src.stop(); } catch (e) {} }, 600);
    },
    brake() {
      tone({ at: pos.clock, f: 160, f2: 70, dur: 0.18, vol: 0.4 });
      burst({ at: pos.clock, f: 2500, q: 2, dur: 0.04, vol: 0.25 });
      burst({ at: pos.clock, f: 1800, q: 3, dur: 0.03, vol: 0.15, when: 0.09 });
    },
    crank() { // ratchet: a quick run of pawl clicks with a little metallic ring
      for (let i = 0; i < 3; i++) {
        burst({ at: pos.crank, f: 3200 + Math.random() * 600, q: 6, dur: 0.012, vol: 0.22, when: i * 0.055 });
        tone({ at: pos.crank, f: 4100, type: 'triangle', dur: 0.03, vol: 0.012, when: i * 0.055 });
      }
    },
    windFull() { tone({ at: pos.crank, f: 140, f2: 90, dur: 0.15, vol: 0.3 }); burst({ at: pos.crank, f: 2000, q: 3, dur: 0.05, vol: 0.2 }); },
    tick(hi) { // clock escapement
      const f = hi ? 2900 : 2300;
      burst({ at: pos.clock, f, q: 9, dur: 0.02, vol: 0.18 });
      burst({ at: pos.clock, f: 900, q: 2, dur: 0.012, vol: 0.06 });
    },
    pen(dur = 1.6) { // scratching nib: irregular bursts of high noise
      let w = 0;
      while (w < dur) {
        const d = 0.04 + Math.random() * 0.12;
        const { fl, t0 } = burst({ at: pos.desk, f: 3500 + Math.random() * 2500, q: 2.5, dur: d, attack: 0.01, vol: 0.05 + Math.random() * 0.05, when: w });
        fl.frequency.linearRampToValueAtTime(3000 + Math.random() * 3000, t0 + d);
        w += d + Math.random() * 0.06 + (Math.random() < 0.12 ? 0.25 : 0);
      }
    },
    stopwatch() { burst({ at: pos.desk, f: 4200, q: 8, dur: 0.015, vol: 0.2 }); burst({ at: pos.desk, f: 6000, q: 8, dur: 0.01, vol: 0.12, when: 0.03 }); },
    pickup() { burst({ at: pos.desk, f: 1200, q: 2, dur: 0.05, vol: 0.08 }); },
    baro() { burst({ at: pos.baro, f: 3800, q: 5, dur: 0.02, vol: 0.12 }); burst({ at: pos.baro, f: 3800, q: 5, dur: 0.02, vol: 0.09, when: 0.14 }); },
    paper() { const { fl, t0 } = burst({ at: null, f: 2500, q: 0.6, dur: 0.25, attack: 0.04, vol: 0.06, src: 'pink' }); fl.frequency.linearRampToValueAtTime(4000, t0 + 0.25); },
    knock() { for (let i = 0; i < 3; i++) { tone({ at: pos.hatch, f: 95, f2: 60, dur: 0.12, vol: 0.9, when: i * 0.22 }); burst({ at: pos.hatch, f: 500, type: 'lowpass', dur: 0.08, vol: 0.25, src: 'brown', when: i * 0.22 }); } },
    voice(text) { // muffled sleepy speech through the stair hatch: formant babble, low-passed
      const syll = Math.max(2, Math.round(text.replace(/[^a-z]/gi, '').length / 3.2));
      const t0 = ctx.currentTime + 0.9;
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      const n = loop(noise.pink); const ng = gain(0.15);
      const f1 = filt('bandpass', 500, 5), f2 = filt('bandpass', 1300, 6), mix = gain(0), lp = filt('lowpass', 520, 0.9);
      const p = out(pos.hatch);
      o.connect(f1); o.connect(f2); n.connect(ng); ng.connect(f1); f1.connect(mix); f2.connect(mix); chain(mix, lp, p);
      let w = t0; const base = 105;
      o.frequency.setValueAtTime(base, t0);
      for (let i = 0; i < syll; i++) {
        const d = 0.13 + Math.random() * 0.12;
        o.frequency.linearRampToValueAtTime(base * (0.9 + Math.random() * 0.25) * (i === syll - 1 ? 0.85 : 1), w + d * 0.5);
        f1.frequency.setTargetAtTime(300 + Math.random() * 500, w, 0.03);
        f2.frequency.setTargetAtTime(900 + Math.random() * 1200, w, 0.03);
        mix.gain.setTargetAtTime(2.2, w, 0.025); mix.gain.setTargetAtTime(0.08, w + d * 0.75, 0.03);
        w += d + (Math.random() < 0.2 ? 0.12 : 0.02);
      }
      mix.gain.setTargetAtTime(0, w, 0.05);
      o.start(t0); o.stop(w + 0.4); n.stop(w + 0.4);
    },
    snore() {
      for (let i = 0; i < 3; i++) {
        const w = i * 3.6;
        const { fl, t0 } = burst({ at: pos.hatch, f: 160, q: 3, dur: 1.2, attack: 0.5, vol: 0.12, src: 'brown', when: w });
        fl.frequency.setValueAtTime(110, t0); fl.frequency.linearRampToValueAtTime(220, t0 + 1.4);
        tone({ at: pos.hatch, f: 62, type: 'sawtooth', dur: 1.0, attack: 0.4, vol: 0.025, when: w, filter: filt('lowpass', 250) });
      }
    },
    // Fog signal
    winch() { // a heavier ratchet than the clockwork's, and the line creaking
      burst({ at: pos.winch, f: 1900 + Math.random() * 400, q: 5, dur: 0.02, vol: 0.22 });
      tone({ at: pos.winch, f: 230 + Math.random() * 40, f2: 300, type: 'sawtooth', dur: 0.09, vol: 0.02, filter: filt('bandpass', 700, 3) });
    },
    hoistTop() { tone({ at: pos.winch, f: 130, f2: 80, dur: 0.15, vol: 0.35 }); burst({ at: pos.winch, f: 1500, q: 3, dur: 0.05, vol: 0.2 }); },
    chargeHooked() { burst({ at: pos.fogBox, f: 300, type: 'lowpass', dur: 0.15, vol: 0.4, src: 'brown' }); burst({ at: pos.fogBox, f: 2600, q: 4, dur: 0.03, vol: 0.12, when: 0.18 }); },
    keyClick() { burst({ at: pos.fireKey, f: 3000, q: 6, dur: 0.02, vol: 0.25 }); burst({ at: pos.fireKey, f: 1200, q: 3, dur: 0.03, vol: 0.12, when: 0.05 }); },
    fogBang() { // the report: a crack, a deep thump, the glazing rattling, then the sound rolling away over the sea
      S.keyClick();
      const at = pos.jib;
      burst({ at, f: 2500, q: 0.5, dur: 0.09, attack: 0.001, vol: 1.0, when: 0.12 });
      tone({ at, f: 70, f2: 24, dur: 1.4, attack: 0.004, vol: 1.0, when: 0.12 });
      burst({ at, f: 500, type: 'lowpass', dur: 1.6, attack: 0.005, vol: 1.0, src: 'brown', when: 0.12 });
      burst({ at: null, f: 320, type: 'lowpass', dur: 1.2, attack: 0.005, vol: 0.55, src: 'brown', when: 0.13 }); // felt through the tower
      for (let i = 0; i < 14; i++) burst({ at: null, f: 2500 + Math.random() * 3000, q: 7, dur: 0.02 + Math.random() * 0.03, vol: 0.05 + Math.random() * 0.07, when: 0.15 + i * 0.03 + Math.random() * 0.02 });
      const { fl, t0 } = burst({ at: null, f: 220, type: 'lowpass', dur: 4.5, attack: 0.35, vol: 0.4, src: 'brown', when: 0.4 });
      fl.frequency.setValueAtTime(260, t0); fl.frequency.linearRampToValueAtTime(90, t0 + 4.5);
      burst({ at: null, f: 160, type: 'lowpass', dur: 2.5, attack: 0.2, vol: 0.18, src: 'brown', when: 2.2 }); // echo off the fog bank
    },
    gull() {
      const at = [Math.random() * 40 - 20, 4 + Math.random() * 10, Math.random() * 40 - 20];
      const calls = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < calls; i++) {
        const w = i * (0.28 + Math.random() * 0.1);
        const f = 1300 + Math.random() * 300;
        tone({ at, f, f2: f * 0.62, type: 'sawtooth', dur: 0.24, attack: 0.03, vol: 0.05, when: w, filter: filt('bandpass', 1800, 2) });
        tone({ at, f: f * 2, f2: f * 1.3, type: 'triangle', dur: 0.2, attack: 0.03, vol: 0.012, when: w });
      }
    },
  };

  // ── Per-frame update ───────────────────────────────────
  function update(dt, sim, cam) {
    if (!ctx) return;
    t += dt;
    const s = sim.s, now = ctx.currentTime;
    // listener
    const lis = ctx.listener;
    if (lis.positionX) {
      lis.positionX.setTargetAtTime(cam.pos.x, now, 0.02); lis.positionY.setTargetAtTime(cam.pos.y, now, 0.02); lis.positionZ.setTargetAtTime(cam.pos.z, now, 0.02);
      lis.forwardX.setTargetAtTime(cam.fwd.x, now, 0.02); lis.forwardY.setTargetAtTime(cam.fwd.y, now, 0.02); lis.forwardZ.setTargetAtTime(cam.fwd.z, now, 0.02);
      lis.upX.value = 0; lis.upY.value = 1; lis.upZ.value = 0;
    } else { lis.setPosition(cam.pos.x, cam.pos.y, cam.pos.z); lis.setOrientation(cam.fwd.x, cam.fwd.y, cam.fwd.z, 0, 1, 0); }

    // Sea swell: open curtains let more of it in
    const open = s.curtains.filter(Boolean).length / s.curtains.length;
    const glass = 0.55 + 0.45 * open;
    L.sea.forEach((l, i) => {
      const sw = 0.5 + 0.28 * Math.sin(t * 0.55 + l.ph) + 0.16 * Math.sin(t * 0.23 + l.ph * 2) + 0.08 * Math.sin(t * 1.3 + i);
      set(l.g.gain, 0.32 * sw * glass, 0.3); set(l.lp.frequency, 260 + 320 * sw * sw, 0.3);
    });
    const crest = Math.max(0, Math.sin(t * 0.55 + L.sea[0].ph) - 0.55) * 2.2;
    set(L.wash.g.gain, (0.02 + 0.1 * crest) * glass, 0.25);
    // Wind eases as the fog settles
    const calm = 1 - 0.55 * Math.min(1, (s.gameMin - 1200) / 240);
    const gust = 0.5 + 0.5 * Math.sin(t * 0.17) * Math.sin(t * 0.071 + 1);
    set(L.wind.g.gain, (0.05 + 0.07 * gust) * calm, 0.5); set(L.wind.bp.frequency, 500 + 400 * gust, 0.5);
    set(L.whistle.g.gain, Math.max(0, gust - 0.75) * 0.12 * calm, 0.4); set(L.whistle.bp.frequency, 1150 + 350 * gust, 0.6);

    // Burner roar rises with pressure
    const b = sim.brightness();
    const pn = Math.min(1.1, s.pressure / 70);
    set(L.roar.ga.gain, b * (0.2 + 0.35 * pn), 0.15); set(L.roar.gb.gain, b * (0.015 + 0.05 * pn), 0.15);
    set(L.roar.lp.frequency, 180 + 260 * pn, 0.2);
    // Preheat hiss + spitting
    set(L.hiss.g.gain, s.spirit === 'burning' ? 0.035 + 0.03 * Math.min(1, s.vapHeat) : 0, 0.2);
    const rate = sim.spittingRate() * 7;
    spitAcc += dt * rate;
    while (spitAcc > 1) { spitAcc -= 1 + Math.random() * 0.6; S.spit(); }
    set(L.flood.g.gain, s.flood > 0 ? 0.05 * (s.flood / 60) + 0.01 : 0, 0.3);
    if (s.flood > 40 && Math.random() < dt * 4) S.spit();

    // Clockwork ticking, slowing audibly near the bottom
    if (s.lensSpeed > 0.03) {
      tickAcc += dt * Math.pow(s.lensSpeed, 2.2) * 2;
      if (tickAcc >= 1) { tickAcc -= 1; tickAlt = !tickAlt; S.tick(tickAlt); }
    }

    // Gulls at dusk only; distant snoring later
    if (s.gameMin < 1235) { gullNext -= dt; if (gullNext < 0) { gullNext = 9 + Math.random() * 16; S.gull(); } }
    snoreNext -= dt; if (snoreNext < 0) { snoreNext = 55 + Math.random() * 60; if (s.gameMin > 1230) S.snore(); }
  }

  function setMuted(m) { if (master) master.gain.setTargetAtTime(m ? 0 : MASTER, ctx.currentTime, 0.2); }

  function analyser() { const a = ctx.createAnalyser(); a.fftSize = 2048; comp.connect(a); return a; }

  return { init, update, S, setMuted, analyser, get ready() { return !!ctx; }, get ctx() { return ctx; } };
}
