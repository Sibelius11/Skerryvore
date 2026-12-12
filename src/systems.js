// Skerryvore — Night 1. Lamp simulation, state, log, hints, metrics.
// Everything tunable lives in C. Times are REAL seconds unless the name says GAME_MIN.

export const C = {
  // ── Time ──────────────────────────────────────────────
  REAL_SEC_PER_GAME_HOUR: 180,   // one in-game hour ≈ 3 real minutes
  START_MIN: 20 * 60,            // 20:00, sunset — watch begins
  END_MIN: 24 * 60,              // 00:00, relief
  DARK_MIN: 20 * 60 + 50,        // sky fully dark by here
  GULLS_UNTIL_MIN: 20 * 60 + 35, // gulls at dusk only

  // ── Curtains ──────────────────────────────────────────
  CURTAIN_COUNT: 4,

  // ── Preheating (methylated spirit) ────────────────────
  SPIRIT_BURN_SEC: 55,           // a cupful burns this long
  PREHEAT_READY_SEC: 45,         // burning time until vaporiser is hot enough
  PREHEAT_COOL_SEC: 90,          // a hot vaporiser cools to cold this fast once the spirit is out
  FLOOD_CLEAR_SEC: 60,           // smoke & soot clearing after lighting cold

  // ── Pressure (lb/in²) ─────────────────────────────────
  PRESSURE_BAND_LOW: 55,         // bottom of the working band on the gauge
  PRESSURE_RED: 70,              // the red mark
  PRESSURE_SAFETY: 74,           // safety valve lifts here, drops back to PRESSURE_SAFETY_RESET
  PRESSURE_SAFETY_RESET: 68,
  PRESSURE_PER_STROKE: 1.9,
  PUMP_STROKE_SEC: 0.36,         // stroke interval while holding the pump
  PRESSURE_DROP_PER_GAME_MIN: 0.45, // consumption while burning
  PRESSURE_MIN_TO_DRAW: 30,      // below this the burner won't light
  PRESSURE_DIM_ZERO: 14,         // flame at its feeblest here
  PRESSURE_LOG_MIN_GAME_MIN: 3,  // dips shorter than this aren't written up

  // ── Valve & mantle ────────────────────────────────────
  VALVE_OPEN_SEC: 1.8,           // hold time to open fully ("slowly")
  VALVE_FLOOD_AT: 0.35,          // opening fraction at which a cold vaporiser floods
  MANTLE_WARMUP_SEC: 4.5,

  // ── Clockwork & lens ──────────────────────────────────
  WIND_RUN_GAME_MIN: 36,         // full wind lasts this long
  WIND_PER_CRANK: 0.055,
  CRANK_SEC: 0.2,                // crank interval while holding the handle
  WEIGHT_SLOW_BELOW: 0.16,       // machine starts dragging below this
  SLOWEST_FACTOR: 0.8,           // speed just before it stops (flash every 12.5 s)
  LENS_PANELS: 4,
  FLASH_PERIOD_SEC: 10,          // nominal character: one flash every 10 s
  LENS_INERTIA_SEC: 2.5,         // spin-up / run-down time constant
  SLOW_LOG_MIN_GAME_MIN: 3,

  // ── Hints ─────────────────────────────────────────────
  HINT_STUCK_SEC: 60,
  HINT_REPEAT_SEC: 90,

  // ── Log ───────────────────────────────────────────────
  ENTRY_LATE_GAME_MIN: 10,       // written after this = noted as late

  // ── Weather ───────────────────────────────────────────
  // Fog thickness 0..1 through the night: [game minute, value]. It rolls in, thins, rolls in again.
  FOG_KEYS: [[1200, 0.14], [1235, 0.2], [1265, 0.3], [1290, 0.46], [1315, 0.38], [1340, 0.5], [1365, 0.63], [1390, 0.56], [1415, 0.72], [1440, 0.86]],
  FOG_WOBBLE: 0.035,             // slow drift on top of the keys
  // Visibility bands (fog value). Landmarks fade out around these: Tiree's lights, the steamer, the reef surf.
  VIS_GOOD_MAX: 0.35, VIS_MODERATE_MAX: 0.55, VIS_POOR_MAX: 0.75,
  // Barometer (inches of mercury)
  BARO_START: 29.94,
  BARO_FALL_PER_HOUR: 0.04,
  BARO_STICK: 0.045,             // how far the needle can stick until you tap the glass
  BARO_TREND_EPS: 0.015,         // change smaller than this since last reading = steady

  // ── Fog signal (explosive) ────────────────────────────
  // Needed once the steamer is lost in the fog (visibility poor); stops when she can be seen again.
  FOG_SIGNAL_INTERVAL_GAME_MIN: 10, // one report every ten minutes: the fog signal's own character
  FOG_SIGNAL_GRACE_GAME_MIN: 2,     // later than interval + this = overdue, written up
  FOG_START_GRACE_GAME_MIN: 4,      // time allowed to get the first charge off after the steamer goes
  FOG_CLEAR_MARGIN: 0.03,           // fog must fall this far below the line before it counts as cleared
  FOG_PREP_FROM: 0.35,              // charges can be readied from here (Tiree gone, fog coming)
  HOIST_SEC: 2.6,                   // hold time to wind a charge right up the jib

  // ── Interaction ───────────────────────────────────────
  REACH_M: 3.0,
};

