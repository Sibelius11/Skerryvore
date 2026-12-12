// Skerryvore — notes, the log, prompts, title and end screens, dev panel.
import { C, hhmm, WIND_OPTIONS, VIS_OPTIONS } from './systems.js';
import { NOTES, drawBaroDial } from './room.js';

const CSS = `
#ui { position: fixed; inset: 0; pointer-events: none; font-family: Georgia, 'Times New Roman', serif; color: #e8e0cc; user-select: none; -webkit-user-select: none; }
#ui .layer { position: absolute; inset: 0; }
#xhair { position: absolute; left: 50%; top: 50%; width: 3px; height: 3px; margin: -1.5px 0 0 -1.5px; border-radius: 50%; background: rgba(240,230,210,0.55); transition: all .15s; }
#xhair.on { width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; background: transparent; border: 1px solid rgba(250,240,215,0.8); }
#sub { position: absolute; left: 50%; bottom: 9%; transform: translateX(-50%); max-width: min(80vw, 640px); text-align: center; font-size: 19px; line-height: 1.4; opacity: 0; transition: opacity .6s; text-shadow: 0 1px 3px #000, 0 0 12px #000; }
#sub.show { opacity: 1; }
#sub .who { display: block; font-size: 13px; letter-spacing: .12em; text-transform: uppercase; opacity: .6; margin-bottom: 2px; }
#sub.self { font-style: italic; color: #d8d0bc; font-size: 17px; }
#ink { position: absolute; left: 50%; bottom: 16%; transform: translateX(-50%) rotate(-0.6deg); max-width: min(86vw, 560px); padding: 14px 22px 16px; background: #e2d7b9; color: #1f2a44; font-family: 'Cedarville Cursive', cursive; font-size: 24px; line-height: 1.35; border-radius: 2px; box-shadow: 0 6px 24px rgba(0,0,0,.6); opacity: 0; transition: opacity .5s; }
#ink.show { opacity: 1; }
#lockhint { position: absolute; left: 50%; top: 58%; transform: translateX(-50%); font-size: 14px; letter-spacing: .08em; opacity: 0; transition: opacity .4s; text-shadow: 0 0 8px #000; }
#lockhint.show { opacity: .55; }
.overlay { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(5,6,8,0.55); pointer-events: auto; }
.overlay.show { display: flex; }
.overlay, #end, .paper { touch-action: pan-y; }
.paper { position: relative; background: #e2d7b9; color: #22201c; box-shadow: 0 10px 50px rgba(0,0,0,.7); border-radius: 2px; max-height: 88vh; overflow: auto; -webkit-overflow-scrolling: touch; }
.paper::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 30% 20%, rgba(255,255,255,.18), transparent 60%), radial-gradient(ellipse at 80% 90%, rgba(80,50,20,.18), transparent 60%); }
.note { width: min(88vw, 420px); padding: 34px 34px 30px; font-family: 'Homemade Apple', cursive; font-size: 17px; line-height: 1.9; transform: rotate(-1deg); white-space: pre-wrap; }
.book { width: min(94vw, 860px); padding: 30px 40px 34px; font-family: 'Cedarville Cursive', cursive; font-size: 22px; line-height: 1.55; color: #1f2a44;
  background-image: repeating-linear-gradient(to bottom, transparent 0 32px, rgba(70,90,140,.22) 32px 33px); background-color: #e2d7b9; background-position: 0 14px; }
.book h2 { font-family: Georgia, serif; font-weight: normal; font-size: 14px; letter-spacing: .2em; text-transform: uppercase; color: #5a4a30; margin: 0 0 10px; }
.book .e { display: grid; grid-template-columns: 70px 1fr; gap: 8px; }
.book .e .tm { color: #5a2a1a; }
.form { margin-top: 18px; border-top: 1px solid rgba(60,40,20,.3); padding-top: 12px; font-family: Georgia, serif; font-size: 16px; color: #2a2418; line-height: 1.5; }
.form .row { display: grid; grid-template-columns: 110px 1fr; gap: 10px; margin: 8px 0; align-items: baseline; }
.form .lab { font-size: 13px; letter-spacing: .1em; text-transform: uppercase; color: #6a5a40; }
.form .val { font-family: 'Cedarville Cursive', cursive; font-size: 22px; color: #1f2a44; }
.form .todo { font-style: italic; color: #7a6a50; font-size: 15px; }
.form button { font-family: 'Cedarville Cursive', cursive; font-size: 20px; color: #1f2a44; background: none; border: 1px solid rgba(60,40,20,.25); border-radius: 3px; padding: 2px 10px; margin: 2px 6px 4px 0; cursor: pointer; }
.form button.sel { background: rgba(31,42,68,.12); border-color: #1f2a44; }
.form .write { display: block; margin: 14px 0 0 auto; font-size: 24px; padding: 4px 18px; border-color: #1f2a44; }
.close { position: absolute; top: 8px; right: 12px; font-family: Georgia; font-size: 22px; color: #6a5a40; cursor: pointer; pointer-events: auto; background: none; border: 0; z-index: 2; }
#title, #end { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column; background: #07090b; pointer-events: auto; transition: opacity 1.2s; }
#title h1 { font-weight: normal; font-size: clamp(26px, 4.4vw, 46px); letter-spacing: .04em; margin: 0 0 14px; text-align: center; padding: 0 20px; }
#title p { margin: 0; font-style: italic; opacity: .7; font-size: 17px; }
#title .go { margin-top: 48px; font-size: 13px; letter-spacing: .25em; text-transform: uppercase; opacity: .45; animation: breathe 3s ease-in-out infinite; }
@keyframes breathe { 50% { opacity: .2; } }
#end { background: #0b0d10; overflow: auto; justify-content: flex-start; padding: 6vh 0; opacity: 0; display: none; }
#end .book { margin: 0 auto; transform: rotate(-0.4deg); }
#end .last { margin-top: 26px; text-align: center; font-family: Georgia; font-style: italic; font-size: 20px; color: #e8e0cc; opacity: 0; transition: opacity 2s 2s; }
#end.show .last { opacity: .85; }
#dev { position: absolute; left: 8px; bottom: 8px; font: 11px/1.35 ui-monospace, Menlo, monospace; color: #9fe39f; background: rgba(0,0,0,.65); padding: 8px 10px; white-space: pre; pointer-events: none; border-radius: 3px; }

/* Tutorial guide */
#guide { box-sizing: border-box; position: absolute; left: 14px; top: 14px; width: min(350px, calc(100vw - 28px)); padding: 12px 14px 11px; background: rgba(12,14,16,.72); border: 1px solid rgba(232,224,204,.14); border-radius: 6px; font-size: 15px; line-height: 1.45; backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); transition: opacity .3s; }
#guide.off { opacity: 0; }
#guide .hd { font-size: 12px; letter-spacing: .08em; color: #c9b27a; margin-bottom: 6px; display: flex; justify-content: space-between; gap: 8px; }
#guide .hd span:last-child { color: rgba(232,224,204,.45); letter-spacing: 0; }
#guide .do { font-size: 16px; color: #f4ecd8; }
#guide .do b { color: #ffd88a; font-weight: normal; }
#guide .sub { margin-top: 5px; color: rgba(232,224,204,.72); font-size: 14px; }
#guide .why { margin-top: 8px; padding: 7px 0 0 10px; border-left: 2px solid rgba(214,182,110,.45); font-style: italic; font-size: 13.5px; line-height: 1.45; color: rgba(236,226,200,.82); }
#guide .why::before { content: 'Why'; display: block; font-style: normal; font-family: 'Poiret One', Georgia, serif; font-weight: bold; font-size: 11px; letter-spacing: .22em; text-transform: uppercase; color: #e0c486; margin-bottom: 2px; }
#guide ol { list-style: none; padding: 0; margin: 9px 0 0; font-size: 13px; color: rgba(232,224,204,.5); display: grid; gap: 1px; }
#guide li.done { color: rgba(170,200,150,.75); }
#guide li.done::before { content: '✓  '; }
#guide li.now { color: #ffd88a; }
#guide li.now::before { content: '▸  '; }
#guide li.todo::before { content: '◦  '; }
#guide .meters { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; margin-top: 9px; font-size: 12px; color: rgba(232,224,204,.6); align-items: center; }
#guide .bar { position: relative; height: 7px; background: rgba(255,255,255,.08); border-radius: 4px; overflow: hidden; }
#guide .bar i { position: absolute; left: 0; top: 0; bottom: 0; background: #c9b27a; border-radius: 4px; }
#guide .bar i.bad { background: #c8553d; }
#guide .bar em { position: absolute; top: 0; bottom: 0; background: rgba(120,170,100,.35); }
#guide .keys { margin-top: 9px; padding-top: 7px; border-top: 1px solid rgba(232,224,204,.1); font-size: 12px; color: rgba(232,224,204,.45); }
#bangfx { position: absolute; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at 75% 20%, rgba(255,248,230,.95), rgba(255,236,200,.55) 45%, rgba(255,230,190,.25)); mix-blend-mode: screen; }
#bangfx.go { animation: bang 0.9s ease-out; }
@keyframes bang { 0% { opacity: 0; } 6% { opacity: .85; } 100% { opacity: 0; } }
#gmark { position: absolute; width: 34px; height: 34px; margin: -17px 0 0 -17px; border: 2px solid rgba(255,216,138,.85); border-radius: 50%; display: none; animation: gpulse 1.4s ease-in-out infinite; }
@keyframes gpulse { 50% { transform: scale(1.35); opacity: .45; } }
#garrow { position: absolute; display: none; padding: 5px 10px; background: rgba(12,14,16,.75); border: 1px solid rgba(255,216,138,.5); border-radius: 14px; color: #ffd88a; font-size: 13px; white-space: nowrap; transform: translate(-50%,-50%); }
#gtoggle { position: absolute; right: 12px; top: 12px; width: 40px; height: 40px; border-radius: 50%; border: 1px solid rgba(232,224,204,.3); background: rgba(12,14,16,.6); color: #e8e0cc; font: 18px Georgia; pointer-events: auto; display: none; }
/* 1930s restyle */
#title { background: radial-gradient(ellipse at 50% 45%, #3a2a18 0%, #1a120b 55%, #080605 100%); }
#title::after { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .18; background-image: repeating-radial-gradient(circle at 37% 41%, rgba(255,240,200,.25) 0 1px, transparent 1px 3px); mix-blend-mode: overlay; }
#title .deco { width: min(80vw, 520px); height: 14px; border-top: 1px solid rgba(214,182,110,.65); border-bottom: 1px solid rgba(214,182,110,.35); margin: 18px 0; }
#title h1 { font-family: 'Limelight', Georgia, serif; color: #e7cf94; font-size: clamp(34px, 7vw, 76px); letter-spacing: .12em; margin: 0; text-shadow: 0 2px 0 #3a2410, 0 0 30px rgba(230,180,90,.25); }
#title .sub1 { font-family: 'Poiret One', Georgia, serif; font-size: clamp(16px, 2.4vw, 24px); letter-spacing: .35em; color: #d9c49a; text-transform: uppercase; }
#title p { color: #cdb889; }
#title .go { font-family: 'Poiret One', Georgia, serif; color: #e7cf94; opacity: .7; font-size: 15px; }
#guide { background: rgba(20,15,10,.8); border: 1px solid rgba(214,182,110,.55); border-radius: 2px; box-shadow: inset 0 0 0 3px rgba(20,15,10,.8), inset 0 0 0 4px rgba(214,182,110,.22), 0 8px 30px rgba(0,0,0,.5); }
#guide .hd { font-family: 'Poiret One', Georgia, serif; font-size: 14px; letter-spacing: .22em; text-transform: uppercase; color: #e0c486; font-weight: bold; }
#sub { font-size: 20px; color: #fbf3df; text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 0 10px #000; }
#sub .who { font-family: 'Poiret One', Georgia, serif; font-weight: bold; color: #e0c486; opacity: .9; }
.book h2, .baro h2 { font-family: 'Limelight', Georgia, serif; font-size: 18px; letter-spacing: .12em; color: #5a3a1a; text-transform: none; }
.form .why { grid-column: 2; margin-top: -4px; font-style: italic; font-size: 13.5px; line-height: 1.45; color: #6a5a40; }
.form .why b { font-style: normal; color: #3a2a18; font-weight: normal; text-decoration: underline; text-decoration-color: rgba(90,58,26,.35); }
.baro { width: min(94vw, 900px); padding: 26px 30px 26px; font-family: Georgia, serif; color: #2a2418; }
.baro .bw { display: grid; grid-template-columns: minmax(0, 360px) minmax(0, 1fr); gap: 26px; align-items: start; }
.baro canvas { width: 100%; aspect-ratio: 1; border-radius: 50%; box-shadow: 0 0 0 10px #4a2e18, 0 0 0 13px #a07a36, 0 10px 30px rgba(0,0,0,.45); background: #e8dcbc; }
.baro .what { margin: 0 0 10px; font-size: 15.5px; line-height: 1.5; }
.baro ol { margin: 0 0 12px; padding-left: 20px; font-size: 14.5px; line-height: 1.5; }
.baro ol li { margin-bottom: 6px; }
.baro .pick { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 8px 0; }
.baro .lab { font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: #6a5a40; width: 120px; }
.baro button { font-family: Georgia, serif; font-size: 16px; color: #1f2a44; background: rgba(255,255,255,.25); border: 1px solid rgba(60,40,20,.3); border-radius: 3px; padding: 5px 12px; cursor: pointer; }
.baro button.sel { background: rgba(31,42,68,.14); border-color: #1f2a44; }
.baro button.tap { background: #5a3a1a; color: #f3e6c4; border-color: #5a3a1a; }
.baro button.tap.done { background: none; color: #4a6a3a; border-color: rgba(74,106,58,.5); }
.baro .go { display: block; margin: 14px 0 0 auto; background: #1f2a44; color: #f3e6c4; border-color: #1f2a44; font-size: 17px; padding: 7px 16px; }
.baro .go:disabled { opacity: .35; cursor: default; }
.baro .small { font-size: 13px; font-style: italic; color: #6a5a40; margin-top: 8px; }
@media (max-width: 700px) { .baro .bw { grid-template-columns: 1fr; } .baro canvas { width: min(70vw, 300px); margin: 6px auto 4px; display: block; } .baro { padding: 20px 18px; } .baro .lab { width: 100%; } }
@media (max-width: 600px) { #guide { left: 8px; top: 8px; width: calc(100vw - 66px); font-size: 14px; padding: 9px 11px; } #guide .do { font-size: 14.5px; } #guide ol { display: none; } #guide .why { font-size: 12.5px; padding-top: 5px; margin-top: 6px; } }
`;

