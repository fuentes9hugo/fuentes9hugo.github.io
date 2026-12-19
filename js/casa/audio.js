/* Sonido de "La casa de la montaña": todo sintetizado con WebAudio, sin archivos. */
let ctx, master, ruidoBuf, viento, grillos, dron;

export function iniciar() {
  if (ctx) { ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);

  ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = ruidoBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // Viento: ruido filtrado con un vaivén lento
  viento = ctx.createGain(); viento.gain.value = 0;
  const vf = filtro('lowpass', 380, 2);
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.value = 0.13; lg.gain.value = 190;
  lfo.connect(lg).connect(vf.frequency); lfo.start();
  ruidoLoop().connect(vf).connect(viento).connect(master);

  // Grillos: tono agudo troceado
  grillos = ctx.createGain(); grillos.gain.value = 0;
  const go = ctx.createOscillator(), gm = ctx.createGain(), sq = ctx.createOscillator(), sg = ctx.createGain();
  go.frequency.value = 4300; gm.gain.value = 0;
  sq.type = 'square'; sq.frequency.value = 13; sg.gain.value = 0.5;
  sq.connect(sg).connect(gm.gain); go.connect(gm).connect(grillos).connect(master);
  go.start(); sq.start();

  // Dron grave
  dron = ctx.createGain(); dron.gain.value = 0;
  for (const f of [41, 43.5, 62]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    o.connect(filtro('lowpass', 130)).connect(dron); o.start();
  }
  dron.connect(master);
}

export const pausar = () => ctx && ctx.suspend();
export const seguir = () => ctx && ctx.resume();

/** Niveles de ambiente: v = viento, g = grillos, d = dron. t = segundos de transición. */
export function ambiente(v, g, d, t = 1.5) {
  if (!ctx) return;
  const n = ctx.currentTime;
  viento.gain.setTargetAtTime(v, n, t / 3);
  grillos.gain.setTargetAtTime(g, n, t / 3);
  dron.gain.setTargetAtTime(d, n, t / 3);
}

function filtro(type, f, q = 1) {
  const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b;
}
function ruidoLoop() {
  const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true; s.start(0, Math.random() * 2); return s;
}
/** Salida con envolvente, paneo y filtro opcional; lo que se conecte aquí suena y se apaga solo. */
function salida(t0, ataque, dur, vol, { pan = 0, lp = 0 } = {}) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let n = g;
  if (lp) n = n.connect(filtro('lowpass', lp));
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); }
  n.connect(master);
  return g;
}
function ruido(t0, dur, vol, tipo, f, q = 1, o = {}) {
  const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true;
  s.connect(filtro(tipo, f, q)).connect(salida(t0, o.ataque || 0.004, dur, vol, o));
  s.start(t0, Math.random() * 2); s.stop(t0 + dur + 0.05);
}
/** Tono que recorre las frecuencias de `fs` a lo largo de `dur`. */
function tono(t0, dur, vol, tipo, fs, o = {}) {
  const s = ctx.createOscillator(); s.type = tipo;
  s.frequency.setValueAtTime(fs[0], t0);
  fs.slice(1).forEach((f, i) => s.frequency.linearRampToValueAtTime(f, t0 + dur * (i + 1) / (fs.length - 1)));
  const out = salida(t0, o.ataque || 0.005, dur, vol, o);
  if (o.bp) s.connect(filtro('bandpass', o.bp, o.q || 2)).connect(out); else s.connect(out);
  s.start(t0); s.stop(t0 + dur + 0.05);
}

