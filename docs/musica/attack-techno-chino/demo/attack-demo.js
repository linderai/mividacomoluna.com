/* Golpe de Jade — techno chino sintetizado, sin samples.
   Demostración de attack para la lección 01 de música. */
(() => {
  'use strict';

  const BPM = 132;
  const STEP = 60 / BPM / 4;            // duración de una semicorchea
  const BARS = 8;

  const NOTE = {
    D2: 38, F2: 41, G2: 43, A2: 45, C3: 48,
    D3: 50, F3: 53, G3: 55, A3: 57,
    C4: 60, D4: 62, F4: 65, G4: 67, A4: 69,
    C5: 72, D5: 74
  };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------- patrones (16 pasos por compás) ---------- */
  const zh = document.documentElement.lang === "zh-Hans";
  const kickPat = [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0];
  const hatPat  = [0,0,.55,.18, 0,0,.55,.18, 0,0,.55,.18, 0,0,.55,.18];

  const bassPat = [
    '. . D2 . . . D2 . . . D2 . . . F2 .',
    '. . D2 . . . D2 . . . D2 . . . A2 .',
    '. . F2 . . . F2 . . . C3 . . . F2 .',
    '. . C3 . . . C3 . . . G2 . . . C3 .',
    '. . D2 . . . D2 . . . D2 . . . A2 .',
    '. . D2 . . . D2 . . . F2 . . . A2 .',
    '. . . . . . . . . . . . . . . .',
    '. . D2 . . . D2 . . . D2 . . . A2 .'
  ].map(p => p.split(' '));

  const pluckPat = [
    'D4 . F4 . G4 . A4 . C5 . A4 . G4 . F4 .',
    'D4 . F4 . G4 . A4 . D5 . C5 . A4 . G4 .',
    'C5 . A4 . G4 . F4 . G4 . A4 . C5 . D5 .',
    'A4 . C5 . D5 . C5 . A4 . G4 . F4 . D4 .',
    'D4 . F4 . G4 . A4 . C5 . A4 . G4 . F4 .',
    'D5 . C5 . A4 . G4 . F4 . G4 . A4 . C5 .',
    'A4 . G4 . F4 . D4 . F4 . G4 . A4 . C5 .',
    'D4 . F4 . G4 . A4 . C5 . D5 . C5 . A4 .'
  ].map(p => p.split(' '));

  const erhuPat = {
    4: ['A3','C4'],
    5: ['D4','C4'],
    6: ['A3','G3'],
    7: ['F3','D3']
  };

  /* qué capas suenan en cada compás */
  const ARR = [
    { pluck:1, gong:1 },
    { pluck:1, kick:1, hat:1 },
    { pluck:1, kick:1, hat:1, bass:1 },
    { pluck:1, kick:1, hat:1, bass:1 },
    { pluck:1, kick:1, hat:1, bass:1, erhu:1, gong:1 },
    { pluck:1, kick:1, hat:1, bass:1, erhu:1 },
    { pluck:1, hat:1, erhu:1 },
    { pluck:1, kick:1, hat:1, bass:1, erhu:1, gong:1 }
  ];

  /* ---------- estado ---------- */
  let ctx = null, bus = null, master = null, noiseBuf = null;
  let attackMs = 8;
  let solo = 'all';
  let playing = false;
  let timer = null, nextTime = 0, stepIndex = 0;
  let marks = [];

  const $ = id => document.getElementById(id);
  const playBtn = $('play');
  const attackIn = $('attack');
  const attackOut = $('attackOut');
  const hint = $('hint');
  const envC = $('env');
  const barEls = [...document.querySelectorAll('#bars i')];
  const nowEl = $('now');
  const deck = document.querySelector('.deck');

  const attackSec = () => Math.max(0.001, attackMs / 1000);

  /* ---------- audio base ---------- */
  function ensureAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('WebAudio no disponible');
    ctx = new AC();

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12;
    comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;

    master = ctx.createGain(); master.gain.value = 0.8;
    comp.connect(master); master.connect(ctx.destination);
    bus = comp;

    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  function noiseSource() {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    return n;
  }

  /* ---------- voces ---------- */
  function kick(t, vel = 1) {
    const a = attackSec();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.085);
    g.gain.setValueAtTime(0.0001, t);
    if (a > 0.002) g.gain.exponentialRampToValueAtTime(vel, t + a);
    else g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + 0.42);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + a + 0.46);

    const click = Math.max(0, 1 - a / 0.045);
    if (click > 0.02) {
      const n = noiseSource(), hp = ctx.createBiquadFilter(), cg = ctx.createGain();
      hp.type = 'highpass'; hp.frequency.value = 1500;
      cg.gain.setValueAtTime(0.5 * vel * click, t);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
      n.connect(hp).connect(cg).connect(bus);
      n.start(t, Math.random() * 1.4, 0.03);
    }
  }

  function pluck(t, midi, vel = 0.34) {
    const a = attackSec(), f = hz(midi);
    const out = ctx.createGain();
    out.connect(bus);
    const partials = [[1, 1, 0.55], [2, 0.45, 0.30], [3, 0.22, 0.20], [4.02, 0.12, 0.13]];
    for (const [mult, amp, dec] of partials) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * mult;
      og.gain.setValueAtTime(0.0001, t);
      if (a > 0.002) og.gain.exponentialRampToValueAtTime(vel * amp, t + a);
      else og.gain.setValueAtTime(vel * amp, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
      o.connect(og).connect(out);
      o.start(t); o.stop(t + a + dec + 0.02);
    }
    if (a < 0.02) {
      const n = noiseSource();
      const bp = ctx.createBiquadFilter(), ng = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = Math.min(f * 3, 6000); bp.Q.value = 0.8;
      ng.gain.setValueAtTime(vel * 0.2, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.008);
      n.connect(bp).connect(ng).connect(out);
      n.start(t, Math.random(), 0.02);
    }
  }

  function bass(t, midi, vel = 0.5) {
    const a = attackSec(), f = hz(midi);
    const o = ctx.createOscillator(), sub = ctx.createOscillator();
    const subG = ctx.createGain(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    sub.type = 'sine'; sub.frequency.value = f / 2;
    subG.gain.value = 0.6;
    lp.type = 'lowpass'; lp.Q.value = 6;
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + 0.18);
    const hold = 0.10, rel = 0.06;
    g.gain.setValueAtTime(0.0001, t);
    if (a > 0.002) g.gain.exponentialRampToValueAtTime(vel, t + a);
    else g.gain.setValueAtTime(vel, t);
    g.gain.setValueAtTime(vel, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
    o.connect(lp); sub.connect(subG).connect(lp);
    lp.connect(g).connect(bus);
    o.start(t); sub.start(t);
    o.stop(t + a + hold + rel + 0.03);
    sub.stop(t + a + hold + rel + 0.03);
  }

  function erhu(t, midi, dur, vel = 0.13) {
    const f = hz(midi), a = 0.09;
    const lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 2100; lp.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + a);
    g.gain.setValueAtTime(vel, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.95);
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
    lfo.frequency.value = 5.3; lfoG.gain.value = 6;
    lfo.connect(lfoG);
    for (const det of [-5, 5]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      lfoG.connect(o.detune);
      o.connect(lp);
      o.start(t); o.stop(t + dur);
    }
    lp.connect(g).connect(bus);
    lfo.start(t); lfo.stop(t + dur);
  }

  function gong(t, vel = 0.22) {
    const base = 82;
    const parts = [[1, 1, 3.2], [2.76, 0.55, 2.6], [5.4, 0.4, 2.0], [8.93, 0.22, 1.4]];
    for (const [ratio, amp, dec] of parts) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = base * ratio;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vel * amp, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g).connect(bus);
      o.start(t); o.stop(t + dec + 0.02);
    }
  }

  function hat(t, vel) {
    if (!vel) return;
    const n = noiseSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 7800;
    g.gain.setValueAtTime(vel * 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp).connect(g).connect(bus);
    n.start(t, Math.random() * 1.5, 0.08);
  }

  /* ---------- secuenciador ---------- */
  function scheduleStep(i, t) {
    const bar = Math.floor(i / 16) % BARS;
    const s = i % 16;
    const arr = ARR[bar];

    const want = layer => solo === 'all' ? !!arr[layer] : solo === layer;
    const anyKick  = solo === 'all' ? want('kick')  : solo === 'kick';
    const anyPluck = solo === 'all' ? want('pluck') : solo === 'pluck';

    if (anyKick && kickPat[s]) kick(t, 0.95);
    if (anyPluck && pluckPat[bar][s] !== '.') pluck(t, NOTE[pluckPat[bar][s]], 0.34);
    if (want('hat') && hatPat[s]) hat(t, hatPat[s]);
    if (want('bass') && bassPat[bar][s] !== '.') bass(t, NOTE[bassPat[bar][s]], 0.5);

    if (want('gong') && s === 0) gong(t);
    if (want('erhu') && erhuPat[bar] && (s === 0 || s === 8)) {
      const n = erhuPat[bar][s === 0 ? 0 : 1];
      erhu(t, NOTE[n], STEP * 16 * 0.5);
    }

    marks.push({ t, bar, pulse: Boolean(anyKick && kickPat[s]) });
  }

  function scheduler() {
    while (playing && nextTime < ctx.currentTime + 0.12) {
      scheduleStep(stepIndex, nextTime);
      nextTime += STEP;
      stepIndex = (stepIndex + 1) % (BARS * 16);
    }
  }

  function start() {
    ensureAudio();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(0.8, ctx.currentTime);
    playing = true;
    stepIndex = 0;
    marks = [];
    nextTime = ctx.currentTime + 0.06;
    scheduler();
    timer = setInterval(scheduler, 25);
    playBtn.textContent = zh ? '■ 停止' : '■ Parar';
    playBtn.setAttribute('aria-pressed', 'true');
  }

  function stop() {
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    playBtn.textContent = zh ? '▶ 播放' : '▶ Tocar';
    playBtn.setAttribute('aria-pressed', 'false');
  }

  /* seguimiento visual del compás */
  function frame() {
    if (ctx && playing) {
      const now = ctx.currentTime;
      while (marks.length && marks[0].t <= now) {
        const m = marks.shift();
        barEls.forEach((el, k) => el.classList.toggle('on', k === m.bar));
        nowEl.textContent = zh ? '小节 ' + (m.bar + 1) : 'compás ' + (m.bar + 1);
        if (m.pulse) {
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
            deck.animate([{ boxShadow: "0 0 22px #52caff70" }, { boxShadow: "0 0 0 #52caff00" }], 240);
          }
          if (parent !== window) parent.postMessage({ type: "mvcl-attack" }, location.origin);
        }
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---------- envolvente ---------- */
  function drawEnv() {
    const x = envC.getContext('2d');
    const W = envC.width, H = envC.height;
    const pad = 34, base = H - 36, top = 42;
    const total = Math.max(attackMs + 680, 720);
    const sx = t => pad + (t / total) * (W - 2 * pad);
    const a = attackMs, dec = 250, sus = 260, rel = 120;
    const susY = base - (base - top) * 0.38;

    x.clearRect(0, 0, W, H);
    x.strokeStyle = '#201c18'; x.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const gx = pad + i * (W - 2 * pad) / 4;
      x.beginPath(); x.moveTo(gx, 18); x.lineTo(gx, base); x.stroke();
    }
    x.strokeStyle = '#2b2620';
    x.beginPath(); x.moveTo(pad, base); x.lineTo(W - pad, base); x.stroke();

    x.fillStyle = 'rgba(200,50,63,.16)';
    x.beginPath();
    x.moveTo(sx(0), base); x.lineTo(sx(a), top); x.lineTo(sx(a), base);
    x.closePath(); x.fill();

    x.beginPath();
    x.moveTo(sx(0), base);
    x.lineTo(sx(a), top);
    x.lineTo(sx(a + dec), susY);
    x.lineTo(sx(a + dec + sus), susY);
    x.lineTo(sx(a + dec + sus + rel), base);
    x.lineWidth = 2.5; x.strokeStyle = '#d9a441'; x.stroke();

    x.beginPath();
    x.moveTo(sx(0), base); x.lineTo(sx(a), top);
    x.lineWidth = 5; x.strokeStyle = '#c8323f'; x.stroke();

    x.fillStyle = '#efe9e1';
    x.font = '600 13px ui-sans-serif,system-ui,sans-serif';
    x.fillText(zh ? '起音' : 'attack', sx(0) + 8, base - 10);
    x.fillStyle = '#c8323f';
    x.fillText(attackMs + ' ms', Math.min(sx(a) + 8, W - 84), top - 10);
    x.fillStyle = '#9a9187';
    x.font = '12px ui-sans-serif,system-ui,sans-serif';
    x.fillText(zh ? '静音' : 'silencio', pad, base + 24);
    x.fillText(zh ? '时间 →' : 'tiempo →', W - pad - 52, base + 24);
  }

  function updateHint() {
    if (attackMs <= 3) hint.textContent = zh ? '起音几乎瞬时：能清楚听到瞬态的咔哒声。' : 'Ataque casi instantáneo: clic y pegada máxima. El transitorio entra completo.';
    else if (attackMs <= 25) hint.textContent = zh ? '打击清晰：音量在几毫秒内达到峰值。' : 'Golpe definido: el pico llega en milisegundos. Aquí vive la pegada del kick.';
    else if (attackMs <= 90) hint.textContent = zh ? '打击变柔：声音逐渐增强，边缘不再尖锐。' : 'Golpe blando: el sonido crece en vez de aparecer. Pierde filo, gana cuerpo.';
    else hint.textContent = zh ? '峰值出现较晚：听起来像一阵渐强，而不是打击。' : 'Swell: el pico llega tarde. Ya no se siente golpe, se siente oleada.';
  }

  function setAttack(ms) {
    attackMs = Math.max(0, Math.min(300, Math.round(ms)));
    attackIn.value = attackMs;
    attackOut.textContent = attackMs + ' ms';
    updateHint();
    drawEnv();
  }

  /* ---------- eventos ---------- */
  playBtn.addEventListener('click', () => {
    if (playing) stop();
    else { try { start(); } catch (e) { hint.textContent = zh ? '无法启动音频。' : 'No se pudo iniciar el audio: ' + e.message; } }
  });

  attackIn.addEventListener('input', () => setAttack(+attackIn.value));

  document.querySelectorAll('[data-ms]').forEach(b => {
    b.addEventListener('click', () => setAttack(+b.dataset.ms));
  });

  document.querySelectorAll('[data-solo]').forEach(b => {
    b.addEventListener('click', () => {
      solo = b.dataset.solo;
      document.querySelectorAll('[data-solo]').forEach(x => x.classList.toggle('on', x === b));
    });
  });

  setAttack(8);
  requestAnimationFrame(frame);
})();