export function createUI({ sim, dev, mobile, onStart, requestLock, exitLock, tutorial = true }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.getElementById('ui');
  root.innerHTML = `
    <div id="xhair"></div>
    <div id="sub"></div>
    <div id="ink"></div>
    <div id="lockhint">Click to look about</div>
    <div class="overlay" id="ovBaro"><div class="paper baro"><button class="close" id="baroClose" aria-label="Close">&times;</button><h2>The glass (barometer)</h2><div class="bw"><canvas id="baroCanvas" width="720" height="720"></canvas><div id="baroSide"></div></div></div></div>
    <div class="overlay" id="ovNote"><div class="paper note" id="noteText"></div></div>
    <div class="overlay" id="ovBook"><div class="paper book"><button class="close" id="bookClose" aria-label="Close">&times;</button><h2>Skerryvore. Watch Log.</h2><div id="bookEntries"></div><div id="form" class="form"></div></div></div>
    <div id="title"><h1>SKERRYVORE</h1><div class="deco"></div><div class="sub1">1925 &middot; Night One</div><div class="deco"></div><p>Best with sound.</p><div class="go">${mobile ? 'Tap to begin' : 'Click to begin'}</div></div>
    <div id="end"><div class="paper book"><h2>Skerryvore. Watch Log.</h2><div id="endEntries"></div></div><div class="last">Relief at the next watch. Turn in.</div></div>
    <div id="bangfx"></div><div id="guide"></div><div id="gmark"></div><div id="garrow"></div><button id="gtoggle" aria-label="Show or hide the guide">?</button>
    ${dev ? '<div id="dev"></div>' : ''}`;
  const $ = (id) => document.getElementById(id);
  const xhair = $('xhair'), sub = $('sub'), ink = $('ink'), lockhint = $('lockhint');
  if (mobile) { xhair.style.display = 'none'; lockhint.textContent = ''; }

  let started = false, open = null, subTimer = 0, inkTimer = 0;
  const sorted = () => sim.s.log.map((e, i) => [e, i]).sort((a, b) => a[0].min - b[0].min || a[1] - b[1]).map(x => x[0]);

  // Title
  $('title').addEventListener('click', start);
  $('title').addEventListener('touchend', (e) => { e.preventDefault(); start(); });
  function start() {
    if (started) return; started = true;
    $('title').style.opacity = 0; $('title').style.pointerEvents = 'none'; setTimeout(() => $('title').remove(), 1300);
    onStart();
  }

  // Subtitles: hints from below and brief self-talk
  function say(text, kind = 'self', ms) {
    clearTimeout(subTimer);
    sub.className = kind === 'voice' ? 'show' : 'show self';
    sub.innerHTML = kind === 'voice' ? `<span class="who">from below, muffled</span>“${esc(text)}”` : esc(text);
    subTimer = setTimeout(() => sub.classList.remove('show'), ms || (kind === 'voice' ? 5500 : 3200));
  }
  // Ink card: a line as it's written into the book
  function inkLine(entry) {
    clearTimeout(inkTimer);
    const full = `${hhmm(entry.min)} ${entry.text}`;
    ink.textContent = ''; ink.classList.add('show');
    let i = 0;
    const step = () => { i += 2; ink.textContent = full.slice(0, i); if (i < full.length) inkTimer = setTimeout(step, 1800 / full.length * 2); else inkTimer = setTimeout(() => ink.classList.remove('show'), 2600); };
    step();
  }

  // ── Barometer close-up ───────────────────────────────
  let baroPick = { reading: null, trend: null }, baroAnim = null;
  function openBaro() {
    baroPick = { reading: null, trend: null };
    show('ovBaro'); renderBaro(); drawBaroCanvas(sim.baroNeedle());
  }
  function drawBaroCanvas(v) { const c = $('baroCanvas'), g = c.getContext('2d'); g.clearRect(0, 0, 720, 720); drawBaroDial(g, 720, v, sim.s.baroSet); }
  function renderBaro() {
    const s = sim.s, h = s.hourly, tapped = s.baroTapped;
    const opt = (list, cur, k) => list.map(o => `<button data-k="${k}" data-v="${o}" class="${o === cur ? 'sel' : ''}">${o}</button>`).join('');
    $('baroSide').innerHTML = `
      <p class="what">The glass measures <b>air pressure</b> in inches of mercury. What the keepers care about is the <b>change</b>: pressure <b>falling</b> means weather is on its way, pressure <b>rising</b> means it is clearing. That is why it goes in the log every hour.</p>
      <ol>
        <li><button class="tap ${tapped ? 'done' : ''}" id="tapGlass">${tapped ? 'Glass tapped \u2713' : 'Tap the glass'}</button>&nbsp; The needle sticks a little; a light tap settles it on the true reading.</li>
        <li>Read where the <b>black needle</b> points. Each small mark is <b>0.05</b>; the small numbers are tenths (.1, .3, .7 \u2026) between the whole numbers 29 and 30.</li>
        <li>Compare it with the <b>brass hand</b>, which was left where the needle stood at the last reading. Needle <b>left</b> of the brass hand: <b>falling</b>. <b>Right</b> of it: <b>rising</b>. On it: <b>steady</b>.</li>
        <li>Note both, and the brass hand is set on the needle ready for next hour.</li>
      </ol>
      <div class="pick"><span class="lab">Reading</span>${opt(sim.baroOptions(), baroPick.reading, 'r')}</div>
      <div class="pick"><span class="lab">Since last hour</span>${opt(['Falling', 'Steady', 'Rising'], baroPick.trend, 't')}</div>
      <button class="go" id="baroGo" ${baroPick.reading && baroPick.trend ? '' : 'disabled'}>${h ? 'Note it for the ' + hhmm(h.due) + ' entry' : 'Set the brass hand'}</button>
      <div class="small">${h ? 'This goes into the ' + hhmm(h.due) + ' log entry.' : 'No log entry due just now (next at ' + hhmm(s.nextHour) + '). You can practise; setting the hand now changes what counts as last reading.'}</div>`;
    $('tapGlass').onclick = (e) => { e.stopPropagation(); if (sim.s.baroTapped) return; const from = sim.baroNeedle(); sim.act.tapGlass(); wobble(from, sim.baroNeedle()); renderBaro(); sfx && sfx('baro'); };
    $('baroSide').querySelectorAll('button[data-k]').forEach(b => (b.onclick = (e) => { e.stopPropagation(); if (b.dataset.k === 'r') baroPick.reading = b.dataset.v; else baroPick.trend = b.dataset.v; renderBaro(); }));
    $('baroGo').onclick = (e) => { e.stopPropagation(); if (!baroPick.reading || !baroPick.trend) return; sim.act.recordBaro(baroPick.reading, baroPick.trend); say(`Noted: ${baroPick.reading}, ${baroPick.trend.toLowerCase()}.`); close(); };
  }
  function wobble(from, to) {
    cancelAnimationFrame(baroAnim); const t0 = performance.now();
    const step = (now) => { const t = (now - t0) / 1000; const v = to + (from - to) * Math.cos(t * 18) * Math.exp(-t * 5); drawBaroCanvas(v); if (t < 1.2 && open === 'ovBaro') baroAnim = requestAnimationFrame(step); else drawBaroCanvas(to); };
    baroAnim = requestAnimationFrame(step);
  }
  $('baroClose').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  $('ovBaro').addEventListener('click', (e) => { if (e.target.id === 'ovBaro') close(); });

  // Overlays
  function openNote(k) {
    $('noteText').textContent = NOTES[k];
    show('ovNote');
  }
  $('ovNote').addEventListener('click', () => close());
  $('bookClose').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  $('ovBook').addEventListener('click', (e) => { if (e.target.id === 'ovBook') close(); });

  function openLog(r) {
    if (!r) return;
    if (r.writing) return; // "Light lit": written in one click, shown in the ink card
    if (r.note) { say(r.note); return; }
    renderBook();
    show('ovBook');
  }
  function renderBook() {
    $('bookEntries').innerHTML = sorted().map(e => `<div class="e"><span class="tm">${hhmm(e.min)}</span><span>${esc(e.text)}</span></div>`).join('');
    const h = sim.s.hourly, f = $('form');
    if (!h) { f.innerHTML = ''; return; }
    const ready = h.baro && h.trend && h.wind && h.vis && h.char != null;
    const opts = (list, cur, kind) => list.map(o => `<button data-k="${kind}" data-v="${o}" class="${o === cur ? 'sel' : ''}">${o}</button>`).join('');
    f.innerHTML = `<div class="tm" style="font-family:'Cedarville Cursive',cursive;font-size:24px;color:#5a2a1a">${hhmm(h.due)}</div>
      <div class="row"><span class="lab">Barometer</span>${h.baro ? `<span class="val">${h.baro}, ${h.trend.toLowerCase()}</span>` : '<span class="todo">not read yet: close the book and click the barometer on the window frame by the desk</span>'}
        <span class="why">Air pressure from the glass, and which way it has moved since last hour. <b>Falling</b> means weather is coming in; <b>rising</b> means it is settling. The close-up shows you how to read it.</span></div>
      <div class="row"><span class="lab">Wind</span><span>${opts(WIND_OPTIONS, h.wind, 'wind')}</span>
        <span class="why">Listen to the wind on the glazing. <b>Calm</b>: no sound at all. <b>Light air</b>: barely a whisper. <b>Light breeze</b>: a steady breathing on the glass, the odd soft whistle. <b>Moderate breeze</b>: a constant moan and whistle. Why it’s recorded: with the glass, the wind is your forecast. A rising wind and a falling glass mean a blow is coming.</span></div>
      <div class="row"><span class="lab">Visibility</span><span>${opts(VIS_OPTIONS, h.vis, 'vis')}</span>
        <span class="why">Look out through the glass. <b>Good</b>: Tiree on the horizon to the north-east, its cottage lights showing. <b>Moderate</b>: Tiree gone, but the steamer to the south-west still shows her lights. <b>Poor</b>: the steamer gone; only the surf breaking white on the reef below. <b>Thick fog</b>: not even the surf. The beam stops short in the murk. Why it’s recorded: it is how far your light reaches tonight. The landmarks tell you, because you can’t see your own beam from a ship. Once the steamer is gone, the fog signal has to be sounding.</span></div>
      <div class="row"><span class="lab">Character</span>${h.char != null ? `<span class="val">1 flash in ${h.char.toFixed(1)} sec</span>` : '<span class="todo">not timed yet: pick up the stopwatch on the desk</span>'}
        <span class="why">Seconds from one flash to the next. Skerryvore shows <b>one white flash every 10 seconds</b>; that is how ships know which light they are looking at. Slower than 10 means the clockwork needs winding.</span></div>
      ${ready ? '<button class="write" id="writeIt">Write it up</button>' : ''}`;
    f.querySelectorAll('button[data-k]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (b.dataset.k === 'wind') sim.act.setWind(b.dataset.v); else sim.act.setVis(b.dataset.v);
    }));
    const w = $('writeIt'); if (w) w.addEventListener('click', (e) => { e.stopPropagation(); if (sim.act.writeEntry()) close(); });
  }
  function show(id) { open = id; $(id).classList.add('show'); exitLock(); sfx && sfx('paper'); }
  function close() {
    if (!open) return;
    $(open).classList.remove('show'); open = null;
    if (!mobile) requestLock();
  }
  addEventListener('keydown', (e) => { if (open && (e.code === 'Escape' || e.code === 'Enter')) close(); });
  let sfx = null;

  sim.on((type, d) => {
    if (type === 'msg') say(d.text);
    if (type === 'baroOpen') openBaro();
    if (type === 'write' && d.sound !== false) inkLine(d.entry);
    if (type === 'write' || type === 'entryChanged') { if (open === 'ovBook') renderBook(); }
    if (type === 'stopwatchStop') say(`${d.reading.toFixed(1)} seconds.`);
    if (type === 'stopwatchHeld' && d.held && !sim.s.metrics._swTold) { sim.s.metrics._swTold = true; say(mobile ? 'Tap to start her. Tap again to stop.' : 'Click to start her. Click again to stop.'); }
    if (type === 'end') showEnd();
    if (type === 'fogBang') { const f = $('bangfx'); f.classList.remove('go'); void f.offsetWidth; setTimeout(() => f.classList.add('go'), 120); }
    if (type === 'fogNeeded' && sim.s.phase === 'watch') say('The steamer’s gone. Lost her in the fog.');
  });

  function showEnd() {
    close();
    exitLock();
    const e = $('end');
    $('endEntries').innerHTML = sorted().map(x => `<div class="e"><span class="tm">${hhmm(x.min)}</span><span>${esc(x.text)}</span></div>`).join('');
    e.style.display = 'flex';
    requestAnimationFrame(() => { e.style.opacity = 1; e.classList.add('show'); });
  }

  // ── Tutorial guide ───────────────────────────────────
  let room = null, guideOn = tutorial, lastGuideHtml = '';
  const gEl = $('guide'), gMark = $('gmark'), gArrow = $('garrow'), gBtn = $('gtoggle');
  sim.s.metrics.tutorial = guideOn;
  const setGuide = (on) => { guideOn = on; sim.s.metrics.tutorial = on; sim.s.metrics.events.push({ type: 'tutorial', on, t: +sim.s.t.toFixed(1) }); };
  addEventListener('keydown', (e) => { if (e.code === 'KeyH' && started) setGuide(!guideOn); });
  gBtn.addEventListener('click', (e) => { e.stopPropagation(); setGuide(!guideOn); });
  gBtn.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); setGuide(!guideOn); });
  const NAMES = { fogbox: 'charge box', winch: 'winch', firekey: 'firing key', can: 'spirit can', cup: 'spirit cup', mantle: 'burner', valve: 'valve wheel', pump: 'pump', gauge: 'gauge', crank: 'winding handle', brake: 'brake lever', log: 'log book', stopwatch: 'stopwatch', baro: 'barometer' };
  const tap = mobile ? 'Tap' : 'Click', hold = mobile ? 'Press and hold' : 'Hold the mouse button on';
  const LIGHT_STEPS = ['Draw back the curtains', 'Preheat the burner', 'Pump up the pressure', 'Open the valve & light the mantle', 'Brake off & wind the clockwork', 'Write “Light lit” in the log'];

  // Why each step matters. Kept short: one or two sentences, true to how a 1920s pressurised paraffin burner and clockwork lens worked.
  const WHY = {
    curtains: 'The lens that throws the lamp’s light twenty miles out to sea works just as well in reverse: by day it would gather sunlight onto the burner and could scorch it or start a fire. At night the curtains would block the beam.',
    flood: 'The oil reached the burner while it was still cold, so it came through as liquid instead of vapour and burned smoky and yellow. Soot on the mantle and the glass dims the light, so it has to clear before you start again.',
    preheat: 'This burner doesn’t burn liquid paraffin. It burns paraffin vapour, like a blowtorch. The vaporiser tubes above the cup must be hot enough to turn oil into vapour before any oil reaches them, and the spirit flame gives them that first heat. Once the mantle is lit, its own heat keeps them hot.',
    wait: 'The spitting means the vaporiser is still too cold. Oil let in now would stay liquid, flood the burner and smoke. When the spitting stops, it’s hot enough.',
    waitPump: 'Pumping takes a while and the burner is no use until it’s hot anyway, so you do both at once and get the oil in before the vaporiser cools.',
    pump: 'The oil sits in a sealed brass tank. Pumping air into it is what forces the oil up the pipe to the burner. In the working band the burner gets a steady flow. Past the red mark the safety valve vents the extra so the tank can’t burst.',
    pumpCooling: 'A hot vaporiser cools quickly once the spirit has burned out. If it goes cold before the oil arrives, it floods.',
    valve: 'Opening the valve lets the pressurised oil into the hot vaporiser, where it turns to vapour and comes out of the burner as a jet ready to light. Open it steadily so the vaporiser can keep up.',
    mantle: 'The vapour burns inside a mantle, a fine mesh of metal oxides that glows white-hot. That is the incandescent burner’s trick: from the same oil it gives far more light than an open wick flame ever could.',
    brake: 'The brake holds the clockwork still while the light isn’t running. With it on, the weight can’t drive the lens round.',
    wind: 'A heavy weight hangs down the middle of the tower on a cable. Winding lifts it, and as it sinks it drives the clockwork that turns the lens. Each lens panel gathers the lamp’s light into one beam, so as the beam sweeps past a ship she sees a flash.',
    logLit: 'The log is the station’s official record. If a ship goes aground, the first question asked is whether the light was showing and when. The time you write here is the answer.',
    stopped: 'A light that has stopped turning shines steady instead of flashing. A navigator can’t tell which light it is, and could take it for another light or a ship. Short of the light going out, this is the worst thing that can happen on a watch.',
    pressureLow: 'As the burner uses oil, the pressure in the tank falls. Less oil reaches the mantle, it cools, and the light goes dim and yellow. A dim light is seen from fewer miles away, and a yellow one looks like a ship’s lamp or a cottage window.',
    baro: 'The keeper’s forecast. What matters is the change: a glass falling hour after hour means weather is coming, and a rock station has to know before the boat can’t land.',
    timing: 'You can’t see your own light from outside, so timing it is how you check that the clockwork is turning at the right speed. Every light has its own pattern, printed in the List of Lights. If the clockwork runs slow, the pattern stretches and the light can be taken for a different one.',
    logEntry: 'Wind and visibility complete the hour’s record. Visibility also tells you how far your light is reaching tonight: in thick fog even the strongest light carries only a short way.',
    allWell: 'The whole job, in one line: the light must show its proper character, bright and correct, from sunset to sunrise without a break. Everything you do on watch serves that.',
    windSoon: 'A full wind lasts a little over half an hour. Winding before it runs down means the lens never slows, so the character never drifts.',
    pumpSoon: 'A few strokes now keep the pressure in the band. Leave it until it drops out of the band and the light has already gone dim.',
    fogStart: 'In fog a ship can pass a mile off and never see the light. Sound carries where light can’t, so once the steamer is lost to view the rock has to announce itself by ear. Skerryvore’s first fog signal, in 1844, was a pair of bells, and they carried poorly. An explosive report carries much further.',
    fogCharge: 'Each report is a fresh charge of tonite, a guncotton explosive. It goes on the jib’s line here and is wound up outside, well clear of the lantern.',
    fogHoist: 'The charge has to be right at the top of the jib, clear of the glass, before it will fire: the firing circuit is only made at the top. At the Bell Rock lighthouse a charge once went off too soon and badly damaged the light room.',
    fogFire: 'A fog signal has its own character, like the light: here, one report every ten minutes. A navigator who hears it and times the gap knows which rock he is near, and that he is too close.',
    fogWait: 'Between reports the rest of the watch goes on. In thinner patches the light may still be seen, so the lamp and the clockwork matter as much as ever.',
    fogSoon: 'The fog is thickening: Tiree has gone already. When the steamer to the south-west disappears too, the fog signal has to start. You can get a charge out of the box and onto the line now.',
  };

  function guideState() {
    const s = sim.s, C_ = C, open4 = s.curtains.filter(Boolean).length;
    const band = `${C_.PRESSURE_BAND_LOW}–${C_.PRESSURE_RED}`;
    const p = Math.round(s.pressure);
    if (s.phase === 'lighting') {
      let step, doTxt, sub = '', why = '', targets = [];
      if (open4 < 4) {
        step = 0; doTxt = `${tap} each <b>curtain</b> to draw it back.`;
        sub = `${open4} of 4 open.`; why = WHY.curtains;
        targets = s.curtains.map((o, i) => (o ? null : 'curtain' + i)).filter(Boolean);
      } else if (!s.lit && s.flood > 0) {
        step = 1; doTxt = `Flooded. <b>Wait for the smoke to clear</b> (${Math.ceil(s.flood)} s).`;
        sub = 'Then preheat again, and this time wait until the cup stops spitting.'; why = WHY.flood;
      } else if (!s.lit && s.vapHeat < 1 && s.spirit !== 'burning') {
        step = 1; why = WHY.preheat;
        if (s.spirit === 'filled') { doTxt = `${tap} the <b>spirit cup</b> under the burner (inside the lens) to light it.`; targets = ['cup']; }
        else { doTxt = `${tap} the blue <b>spirit can</b> on the floor by the pedestal to fill the preheating cup.`; targets = ['can']; if (s.floods) sub = 'Second try. Be patient with the wait this time.'; }
      } else if (!s.lit && s.vapHeat < 1) {
        step = 1;
        const left = Math.max(1, Math.ceil((1 - s.vapHeat) * C_.PREHEAT_READY_SEC));
        doTxt = `<b>Wait</b> while the spirit heats the burner, until it stops spitting (about ${left} s).`;
        if (s.pressure < C_.PRESSURE_BAND_LOW) { sub = `Use the time: ${hold.toLowerCase()} the <b>pump</b> by the brass tank until the gauge reaches the green band (${band}). Now ${p}.`; targets = ['pump']; why = WHY.waitPump; }
        else { sub = 'Pressure is up. Don’t open the valve until the spitting stops.'; why = WHY.wait; }
      } else if (!s.lit && s.pressure < C_.PRESSURE_BAND_LOW && s.valve < 0.95) {
        step = 2; doTxt = `${hold} the <b>pump</b> until the gauge needle is in the green band (${band} lb). Now ${p}.`;
        sub = s.spirit === 'out' ? 'Quickly: the spirit is out and the burner is cooling.' : 'Stop at the red mark. Past it, the safety valve blows off.';
        why = s.spirit === 'out' ? WHY.pumpCooling : WHY.pump;
        targets = ['pump'];
      } else if (!s.lit && s.valve < 0.95) {
        step = 3; doTxt = `${hold} the red <b>valve wheel</b> on the pedestal until it is fully open.`;
        sub = s.spirit === 'out' ? 'Go now, while the burner is still hot.' : 'The burner is hot. The oil will vaporise now.'; targets = ['valve']; why = WHY.valve;
      } else if (!s.lit) {
        step = 3; doTxt = `${tap} the <b>burner</b> in the middle of the lens to light the mantle.`; targets = ['mantle']; why = WHY.mantle;
      } else if (!s.brakeOff) {
        step = 4; doTxt = `${tap} the red <b>brake lever</b> on the clockwork (front of the pedestal) to release it.`; targets = ['brake']; why = WHY.brake;
      } else if (!s.everTurned) {
        step = 4; doTxt = `${hold} the <b>winding handle</b> on the clockwork until the weight marker reaches the top.`;
        sub = 'The lens starts turning once the weight is up.'; targets = ['crank']; why = WHY.wind;
      } else {
        step = 5; doTxt = `${tap} the open <b>log book</b> on the desk to write “Light lit” and the time.`; targets = ['log']; why = WHY.logLit;
      }
      return { head: 'Lighting up', right: `step ${step + 1} of 6`, doTxt, sub, why, targets, steps: step };
    }
    if (s.phase === 'watch') {
      const due = s.hourly;
      const stopped = s.everTurned && s.lensSpeed < 0.3;
      let doTxt, sub = '', why = '', targets = [], urgent = true;
      // Fog signal: what to do next with it, if anything, and when the next report is due
      const F = s.fs, dueIn = s.fogNeed ? sim.fogDueAt() - s.gameMin : Infinity;
      const ready = F.charge && F.hoist >= 1;
      const fogStep = () => {
        if (!F.charge) return [`${tap} the <b>charge box</b> on the floor by the south-east window to put a charge on the line.`, 'fogbox', WHY.fogCharge];
        if (F.hoist < 1) return [`${hold} the <b>winch</b> on the sill until the charge is right at the top of the jib outside.`, 'winch', WHY.fogHoist];
        return [`${tap} the <b>firing key</b> on the window frame.`, 'firekey', WHY.fogFire];
      };
      const fogNote = s.fogNeed && F.sounding ? `Fog signal: next report at ${hhmm(sim.fogDueAt())}${ready ? ', charge is up' : ''}.` : '';
      if (stopped || s.weight <= 0.02) { doTxt = `The clockwork has run down and the lens has stopped. ${hold} the <b>winding handle</b> now.`; targets = ['crank']; why = WHY.stopped; }
      else if (s.pressure < C_.PRESSURE_BAND_LOW) { doTxt = `Pressure has fallen below the green band (now ${p}). ${hold} the <b>pump</b> back up to the red mark.`; targets = ['pump']; why = WHY.pressureLow; }
      else if (s.fogNeed && !F.sounding) {
        const [t, id, w] = fogStep();
        doTxt = `The steamer is lost in the fog. <b>Start the fog signal.</b> ${t}`; targets = [id]; why = F.charge ? w : WHY.fogStart;
        sub = 'Charge from the box → winch it up the jib → firing key.';
      }
      else if (s.fogNeed && (dueIn <= 0 || (!ready && dueIn <= 3))) {
        const [t, id, w] = fogStep();
        doTxt = (dueIn <= 0 ? `Fog signal due${dueIn < -1 ? ` (${Math.round(-dueIn)} min late)` : ''}. ` : `Fog signal due at ${hhmm(sim.fogDueAt())}. Get ready: `) + t;
        targets = [id]; why = w; urgent = dueIn <= 0;
      }
      else if (due) {
        const h = due;
        const items = [[!!h.baro, `${tap} the <b>barometer</b> on the window frame by the desk. Tap the glass, read the needle, and compare it with the brass hand`, 'baro', 'Read the barometer (reading + rising/falling)', WHY.baro],
          [h.char != null, s.stopwatch.held ? (s.stopwatch.running ? `Watch the lens. <b>${tap} again</b> at the next flash.` : `Face the lens. <b>${tap}</b> (or Space) as a panel flashes towards you, then again at the next flash.`) : `Pick up the <b>stopwatch</b> on the desk to time the flashes`, s.stopwatch.held ? 'mantle' : 'stopwatch', 'Time the flashes with the stopwatch', WHY.timing],
          [!!(h.wind && h.vis), `Open the <b>log book</b>, choose wind and visibility, then “Write it up”`, 'log', 'Wind & visibility in the log, then Write it up', WHY.logEntry]];
        const next = items.find(i => !i[0]) || items[2];
        doTxt = `Hourly entry for ${hhmm(h.due)}: ${next[1]}.`;
        sub = items.map(i => (i[0] ? '✓ ' : '◦ ') + i[3]).join('<br>');
        why = next[4];
        targets = [next[2]]; if (next[2] === 'log' && s.stopwatch.held) sub += '<br>(Clicking the book puts the stopwatch down.)';
        if (fogNote) sub += '<br>' + fogNote;
      } else if (s.weight < 0.3) { doTxt = `The weight is getting low. Give the <b>winding handle</b> a good wind.`; targets = ['crank']; urgent = false; why = WHY.windSoon; }
      else if (s.pressure < C_.PRESSURE_BAND_LOW + 4) { doTxt = `Pressure is easing (${p}). A few strokes of the <b>pump</b> will keep her bright.`; targets = ['pump']; urgent = false; why = WHY.pumpSoon; }
      else if (s.fogNeed) { doTxt = `Fog signal sounding. Keep the lamp and clockwork going between reports.`; sub = fogNote; urgent = false; why = WHY.fogWait; }
      else if (sim.fog() >= C_.FOG_PREP_FROM && !F.charge) { doTxt = `Fog coming in. Watch the steamer to the south-west: when she disappears, the fog signal starts.`; sub = `Next log entry at ${hhmm(s.nextHour)}.`; urgent = false; why = WHY.fogSoon; targets = ['fogbox']; }
      else { doTxt = `All well. Keep the pressure in the green band and wind the clockwork every half hour.`; sub = `Next log entry at ${hhmm(s.nextHour)}.`; urgent = false; why = WHY.allWell; }
      if (fogNote && !sub.includes('Fog signal:') && !doTxt.includes('Fog signal')) sub = (sub ? sub + '<br>' : '') + fogNote;
      return { head: 'On watch', right: hhmm(s.gameMin), doTxt, sub, why, targets, meters: true, urgent };
    }
    return null;
  }

  function renderGuide() {
    const show = guideOn && started && !open && !sim.s.ended;
    gBtn.style.display = started && !sim.s.ended && (mobile || !guideOn) ? 'block' : 'none';
    gBtn.textContent = guideOn ? '×' : '?';
    if (!mobile) { gBtn.style.display = 'none'; }
    const g = show ? guideState() : null;
    gEl.classList.toggle('off', !g);
    if (room) room.setGuide(g ? g.targets : []);
    if (!g) { gMark.style.display = gArrow.style.display = 'none'; return; }
    const s = sim.s;
    let html = `<div class="hd"><span>${g.head}</span><span>${g.right}</span></div><div class="do">${g.doTxt}</div>` + (g.sub ? `<div class="sub">${g.sub}</div>` : '') + (g.why ? `<div class="why">${g.why}</div>` : '');
    if (g.steps != null) html += '<ol>' + LIGHT_STEPS.map((t, i) => `<li class="${i < g.steps ? 'done' : i === g.steps ? 'now' : 'todo'}">${t}</li>`).join('') + '</ol>';
    if (g.meters) {
      const pr = Math.min(100, s.pressure), lo = C.PRESSURE_BAND_LOW, hi = C.PRESSURE_RED;
      html += `<div class="meters"><span>Pressure</span><div class="bar"><em style="left:${lo}%;width:${hi - lo}%"></em><i class="${s.pressure < lo ? 'bad' : ''}" style="width:${pr}%"></i></div>
        <span>Clockwork</span><div class="bar"><i class="${s.weight < 0.15 ? 'bad' : ''}" style="width:${Math.round(s.weight * 100)}%"></i></div>`
        + (s.fogNeed && s.fs.sounding ? (() => { const left = Math.max(0, (sim.fogDueAt() - s.gameMin) / C.FOG_SIGNAL_INTERVAL_GAME_MIN); return `<span>Fog signal</span><div class="bar"><i class="${left <= 0 ? 'bad' : ''}" style="width:${left <= 0 ? 100 : Math.round(left * 100)}%"></i></div>`; })() : '')
        + '</div>';
    }
    html += `<div class="keys">${mobile ? 'Drag to look · tap to use · tap the floor to walk · ? hides this guide' : 'Mouse: look · Click: use · WASD: walk · H: hide this guide'}</div>`;
    if (html !== lastGuideHtml) { gEl.innerHTML = html; lastGuideHtml = html; }
    // marker on the target, or an arrow at the screen edge pointing to it
    const tid = g.targets[0];
    const sp = tid && room ? room.screenPos(tid) : null;
    if (!sp) { gMark.style.display = gArrow.style.display = 'none'; return; }
    if (sp.on) {
      gArrow.style.display = 'none'; gMark.style.display = 'block';
      gMark.style.left = sp.x + 'px'; gMark.style.top = sp.y + 'px';
    } else {
      gMark.style.display = 'none'; gArrow.style.display = 'block';
      const cx = sp.w / 2, cy = sp.h / 2; let dx = sp.x - cx, dy = sp.y - cy;
      if (sp.behind && Math.abs(dx) < 1) dx = 1;
      const k = Math.min((cx - (sp.w < 600 ? 62 : 90)) / Math.max(1e-3, Math.abs(dx)), (cy - 40) / Math.max(1e-3, Math.abs(dy)));
      const ang = Math.atan2(dy, dx);
      const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
      const a = arrows[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8];
      const name = tid.startsWith('curtain') ? 'curtain' : NAMES[tid] || tid;
      gArrow.textContent = (dx < 0 ? a + ' ' + name : name + ' ' + a);
      gArrow.style.left = (cx + dx * k) + 'px'; gArrow.style.top = (cy + dy * k) + 'px';
    }
  }

  function update(hovered, locked, freeMouse) {
    renderGuide();
    xhair.classList.toggle('on', !!hovered && hovered.kind !== 'look');
    xhair.style.display = mobile || (freeMouse && !locked) ? 'none' : '';
    if (freeMouse && lockhint.textContent !== 'Drag to look about \u00b7 click to use') lockhint.textContent = 'Drag to look about \u00b7 click to use';
    lockhint.classList.toggle('show', started && !mobile && !locked && !open && !sim.s.ended && (!freeMouse || sim.s.t < 12));
    if (dev) devPanel();
  }

  function devPanel() {
    const s = sim.s;
    const r = (v, n = 2) => (typeof v === 'number' ? v.toFixed(n) : v);
    $('dev').textContent = [
      `DEV  T=+1h  R=restart       ${hhmm(s.gameMin)}  t=${r(s.t, 1)}s  phase=${s.phase}`,
      `curtains   ${s.curtains.map(c => (c ? 'O' : '.')).join('')}`,
      `spirit     ${s.spirit} ${r(s.spiritT, 1)}s  vapHeat=${r(s.vapHeat)}  flood=${r(s.flood, 1)}  soot=${r(s.soot)}`,
      `pressure   ${r(s.pressure, 1)} (band ${C.PRESSURE_BAND_LOW}-${C.PRESSURE_RED})  pumping=${s.pumping}`,
      `valve      ${r(s.valve)}  lit=${s.lit}  mantle=${r(s.mantle)}  bright=${r(sim.brightness())}  yellow=${r(sim.yellowness())}`,
      `clockwork  brakeOff=${s.brakeOff}  weight=${r(s.weight)}  speed=${r(s.lensSpeed, 3)}  period=${r(sim.flashPeriod(), 2)}s`,
      `weather    fog=${r(sim.fog())}  vis=${sim.trueVis()}  wind=${sim.trueWind()}  baro=${r(s.baro)} set=${r(s.baroSet)} trend=${sim.trueTrend()} needle=${r(sim.baroNeedle())}`,
      `hourly     ${s.hourly ? JSON.stringify(s.hourly) : '-'}   next=${hhmm(s.nextHour)}`,
      `stopwatch  held=${s.stopwatch.held} run=${s.stopwatch.running} reading=${s.stopwatch.reading}`,
      `hint       key=${s.hint.key} stuck=${r(s.hint.since, 0)}s  fired=${s.metrics.hints}`,
      `steps      ${Object.entries(s.steps).map(([k, v]) => `${k}:${v == null ? '-' : Math.round(v)}`).join(' ')}`,
      `metrics    lowP=${r(s.metrics.pressureLowGameMin, 1)}m stopped=${r(s.metrics.lensStoppedGameMin, 1)}m slow=${r(s.metrics.lensSlowGameMin, 1)}m floods=${s.metrics.floods}`,
    ].join('\n');
  }

  return {
    say, openNote, openLog, update, close,
    get started() { return started; },
    overlayOpen: () => !!open,
    setSfx: (f) => { sfx = f; },
    attachRoom: (r) => { room = r; },
    get guideOn() { return guideOn; },
  };
}

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