const S = {
  ding(t) { tono(t, 0.5, 0.12, 'sine', [1050, 1050]); tono(t + 0.35, 0.6, 0.1, 'sine', [840, 840]); },
  /** lejos: 0 = al lado, 1 = apagado, como si viniera de fuera */
  paso(t, { lejos = 0, pan = 0, vol = 1 } = {}) {
    const lp = lejos ? 420 - 250 * lejos : 1500;
    tono(t, 0.16, 0.5 * vol, 'sine', [95, 45], { pan, lp });
    ruido(t, 0.12, 0.35 * vol, 'lowpass', 600, 1, { pan, lp });
  },
  portazo(t) {
    tono(t, 0.5, 0.9, 'sine', [110, 35]); ruido(t, 0.35, 0.9, 'lowpass', 900);
    ruido(t + 0.06, 0.25, 0.3, 'bandpass', 2200, 3);
  },
  clic(t, { vol = 1, pan = 0 } = {}) {
    ruido(t, 0.04, 1.5 * vol, 'bandpass', 2600, 6, { pan });
    ruido(t + 0.07, 0.06, 1.8 * vol, 'bandpass', 1500, 6, { pan });
  },
  llaves(t, { vol = 1, pan = 0 } = {}) {
    for (let i = 0; i < 5; i++) tono(t + i * 0.07 + Math.random() * 0.03, 0.25, 0.06 * vol, 'triangle', [2600 + Math.random() * 2600, 2500], { pan });
    S.clic(t + 0.5, { vol, pan });
  },
  crujido(t, { dur = 1.2, vol = 1, pan = 0, lp = 0 } = {}) {
    const fs = []; for (let i = 0; i < 9; i++) fs.push(55 + Math.random() * 60 + i * 5);
    tono(t, dur, 0.5 * vol, 'sawtooth', fs, { bp: 850, q: 5, ataque: dur * 0.3, pan, lp });
    tono(t, dur, 0.3 * vol, 'sawtooth', fs.map(f => f * 1.5), { bp: 1500, q: 8, ataque: dur * 0.4, pan, lp });
  },
  arrastre(t) {
    for (let i = 0; i < 3; i++) {
      ruido(t + i * 0.9, 0.8, 0.5, 'bandpass', 320, 2, { ataque: 0.15 });
      tono(t + i * 0.9, 0.8, 0.35, 'sawtooth', [70, 95, 60, 88], { bp: 500, ataque: 0.15 });
    }
  },
  burro(t, { vol = 1, pan = -0.5 } = {}) {
    for (let i = 0; i < 4; i++) {
      tono(t + i * 0.75, 0.32, 0.55 * vol, 'sawtooth', [480, 760, 700], { bp: 1100, pan, ataque: 0.05 });
      tono(t + i * 0.75 + 0.34, 0.4, 0.7 * vol, 'sawtooth', [240, 190, 150], { bp: 700, pan, ataque: 0.04 });
    }
  },
  oveja(t, { vol = 1, pan = 0.6 } = {}) {
    const fs = []; for (let i = 0; i < 18; i++) fs.push(i % 2 ? 330 : 400);
    tono(t, 0.9, 1.1 * vol, 'sawtooth', fs, { bp: 900, pan, ataque: 0.06 });
  },
  perro(t, { vol = 1, pan = 0.7, n = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      tono(t + i * 0.4, 0.17, 0.5 * vol, 'sawtooth', [300, 620, 240], { bp: 800, q: 1, pan, lp: 1500 });
      ruido(t + i * 0.4, 0.12, 0.3 * vol, 'bandpass', 900, 1, { pan, lp: 1500 });
    }
  },
  golpe(t, { vol = 1, pan = 0 } = {}) { tono(t, 0.3, 0.8 * vol, 'sine', [130, 50], { pan }); ruido(t, 0.12, 0.4 * vol, 'lowpass', 700, 1, { pan }); },
  bulto(t) { ruido(t, 0.2, 0.4, 'lowpass', 500); tono(t, 0.15, 0.4, 'sine', [80, 50]); },
  interruptor(t) { ruido(t, 0.03, 0.4, 'bandpass', 3200, 4); },
  latido(t) { tono(t, 0.35, 1, 'sine', [70, 32]); tono(t + 0.28, 0.45, 0.8, 'sine', [60, 28]); },
};

export function sonar(nombre, opciones) {
  if (!ctx || ctx.state !== 'running') return;
  S[nombre](ctx.currentTime + 0.01, opciones);
}
