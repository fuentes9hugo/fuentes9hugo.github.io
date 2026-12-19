/* Sonido de "La casa de la montaña". Grabaciones reales en audio/casa/ (CC0, ver CREDITOS.md), colocadas
   en 3D con auriculares (HRTF). Lo único sintetizado es el zumbido grave de tensión (dron). */
const VARIAS = { madera: 4, cemento: 4, peldano: 4, muleta: 4, oveja: 2, crujido: 2 };
const SUELTOS = ['burro', 'perro', 'perrolejos', 'puerta', 'puertalenta', 'portazo', 'pestillo', 'llaves', 'arrastre', 'golpe', 'latido', 'coche', 'movil', 'interruptor', 'bulto', 'grifo', 'arriba', 'nevera', 'viento', 'grillos'];
const BUCLES = ['viento', 'grillos', 'nevera'];
const ficheros = [...SUELTOS, ...Object.entries(VARIAS).flatMap(([n, k]) => Array.from({ length: k }, (_, i) => n + (i + 1)))];
// Volumen base de cada sonido (todos los archivos están normalizados)
const BASE = { burro: 1.8, oveja: 0.7, perro: 0.7, perrolejos: 1.2, puerta: 0.5, puertalenta: 0.55, portazo: 1, pestillo: 0.6, llaves: 1, arrastre: 0.7, golpe: 0.7, latido: 1, coche: 0.45, movil: 0.5, interruptor: 0.4, bulto: 0.6, grifo: 0.25, arriba: 1.4, madera: 0.4, cemento: 0.3, peldano: 0.55, muleta: 0.6, crujido: 0.5 };

let ctx, master, reverb, dron;
const datos = {}, buf = {}, bucles = {};
const descargas = Promise.all(ficheros.map(async n => {
  try { const r = await fetch(`audio/casa/${n}.mp3`); if (r.ok) datos[n] = await r.arrayBuffer(); } catch { /* sin ese sonido se juega igual */ }
}));

/** Hay que llamarla desde un clic. Se resuelve cuando todo está listo para sonar. */
export async function iniciar() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  master = ctx.createGain(); master.gain.value = 0.9;
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);

  // Eco de habitación
  reverb = ctx.createGain(); reverb.gain.value = 0.05;
  const conv = ctx.createConvolver(), n = ctx.sampleRate * 0.7 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; }
  conv.buffer = ir; reverb.connect(conv).connect(master);

  dron = ctx.createGain(); dron.gain.value = 0;
  for (const f of [41, 43.5, 62]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    o.connect(filtro('lowpass', 130)).connect(dron); o.start();
  }
  dron.connect(master);

  await descargas;
  await Promise.all(Object.keys(datos).map(k => new Promise(ok => {
    ctx.decodeAudioData(datos[k], b => { buf[k] = b; ok(); }, ok); delete datos[k];
  })));
  for (const k of BUCLES) if (buf[k]) bucles[k] = bucle(k);
}
export const pausar = () => ctx && ctx.suspend();
export const seguir = () => ctx && ctx.resume();

function filtro(tipo, f) { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; return b; }

/** Bucle sin corte: cada vuelta entra fundiéndose con el final de la anterior. */
function bucle(k) {
  const g = ctx.createGain(), dur = buf[k].duration, cruce = 1.5; g.gain.value = 0; g.connect(master);
  const vuelta = t => {
    const s = ctx.createBufferSource(), e = ctx.createGain(); s.buffer = buf[k];
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1, t + cruce);
    e.gain.setValueAtTime(1, t + dur - cruce); e.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(e).connect(g); s.start(t); s.onended = () => e.disconnect();
    // reloj del audio: si se pausa, también se pausa el bucle
    const aviso = ctx.createBufferSource(); aviso.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    aviso.connect(ctx.destination); aviso.start(t + dur - cruce - 0.5); aviso.onended = () => vuelta(t + dur - cruce);
  };
  vuelta(ctx.currentTime);
  return g;
}

/** Ambiente de fondo: v = viento, g = grillos, d = dron. t = segundos de transición. */
export function ambiente(v, g, d, t = 1.5) {
  if (!ctx) return;
  const n = ctx.currentTime;
  bucles.viento?.gain.setTargetAtTime(v * 0.4, n, t / 3);
  bucles.grillos?.gain.setTargetAtTime(g, n, t / 3);
  dron.gain.setTargetAtTime(d, n, t / 3);
}
export function nevera(v) { if (ctx) bucles.nevera?.gain.setTargetAtTime(v, ctx.currentTime, 0.3); }

/** Dónde están los oídos del jugador. `dentro` da más eco. */
export function oyente(p, yaw, dentro) {
  if (!ctx) return;
  const l = ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  if (l.positionX) {
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
    l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
  } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  reverb.gain.setTargetAtTime(dentro ? 0.35 : 0.04, ctx.currentTime, 0.2);
}

const ultimo = {};
/** Golpe disonante de los sustos (sintetizado). */
function susto(vol) {
  const t = ctx.currentTime, g = ctx.createGain(), f = filtro('lowpass', 5200);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * vol, t + 0.012); g.gain.setValueAtTime(0.5 * vol, t + 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
  f.connect(g); g.connect(master); g.connect(reverb);
  for (const h of [82, 311, 466, 698, 741, 1108, 1175]) {
    const o = ctx.createOscillator(), k = ctx.createGain(); o.type = 'sawtooth'; k.gain.value = h < 100 ? 0.5 : 0.16;
    o.frequency.setValueAtTime(h * 0.8, t); o.frequency.exponentialRampToValueAtTime(h * 1.06, t + 0.08); o.frequency.linearRampToValueAtTime(h * 0.97, t + 1.8);
    o.connect(k).connect(f); o.start(t); o.stop(t + 1.85);
  }
}

/** Reproduce un sonido. pos: [x,y,z] en el mundo; vol; lejos: 0..1, apagado como tras una pared; rate; n: repeticiones.
    Devuelve una función que lo corta con un fundido corto. */
export function sonar(nombre, { pos, vol = 1, lejos = 0, rate = 1, n = 1, cada = 0.5 } = {}) {
  if (!ctx || ctx.state !== 'running') return () => {};
  if (nombre === 'susto') { susto(vol); return () => {}; }
  const g = ctx.createGain(), fuentes = []; g.gain.value = vol * (BASE[nombre] ?? 0.6);
  let s = g;
  if (lejos) s = s.connect(filtro('lowpass', 2600 - 2200 * lejos));
  if (pos) {
    const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 3; p.rolloffFactor = 0.7;
    if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(...pos);
    s = s.connect(p);
  }
  s.connect(master); s.connect(reverb);
  for (let i = 0; i < n; i++) {
    let k = nombre;
    if (VARIAS[nombre]) { let v; do v = 1 + Math.random() * VARIAS[nombre] | 0; while (v === ultimo[nombre]); ultimo[nombre] = v; k += v; }
    if (!buf[k]) continue;
    const f = ctx.createBufferSource(); f.buffer = buf[k]; f.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    f.connect(g); f.start(ctx.currentTime + i * cada); fuentes.push(f);
  }
  return () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); fuentes.forEach(f => f.stop(ctx.currentTime + 0.25)); };
}