export const STEPS = ['curtains', 'preheat', 'pressure', 'light', 'turning', 'logged'];

export const WIND_OPTIONS = ['Calm', 'Light air', 'Light breeze', 'Moderate breeze'];
export const VIS_OPTIONS = ['Good', 'Moderate', 'Poor', 'Thick fog'];

const HINTS = {
  curtains: 'Curtains, lad. Draw them back.',
  pour: 'Spirit in the cup.',
  lightCup: 'Put a match tae the spirit.',
  pump: 'Pressure, lad.',
  valve: 'Open her slow. Slow, mind.',
  match: 'Match tae the mantle!',
  brake: 'Let the brake off.',
  wind: "Ye've no' wound her.",
  log: 'Write it in the book. Time an’ all.',
  pressure: 'Pressure, lad.',
  entry: "It's past the hour. The book.",
  repreheat: 'Spirit again. And wait this time.',
  fog: "Ye've lost the steamer. The fog signal, lad!",
};

export const hhmm = (min) => {
  const m = Math.floor(((min % 1440) + 1440) % 1440);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const numWord = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n);
const mins = (n) => `${numWord(n)} minute${n === 1 ? '' : 's'}`;

export function createSim({ dev = false } = {}) {
  const listeners = [];
  const emit = (type, data = {}) => {
    for (const f of listeners) f(type, data);
    if (dev && !['pumpStroke', 'crank', 'tick'].includes(type)) console.log(`[sim ${hhmm(s.gameMin)} t=${s.t.toFixed(1)}]`, type, data);
  };

  const s = {
    t: 0, gameMin: C.START_MIN, phase: 'lighting', ended: false,
    curtains: new Array(C.CURTAIN_COUNT).fill(false),
    spirit: 'empty', spiritT: 0, vapHeat: 0,
    flood: 0, soot: 0, floods: 0,
    pressure: 0, pumping: false, pumpT: 0, safetyLifted: 0,
    valve: 0, valveHeld: false,
    lit: false, mantle: 0, litT: null,
    brakeOff: false, weight: 0, winding: false, windT: 0,
    lensSpeed: 0, lensAngle: 0, everTurned: false,
    log: [], steps: Object.fromEntries(STEPS.map(k => [k, null])),
    hourly: null, nextHour: C.START_MIN + 60,
    stopwatch: { held: false, running: false, startT: 0, reading: null },
    baro: C.BARO_START, baroSet: C.BARO_START + C.BARO_FALL_PER_HOUR, baroStick: 0, baroTapped: true,
    incident: { stopFrom: null, slowFrom: null, lowFrom: null, lowMin: Infinity },
    hint: { key: null, since: 0, lastFired: -1e9, firedKey: null },
    fogNeed: false,
    fs: { charge: false, hoist: 0, hoisting: false, lastShot: null, shots: 0, sounding: false, needFrom: null, gapFrom: null },
    metrics: {
      startedAt: new Date().toISOString(), lightingUpSec: null, hints: 0, hintKeys: [],
      pressureLowGameMin: 0, lensStoppedGameMin: 0, lensSlowGameMin: 0, floods: 0,
      entriesWritten: 0, entriesMissed: 0, entriesLate: 0, stayedToEnd: false, leftAtGameMin: null,
      fogShots: 0, fogStartLateGameMin: null, fogOverdueGameMin: 0, fogShotsClear: 0, fogShotsEarly: 0,
      events: [],
    },
  };

  const record = (type, extra = {}) => {
    const e = { type, t: +s.t.toFixed(1), game: hhmm(s.gameMin), ...extra };
    s.metrics.events.push(e);
    saveMetrics();
  };

  // ── Derived helpers ───────────────────────────────────
  const curtainsOpen = () => s.curtains.every(Boolean);
  const fog = () => {
    const K = C.FOG_KEYS, g = s.gameMin;
    let v = K[K.length - 1][1];
    if (g <= K[0][0]) v = K[0][1];
    else for (let i = 0; i < K.length - 1; i++) if (g < K[i + 1][0]) { const t = (g - K[i][0]) / (K[i + 1][0] - K[i][0]); v = K[i][1] + (K[i + 1][1] - K[i][1]) * (t * t * (3 - 2 * t)); break; }
    return clamp(v + C.FOG_WOBBLE * (Math.sin(g * 0.21) * 0.6 + Math.sin(g * 0.083 + 1.3) * 0.4), 0, 1);
  };
  const pressureFactor = () => clamp((s.pressure - C.PRESSURE_DIM_ZERO) / (C.PRESSURE_BAND_LOW - C.PRESSURE_DIM_ZERO), 0.05, 1);
  const brightness = () => (s.lit ? s.mantle * Math.pow(pressureFactor(), 0.9) : 0);
  const speedTarget = () => {
    if (!s.brakeOff || s.weight <= 0) return 0;
    if (s.weight >= C.WEIGHT_SLOW_BELOW) return 1;
    return C.SLOWEST_FACTOR + (1 - C.SLOWEST_FACTOR) * (s.weight / C.WEIGHT_SLOW_BELOW);
  };
  const flashPeriod = () => (s.lensSpeed > 0.02 ? C.FLASH_PERIOD_SEC / s.lensSpeed : Infinity);
  const trueWind = () => (s.gameMin < 21.5 * 60 ? 'Light breeze' : 'Light air');
  const trueVis = () => { const f = fog(); return f < C.VIS_GOOD_MAX ? 'Good' : f < C.VIS_MODERATE_MAX ? 'Moderate' : f < C.VIS_POOR_MAX ? 'Poor' : 'Thick fog'; };
  const trueTrend = () => { const d = s.baro - s.baroSet; return d < -C.BARO_TREND_EPS ? 'Falling' : d > C.BARO_TREND_EPS ? 'Rising' : 'Steady'; };
  const baroNeedle = () => s.baro + (s.baroTapped ? 0 : s.baroStick);
  const fogDueAt = () => (s.fs.sounding ? s.fs.lastShot + C.FOG_SIGNAL_INTERVAL_GAME_MIN : s.fs.needFrom);
  const baroOptions = () => { const r = Math.round(s.baro / 0.05) * 0.05; return [r - 0.05, r, r + 0.05].map(v => v.toFixed(2)); };

  // ── Log ───────────────────────────────────────────────
  const write = (text, opts = {}) => {
    const entry = { min: opts.min ?? s.gameMin, text, at: s.t, by: opts.by || 'auto' };
    s.log.push(entry);
    emit('write', { entry, sound: opts.sound !== false });
    record('log', { text });
  };

  const msg = (text) => emit('msg', { text });

  // ── Actions ───────────────────────────────────────────
  const act = {
    curtain(i) {
      if (s.curtains[i]) return;
      s.curtains[i] = true;
      emit('curtain', { i });
      if (curtainsOpen() && !s.steps.curtains) { s.steps.curtains = s.t; record('step', { step: 'curtains' }); }
    },
    pour() {
      if (s.ended) return;
      if (!curtainsOpen()) return msg('Curtains first. The lens is still dressed for day.');
      if (s.flood > 0) return msg('Still smoking. Let her clear.');
      if (s.lit) return msg('She’s burning. No need.');
      if (s.spirit === 'burning') return msg('The cup’s alight already.');
      if (s.spirit === 'filled') return msg('Cup’s full.');
      s.spirit = 'filled';
      emit('pour');
    },
    lightCup() {
      if (s.ended) return;
      if (s.lit) return;
      if (s.flood > 0) return msg('Still smoking. Let her clear.');
      if (s.spirit === 'burning') return;
      if (s.spirit !== 'filled') return msg('The cup’s dry.');
      s.spirit = 'burning'; s.spiritT = 0;
      emit('match'); emit('cupLit');
      record('preheatStart');
    },
    pumpDown() { if (!s.ended) { s.pumping = true; s.pumpT = 0; stroke(); } },
    pumpUp() { s.pumping = false; },
    valveDown() {
      if (s.ended) return;
      if (s.lit) return msg('Valve’s open. Leave it be.');
      if (s.flood > 0) return msg('Still smoking. Let her clear.');
      s.valveHeld = true; emit('valveStart');
    },
    valveUp() { if (s.valveHeld) { s.valveHeld = false; emit('valveStop'); } },
    lightMantle() {
      if (s.ended || s.lit) return;
      if (s.flood > 0) return msg('Still smoking. Let her clear.');
      if (s.valve < 0.95) {
        if (s.spirit === 'burning' && s.vapHeat < 1) return msg('She’s still spitting. Wait.');
        return msg(s.valve > 0 ? 'Open the valve full.' : 'Valve’s shut.');
      }
      emit('match');
      if (s.vapHeat < 1) return doFlood();
      if (s.pressure < C.PRESSURE_MIN_TO_DRAW) { emit('splutter'); return msg('She’ll no’ draw. No pressure.'); }
      s.lit = true; s.litT = s.t; s.mantle = 0;
      emit('mantlePop');
      record('lit');
      if (!s.steps.light) s.steps.light = s.t;
    },
    brake() {
      if (s.ended) return;
      if (s.brakeOff) return msg('Brake’s off.');
      if (!s.lit) return msg('Light first. Then set her turning.');
      s.brakeOff = true; emit('brake');
      if (s.weight <= 0) msg('Weight’s at the bottom.');
    },
    windDown() { if (!s.ended) { s.winding = true; s.windT = 0; crank(); } },
    windUp() { s.winding = false; },
    // The glass: opening it un-settles the needle a little until you tap it.
    readBarometer() {
      s.baroTapped = false;
      s.baroStick = (Math.random() < 0.5 ? -1 : 1) * C.BARO_STICK * (0.6 + Math.random() * 0.4);
      emit('baro'); emit('baroOpen');
    },
    tapGlass() { s.baroTapped = true; emit('baroTap'); },
    recordBaro(reading, trend) {
      record('barometer', { reading, trend, trueReading: +s.baro.toFixed(3), trueTrend: trueTrend(), tapped: s.baroTapped });
      s.baroSet = s.baro; // the brass set-hand goes onto the needle
      if (s.hourly) { s.hourly.baro = reading; s.hourly.trend = trend; emit('entryChanged'); }
      emit('baroSet');
    },
    // Stopwatch: pick up, then click to start / stop. Starting again resets.
    stopwatchPick() {
      s.stopwatch.held = !s.stopwatch.held;
      if (!s.stopwatch.held) s.stopwatch.running = false;
      emit('stopwatchHeld', { held: s.stopwatch.held });
    },
    stopwatchToggle() {
      const w = s.stopwatch;
      if (!w.held) return;
      if (!w.running) { w.running = true; w.startT = s.t; w.reading = null; emit('stopwatchStart'); }
      else {
        w.running = false; w.reading = +(s.t - w.startT).toFixed(1);
        emit('stopwatchStop', { reading: w.reading });
        if (s.hourly) { s.hourly.char = w.reading; emit('entryChanged'); }
        record('stopwatch', { reading: w.reading, truePeriod: isFinite(flashPeriod()) ? +flashPeriod().toFixed(2) : null });
      }
    },
    // Log book: one click to write "Light lit"; hourly entries via the form.
    logClick() {
      if (s.stopwatch.held) { s.stopwatch.held = false; s.stopwatch.running = false; emit('stopwatchHeld', { held: false }); }
      if (s.phase === 'lighting' && s.lit) {
        if (s.lensSpeed < 0.3 && !s.everTurned) return { open: 'read', note: 'Not till she’s turning.' };
        s.steps.logged = s.t; s.phase = 'watch';
        s.metrics.lightingUpSec = Math.round(s.t);
        let txt = 'Light lit.';
        if (s.floods) txt += ` Burner flooded ${s.floods === 1 ? 'once' : numWord(s.floods) + ' times'} lighting up; cleared and lit again.`;
        write(txt, { by: 'player' });
        record('lightingUpDone', { sec: Math.round(s.t) });
        return { open: 'read', writing: true };
      }
      if (s.hourly) return { open: 'entry' };
      return { open: 'read' };
    },
    // Fog signal: take a charge from the box onto the jib's line, wind it up the jib, fire with the key.
    takeCharge() {
      if (s.ended) return;
      if (s.fs.charge) return msg(s.fs.hoist >= 1 ? 'There’s one up the jib already.' : 'There’s one on the line already. Wind her up.');
      if (fog() < C.FOG_PREP_FROM && !s.fogNeed) return msg('Clear as a bell out there. No call for that.');
      s.fs.charge = true; s.fs.hoist = 0;
      emit('chargeHooked'); record('chargeHooked');
    },
    hoistDown() {
      if (s.ended) return;
      if (!s.fs.charge) return msg('Nothing on the line. A charge from the box first.');
      if (s.fs.hoist >= 1) return msg('She’s right up.');
      s.fs.hoisting = true; emit('hoistStart');
    },
    hoistUp() { if (s.fs.hoisting) { s.fs.hoisting = false; emit('hoistStop'); } },
    fire() {
      if (s.ended) return;
      const F = s.fs;
      if (!F.charge) { emit('keyClick'); return msg('Nothing on the jib.'); }
      if (F.hoist < 1) { emit('keyClick'); return msg('She’ll no’ fire till she’s right up.'); }
      const g = s.gameMin;
      const early = F.sounding && g - F.lastShot < C.FOG_SIGNAL_INTERVAL_GAME_MIN - 1.5;
      F.charge = false; F.hoist = 0; F.shots++; s.metrics.fogShots++;
      emit('fogBang');
      record('fogShot', { fog: +fog().toFixed(2), need: s.fogNeed, early });
      if (!s.fogNeed) {
        s.metrics.fogShotsClear++;
        msg(fog() < C.VIS_MODERATE_MAX - C.FOG_CLEAR_MARGIN ? 'Ye can see the steamer from here. That was a charge wasted.' : 'Near enough, but she’s no’ gone yet. Wait for the steamer to go.');
        return;
      }
      if (early) { s.metrics.fogShotsEarly++; msg('Too soon. Every ten minutes, mind. That’s her signal.'); }
      if (!F.sounding) {
        F.sounding = true;
        const late = Math.round(g - F.needFrom);
        if (late > C.FOG_START_GRACE_GAME_MIN) { s.metrics.fogStartLateGameMin = late; write(`Visibility poor from ${hhmm(F.needFrom)}. Fog signal not started till ${hhmm(g)}.`, { min: g }); }
        else write('Visibility poor, steamer lost to view. Fog signal started.', { min: g });
      } else if (F.gapFrom != null) {
        const n = Math.max(1, Math.round(g - F.gapFrom));
        write(`Fog signal overdue ${mins(n)}; fired.`, { min: F.gapFrom });
        record('fogOverdue', { minutes: n }); F.gapFrom = null;
      }
      F.lastShot = g;
    },
    setWind(v) { if (s.hourly) { s.hourly.wind = v; emit('entryChanged'); } },
    setVis(v) { if (s.hourly) { s.hourly.vis = v; emit('entryChanged'); } },
    writeEntry() {
      const h = s.hourly; if (!h || !h.baro || !h.trend || !h.wind || !h.vis || h.char == null) return false;
      const late = s.gameMin - h.due > C.ENTRY_LATE_GAME_MIN;
      const ch = h.char;
      const text = `Bar. ${h.baro}, ${h.trend.toLowerCase()}. Wind ${h.wind.toLowerCase()}, S.W. Visibility ${h.vis.toLowerCase()}. Character 1 flash in ${ch.toFixed(1)} sec.` + (s.fs.sounding ? ' Fog signal sounding.' : '') + (late ? ` (Written ${hhmm(s.gameMin)}.)` : '');
      write(text, { min: h.due, by: 'player' });
      s.metrics.entriesWritten++; if (late) s.metrics.entriesLate++;
      record('entry', { due: hhmm(h.due), late, wind: h.wind, trueWind: trueWind(), vis: h.vis, trueVis: trueVis(), char: ch, truePeriod: isFinite(flashPeriod()) ? +flashPeriod().toFixed(2) : null });
      s.hourly = null; emit('entryChanged');
      return true;
    },
  };

  function stroke() {
    s.pressure += C.PRESSURE_PER_STROKE;
    emit('pumpStroke', { pressure: s.pressure });
    if (s.pressure >= C.PRESSURE_SAFETY) {
      s.pressure = C.PRESSURE_SAFETY_RESET;
      s.safetyLifted++;
      emit('safetyValve');
      if (s.safetyLifted === 1) msg('Past the red. She’s blown off.');
      record('safetyValve');
    }
  }
  function crank() {
    if (s.weight >= 1) { emit('windFull'); s.winding = false; return; }
    s.weight = Math.min(1, s.weight + C.WIND_PER_CRANK);
    emit('crank', { weight: s.weight });
  }
  function doFlood() {
    s.valve = 0; s.valveHeld = false;
    s.flood = C.FLOOD_CLEAR_SEC; s.floods++; s.metrics.floods++;
    s.soot = Math.min(1, s.soot + 0.45);
    s.spirit = 'empty'; s.vapHeat = 0;
    emit('flood');
    msg('Cold. She’s flooded.');
    record('flood');
    write('Lit the oil before the burner was hot. Flooded and smoking.', { sound: false });
  }

  // ── Incidents → honest log lines ──────────────────────
  function incidents() {
    const g = s.gameMin, I = s.incident;
    const watching = s.lit && s.everTurned;
    // Lens stopped
    const stopped = watching && s.lensSpeed < 0.05;
    if (stopped && I.stopFrom == null) { I.stopFrom = g; record('lensStopped'); emit('lensStopped'); }
    if (!stopped && I.stopFrom != null && s.lensSpeed > 0.5) {
      const n = Math.max(1, Math.round(g - I.stopFrom));
      write(`Machine ran down. Light stopped ${mins(n)}; rewound.`, { min: I.stopFrom });
      record('lensRestarted', { minutes: n }); I.stopFrom = null;
    }
    // Lens slow (drifting character)
    const tgt = speedTarget();
    const slow = watching && !stopped && tgt > 0 && tgt < 0.985; // weight-limited, not spin-up
    if (slow && I.slowFrom == null) I.slowFrom = g;
    if (!slow && I.slowFrom != null) {
      const n = Math.round(g - I.slowFrom);
      if (n >= C.SLOW_LOG_MIN_GAME_MIN && tgt >= 0.985) write(`Machine running slow ${mins(n)}, character out; wound up.`, { min: I.slowFrom });
      I.slowFrom = null;
    }
    // Pressure low
    const low = s.lit && s.pressure < C.PRESSURE_BAND_LOW;
    if (low && I.lowFrom == null) { I.lowFrom = g; I.lowMin = s.pressure; }
    if (low) I.lowMin = Math.min(I.lowMin, s.pressure);
    if (!low && I.lowFrom != null) {
      const n = Math.round(g - I.lowFrom);
      if (n >= C.PRESSURE_LOG_MIN_GAME_MIN) {
        const how = I.lowMin < 35 ? 'light very dim and yellow' : I.lowMin < 47 ? 'light dim and yellow' : 'light yellowing';
        write(`Pressure let fall ${mins(n)}, ${how}. Pumped up.`, { min: I.lowFrom });
      }
      I.lowFrom = null;
    }
  }

  function fogIncidents(dGame) {
    const F = s.fs, g = s.gameMin;
    if (F.sounding && s.fogNeed) {
      const due = F.lastShot + C.FOG_SIGNAL_INTERVAL_GAME_MIN;
      if (g > due + C.FOG_SIGNAL_GRACE_GAME_MIN) { if (F.gapFrom == null) { F.gapFrom = due; record('fogOverdueStart'); } s.metrics.fogOverdueGameMin += dGame; }
    }
    if (F.sounding && !s.fogNeed && g - F.lastShot >= C.FOG_SIGNAL_INTERVAL_GAME_MIN) {
      F.sounding = false; F.gapFrom = null;
      write('Visibility improved, steamer in sight again. Fog signal stopped.', { min: g });
    }
  }

  // ── Hints ─────────────────────────────────────────────
  function stuckKey() {
    if (s.phase === 'lighting') {
      if (!curtainsOpen()) return 'curtains:' + s.curtains.filter(Boolean).length;
      if (s.flood > 0) return null;
      if (!s.lit) {
        if (s.spirit === 'burning' && s.vapHeat < 1) return null; // waiting is not stuck
        if (s.vapHeat < 1) {
          if (s.spirit === 'filled') return 'lightCup';
          return s.floods ? 'repreheat' : 'pour';
        }
        if (s.pressure < C.PRESSURE_BAND_LOW - 2 && s.valve === 0) return 'pump:' + Math.floor(s.pressure / 6);
        if (s.valve < 0.95) return 'valve:' + Math.floor(s.valve * 4);
        return 'match';
      }
      if (!s.brakeOff) return 'brake';
      if (s.weight <= 0.02 || s.lensSpeed < 0.3) return 'wind:' + Math.floor(s.weight * 10);
      return 'log';
    }
    if (s.phase === 'watch') {
      if (s.fogNeed && s.gameMin > fogDueAt() + 1.5) return 'fog:' + s.fs.shots;
      if (s.lit && s.pressure < C.PRESSURE_BAND_LOW - 3) return 'pressure';
      if (s.weight < 0.05 || (s.everTurned && s.lensSpeed < 0.3)) return 'wind';
      if (s.hourly && s.gameMin - s.hourly.due > 12) return 'entry';
    }
    return null;
  }
  function hints(dt) {
    const k = stuckKey(), H = s.hint;
    if (k !== H.key) { H.key = k; H.since = 0; return; }
    if (!k) return;
    H.since += dt;
    const base = k.split(':')[0];
    if (H.since >= C.HINT_STUCK_SEC && s.t - H.lastFired >= C.HINT_REPEAT_SEC) {
      H.lastFired = s.t; H.since = 0;
      s.metrics.hints++; s.metrics.hintKeys.push(base);
      emit('hint', { key: base, text: HINTS[base] || '' });
      record('hint', { key: base });
    }
  }

  // ── Main update ───────────────────────────────────────
  function update(dt) {
    if (s.ended) return;
    dt = Math.min(dt, 0.25);
    s.t += dt;
    const dGame = dt * 60 / C.REAL_SEC_PER_GAME_HOUR;
    s.gameMin += dGame;
    s.baro = C.BARO_START - C.BARO_FALL_PER_HOUR * (s.gameMin - C.START_MIN) / 60;

    // Spirit / vaporiser heat
    if (s.spirit === 'burning') {
      s.spiritT += dt;
      s.vapHeat = Math.min(1.2, s.vapHeat + dt / C.PREHEAT_READY_SEC);
      if (s.vapHeat >= 1 && !s.steps.preheat) { s.steps.preheat = s.t; emit('preheatReady'); record('step', { step: 'preheat' }); }
      if (s.spiritT >= C.SPIRIT_BURN_SEC) { s.spirit = 'out'; emit('cupOut'); }
    } else if (!s.lit && s.vapHeat > 0) {
      s.vapHeat = Math.max(0, s.vapHeat - dt * 1.2 / C.PREHEAT_COOL_SEC);
    }
    if (s.lit) s.vapHeat = 1.2;

    // Flood clearing
    if (s.flood > 0) { s.flood = Math.max(0, s.flood - dt); if (s.flood === 0) emit('floodClear'); }

    // Pump & winding (held)
    if (s.pumping) { s.pumpT += dt; while (s.pumpT >= C.PUMP_STROKE_SEC) { s.pumpT -= C.PUMP_STROKE_SEC; stroke(); } }
    if (s.winding) { s.windT += dt; while (s.winding && s.windT >= C.CRANK_SEC) { s.windT -= C.CRANK_SEC; crank(); } }
    if (s.pressure >= C.PRESSURE_BAND_LOW && !s.steps.pressure) { s.steps.pressure = s.t; record('step', { step: 'pressure' }); }

    // Valve
    if (s.valveHeld && s.valve < 1) {
      s.valve = Math.min(1, s.valve + dt / C.VALVE_OPEN_SEC);
      if (s.vapHeat < 1 && s.valve >= C.VALVE_FLOOD_AT && s.pressure >= C.PRESSURE_MIN_TO_DRAW) doFlood();
      else if (s.valve >= 1) { s.valveHeld = false; emit('valveStop'); emit('valveOpen'); }
    }

    // Burner
    if (s.lit) {
      s.mantle = Math.min(1, s.mantle + dt / C.MANTLE_WARMUP_SEC);
      s.pressure = Math.max(0, s.pressure - C.PRESSURE_DROP_PER_GAME_MIN * dGame);
    }

    // Clockwork
    const target = speedTarget();
    const k = 1 - Math.exp(-dt / C.LENS_INERTIA_SEC);
    s.lensSpeed += (target - s.lensSpeed) * k;
    if (target === 0 && s.lensSpeed < 0.01) s.lensSpeed = 0;
    if (s.lensSpeed > 0.01 && s.brakeOff) s.weight = Math.max(0, s.weight - dGame / C.WIND_RUN_GAME_MIN * Math.min(1, s.lensSpeed));
    s.lensAngle += s.lensSpeed * (2 * Math.PI / (C.LENS_PANELS * C.FLASH_PERIOD_SEC)) * dt;
    if (s.lensSpeed > 0.9 && s.lit && !s.everTurned) { s.everTurned = true; s.steps.turning = s.t; record('step', { step: 'turning' }); }

    // Metrics
    if (s.lit && s.pressure < C.PRESSURE_BAND_LOW) s.metrics.pressureLowGameMin += dGame;
    if (s.lit && s.everTurned && s.lensSpeed < 0.05) s.metrics.lensStoppedGameMin += dGame;
    if (s.lit && s.everTurned && s.lensSpeed >= 0.05 && target > 0 && target < 0.985) s.metrics.lensSlowGameMin += dGame;

    // Fog signal: hoisting, and whether one is needed (with a margin so a passing thinning doesn't count)
    const F = s.fs;
    if (F.hoisting && F.charge) {
      const before = F.hoist;
      F.hoist = Math.min(1, F.hoist + dt / C.HOIST_SEC);
      if (Math.floor(F.hoist * 12) !== Math.floor(before * 12)) emit('hoistStep');
      if (F.hoist >= 1) { F.hoisting = false; emit('hoistStop'); emit('hoistTop'); }
    }
    const fv = fog();
    if (!s.fogNeed && fv >= C.VIS_MODERATE_MAX) { s.fogNeed = true; F.needFrom = s.gameMin; record('fogNeeded'); emit('fogNeeded'); }
    else if (s.fogNeed && fv < C.VIS_MODERATE_MAX - C.FOG_CLEAR_MARGIN) { s.fogNeed = false; record('fogCleared'); }
    if (s.phase === 'watch' || s.lit) fogIncidents(dGame);

    incidents();

    // Hourly entries
    if (s.gameMin >= s.nextHour && s.nextHour < C.END_MIN) {
      if (s.hourly) { write('No entry made.', { min: s.hourly.due, sound: false }); s.metrics.entriesMissed++; record('entryMissed', { due: hhmm(s.hourly.due) }); }
      s.hourly = s.phase === 'watch' ? { due: s.nextHour, baro: null, trend: null, wind: null, vis: null, char: null } : null;
      s.nextHour += 60;
      emit('hour', { due: s.hourly?.due });
      emit('entryChanged');
    }

    hints(dt);

    if (s.gameMin >= C.END_MIN) end();
  }

  function end() {
    if (s.ended) return;
    // close open incidents honestly
    const I = s.incident;
    if (I.stopFrom != null) write(`Machine ran down. Light stopped ${mins(Math.max(1, Math.round(s.gameMin - I.stopFrom)))}; not rewound by end of watch.`, { min: I.stopFrom, sound: false });
    if (I.lowFrom != null && Math.round(s.gameMin - I.lowFrom) >= C.PRESSURE_LOG_MIN_GAME_MIN) write(`Pressure let fall ${mins(Math.round(s.gameMin - I.lowFrom))}; still low at end of watch.`, { min: I.lowFrom, sound: false });
    if (s.hourly) { write('No entry made.', { min: s.hourly.due, sound: false }); s.metrics.entriesMissed++; s.hourly = null; }
    const F = s.fs;
    if (s.fogNeed && !F.sounding && F.needFrom != null) write(`Visibility poor from ${hhmm(F.needFrom)}. Fog signal not sounded this watch.`, { min: F.needFrom, sound: false });
    if (F.gapFrom != null) write(`Fog signal overdue ${mins(Math.max(1, Math.round(s.gameMin - F.gapFrom)))} at end of watch.`, { min: F.gapFrom, sound: false });
    let close;
    if (!s.lit) close = 'Light not lit this watch.';
    else {
      const b = brightness();
      const light = b > 0.9 ? 'burning bright' : b > 0.5 ? 'burning dim' : 'burning very low';
      const ch = s.lensSpeed < 0.05 ? 'lens stopped' : s.lensSpeed < 0.985 ? 'character slow' : 'character correct';
      close = `Light ${light}, ${ch}.${F.sounding && F.gapFrom == null ? ' Fog signal sounding.' : ''} Watch ended.`;
    }
    write(close, { min: C.END_MIN, sound: false });
    s.ended = true; s.phase = 'ended';
    s.metrics.stayedToEnd = true; s.metrics.leftAtGameMin = hhmm(s.gameMin);
    record('end');
    emit('end');
  }

  // ── Metrics persistence (anonymous, local only) ───────
  const KEY = 'skerryvore.night1.sessions';
  let sessionIndex = null;
  function saveMetrics() {
    try {
      const all = JSON.parse(localStorage.getItem(KEY) || '[]');
      const m = { ...s.metrics, pressureLowGameMin: Math.round(s.metrics.pressureLowGameMin), lensStoppedGameMin: Math.round(s.metrics.lensStoppedGameMin), lensSlowGameMin: Math.round(s.metrics.lensSlowGameMin), fogOverdueGameMin: Math.round(s.metrics.fogOverdueGameMin) };
      if (sessionIndex == null) { sessionIndex = all.length; all.push(m); } else all[sessionIndex] = m;
      localStorage.setItem(KEY, JSON.stringify(all.slice(-50)));
    } catch (e) { /* storage unavailable: fine */ }
  }
  function leaving() {
    if (!s.ended) { s.metrics.stayedToEnd = false; s.metrics.leftAtGameMin = hhmm(s.gameMin); record('leftEarly'); }
  }

  // Time skip for dev: simulate in honest small steps
  function skip(gameMinutes) {
    const realSec = gameMinutes * C.REAL_SEC_PER_GAME_HOUR / 60;
    for (let x = 0; x < realSec && !s.ended; x += 0.25) update(0.25);
  }

  write('Sunset. Took the watch.', { min: C.START_MIN, sound: false });
  record('start');

  return {
    s, act, update, skip, leaving, end,
    on: (f) => listeners.push(f),
    fog, fogDueAt, brightness, pressureFactor, flashPeriod, curtainsOpen, trueVis, trueWind, trueTrend, baroNeedle, baroOptions,
    yellowness: () => (s.lit ? 1 - pressureFactor() : 0),
    spittingRate: () => (s.spirit === 'burning' ? clamp(1 - s.vapHeat, 0, 1) : 0),
    metricsKey: KEY,
  };
}
