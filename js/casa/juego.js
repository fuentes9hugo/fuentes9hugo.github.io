/* La casa de la montaña: controles, guion y bucle. Textos y orden de los actos, en "Guion".
   Para probar un acto suelto: casa.html?acto=1..4 */
import * as THREE from 'three';
import { crearMundo, suelo, ALTO } from './mundo.js';
import * as audio from './audio.js';
const { sonar, ambiente } = audio;

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const VEL_TEST = +params.get('vel') || 1; // acelera el reloj del juego, para pruebas

/* ---------- Escena ---------- */
const FONDO = 0x0c1626;
const scene = new THREE.Scene();
scene.background = new THREE.Color(FONDO);
scene.fog = new THREE.FogExp2(FONDO, 0.035);
const cam = new THREE.PerspectiveCamera(72, 1, 0.05, 160);
cam.rotation.order = 'YXZ';
scene.add(cam);
const render = new THREE.WebGLRenderer({ canvas: $('vista'), antialias: false, powerPreference: 'high-performance' });
render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap;
const W = crearMundo(scene);

const linterna = new THREE.SpotLight(0xfff2d8, 0, 16, 0.5, 0.6, 1.1);
linterna.position.set(0.28, -0.22, 0); linterna.target.position.set(0, 0, -5); // algo apartada del ojo: así se ven las sombras
const enfocar = cerca => { linterna.position.set(cerca ? 0.04 : 0.28, cerca ? -0.1 : -0.22, 0); yo.potencia = cerca ? 2.2 : 9; }; // de cerca, apuntar a la cara
linterna.castShadow = true; linterna.shadow.mapSize.set(512, 512); linterna.shadow.camera.near = 0.15; linterna.shadow.bias = -0.002; linterna.shadow.normalBias = 0.03;
cam.add(linterna, linterna.target);

function ajustar() {
  const w = innerWidth, h = innerHeight;
  render.setPixelRatio(Math.min(1, 400 / Math.min(w, h))); // baja resolución a propósito
  render.setSize(w, h, false);
  cam.aspect = w / h;
  cam.fov = w < h ? 88 : 72;
  cam.updateProjectionMatrix();
}
addEventListener('resize', ajustar); ajustar();

/* ---------- Estado ---------- */
const yo = { p: new THREE.Vector3(0.8, 0, 9), yaw: 0, pitch: 0, quieto: true, camFija: null, luz: false, corre: false, andado: 0, sinPasos: false, sinMirar: false, paseo: 0, potencia: 9 };
const est = { jugando: false, interior: 0, cielo: 1, luz: {}, zona: 'fuera', conBulto: null };
const FUERZA = { comedor: 7, cocina: 5, pasillo: 4, bano: 3, A: 6, B: 6, C: 6, banoA: 2.5, banoB: 2.5, tele: 5 };
const encender = (...ks) => { for (const k in W.luces) est.luz[k] = ks.includes(k) ? 1 : 0; };
const CASA = ['comedor', 'cocina', 'pasillo', 'bano', 'A', 'B', 'banoA', 'banoB'];
encender(...CASA);

function zonaDe({ x, y, z }) {
  if (y > ALTO - 0.3) {
    if (z > -1.1 && x < -1) return 'escalera';
    if (x < -3.4 && z > -4.5) return 'C';
    if (x < 0.2) return z < -4.5 ? 'A' : 'rellano';
    if (z > -1.9) return x < 3 ? 'bano' : 'banoB';
    return z < -5.6 ? 'banoA' : 'B';
  }
  if (z > 0) return 'fuera';
  if (y > 0.3) return 'escalera';
  return x > 2 ? 'cocina' : 'comedor';
}

/* ---------- Reloj del guion: todo espera en tiempo de juego, así la pausa lo para todo ---------- */
let reloj = 0, esperas = [];
const hasta = cond => new Promise(res => esperas.push({ cond, res }));
const esperar = s => { const t = reloj + s; return hasta(() => reloj >= t); };
const tareas = new Set();
/** Llama a fn(k) con k de 0 a 1 durante `s` segundos. */
const animar = (s, fn) => { const t0 = reloj; const f = () => fn(Math.min(1, (reloj - t0) / s)); tareas.add(f); return hasta(() => reloj - t0 >= s).then(() => { tareas.delete(f); fn(1); }); };

let subId = 0;
async function decir(quien, texto, dur = 1.5 + texto.length * 0.055) {
  const el = $('subtitulo'), id = ++subId;
  el.className = quien === 'pensar' || quien === 'ruido' ? quien : '';
  el.textContent = texto;
  if (!el.className) { const b = document.createElement('b'); b.textContent = quien + ': '; el.prepend(b); }
  await esperar(dur);
  if (id === subId) el.textContent = '';
}
const pensar = (t, d) => decir('pensar', t, d), oye = (t, d) => decir('ruido', `(${t})`, d);
const objetivo = t => { $('objetivo').textContent = t; };
async function negro(si, s = 0.6) { $('negro').style.transitionDuration = s + 's'; $('negro').style.opacity = si ? 1 : 0; await esperar(s); }
async function cartel(t, s = 3) { $('cartel').textContent = t; await esperar(s); $('cartel').textContent = ''; }
const P = { entrada: [0.5, 1, 0], burro: [-9.5, 3, -3.2], ovejas: [12.5, 0.6, 6], perro: [27, 1, 32], coche: [4.6, 0.8, 10] };
const en = v => [v.x, v.y, v.z];

/* ---------- Interacciones ---------- */
const acciones = [];
function accion(pos, texto, hacer, { dist = 2, cuando = () => true, tol = 0.35 } = {}) {
  const a = { pos: pos.isVector3 ? pos : new THREE.Vector3(...pos), texto, hacer, dist, cuando, tol };
  acciones.push(a); return a;
}
const quitar = a => { const i = acciones.indexOf(a); if (i >= 0) acciones.splice(i, 1); };
const v = new THREE.Vector3(), dir = new THREE.Vector3();
let actual = null;
function buscarAccion() {
  actual = null; let mejor = 1e9;
  if (!yo.quieto) {
    cam.getWorldDirection(dir);
    for (const a of acciones) {
      v.copy(a.pos).sub(cam.position);
      const d = v.length();
      if (d > a.dist || !a.cuando()) continue;
      const ang = v.angleTo(dir);
      // de cerca se perdona más puntería
      if (ang > a.tol + 0.5 / Math.max(d, 0.6)) continue;
      const nota = ang + d * 0.1;
      if (nota < mejor) { mejor = nota; actual = a; }
    }
  }
  const t = actual ? (typeof actual.texto === 'function' ? actual.texto() : actual.texto) : '';
  const aviso = t && (movil ? '✋ ' : '[E] ') + t;
  if ($('aviso').textContent !== aviso) $('aviso').textContent = aviso;
  $('b-usar').classList.toggle('listo', !!actual);
}
const usar = () => { if (est.jugando && actual) { const a = actual; actual = null; a.hacer(); } };
const alternarLuz = () => { if (est.jugando) { yo.luz = !yo.luz; sonar('interruptor'); } };
/** Acción de un solo uso que se puede esperar. */
const unaVez = (pos, texto, op) => new Promise(res => { const a = accion(pos, texto, () => { quitar(a); res(); }, op); });

/* ---------- Controles ---------- */
let movil = matchMedia('(pointer: coarse)').matches;
const modoMovil = () => { movil = true; document.body.classList.add('movil'); $('tactil').hidden = false; };
if (movil) modoMovil();
const teclas = new Set(), joy = { id: null, x: 0, y: 0, x0: 0, y0: 0 };
let mirarId = null, mx = 0, my = 0;
const mirar = (dx, dy, k) => { if (yo.sinMirar) return; yo.yaw -= dx * k; yo.pitch = Math.max(-1.45, Math.min(1.45, yo.pitch - dy * k)); };

addEventListener('keydown', e => {
  if (!est.jugando) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat) {
    if (e.code === 'KeyE') usar();
    if (e.code === 'KeyF') alternarLuz();
    if (e.code === 'KeyP' || e.code === 'Escape') { pausar(); return; }
  }
  teclas.add(e.code);
});
addEventListener('keyup', e => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());

const vista = $('vista');
vista.addEventListener('pointerdown', e => {
  if (!est.jugando) return;
  if (e.pointerType === 'touch') {
    if (!movil) modoMovil();
    if (e.clientX < innerWidth * 0.45 && joy.id === null) Object.assign(joy, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 });
    else if (mirarId === null) { mirarId = e.pointerId; mx = e.clientX; my = e.clientY; }
    vista.setPointerCapture(e.pointerId);
  } else if (document.pointerLockElement === vista) usar();
  else { mirarId = e.pointerId; mx = e.clientX; my = e.clientY; capturarRaton(); }
});
vista.addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) {
    let x = (e.clientX - joy.x0) / 50, y = (e.clientY - joy.y0) / 50; const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    joy.x = x; joy.y = y; $('joy').firstElementChild.style.transform = `translate(${x * 36}px,${y * 36}px)`;
  } else if (e.pointerId === mirarId && document.pointerLockElement !== vista) { mirar(e.clientX - mx, e.clientY - my, 0.0055); mx = e.clientX; my = e.clientY; }
});
const soltar = e => {
  if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; $('joy').firstElementChild.style.transform = ''; }
  if (e.pointerId === mirarId) mirarId = null;
};
vista.addEventListener('pointerup', soltar); vista.addEventListener('pointercancel', soltar);
vista.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('mousemove', e => { if (est.jugando && document.pointerLockElement === vista) mirar(e.movementX, e.movementY, 0.0022); });
$('b-usar').addEventListener('pointerdown', usar);
$('b-luz').addEventListener('pointerdown', alternarLuz);

// Si el navegador no deja capturar el ratón, se puede mirar arrastrando
function capturarRaton() { if (!movil) try { vista.requestPointerLock()?.catch?.(() => {}); } catch { /* arrastrar */ } }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && est.jugando && $('fin').hidden) pausar(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

function pausar() {
  if (!est.jugando || !$('fin').hidden) return;
  est.jugando = false; teclas.clear(); joy.id = mirarId = null; joy.x = joy.y = 0;
  $('joy').firstElementChild.style.transform = '';
  $('pausa').hidden = false; audio.pausar(); document.exitPointerLock?.();
}
$('b-pausa').addEventListener('click', pausar);
$('b-seguir').addEventListener('click', () => { $('pausa').hidden = true; est.jugando = true; audio.seguir(); capturarRaton(); });
$('b-otra').addEventListener('click', () => location.assign('casa.html'));

/* ---------- Movimiento ---------- */
const RADIO = 0.28;
function mover(dt) {
  let f = 0, l = 0;
  if (!yo.quieto) {
    const t = c => teclas.has(c) ? 1 : 0;
    f = t('KeyW') - t('KeyS') - joy.y;
    l = t('KeyD') - t('KeyA') + joy.x;
  }
  // Las flechas giran la cámara: muchos portátiles apagan el touchpad mientras se pulsa una tecla
  const g = c => teclas.has(c) ? 1 : 0, gx = g('ArrowRight') - g('ArrowLeft'), gy = g('ArrowDown') - g('ArrowUp');
  if (gx || gy) mirar(gx * dt, gy * dt * 0.6, 2.2);
  const n = Math.hypot(f, l);
  if (n > 0.05) {
    if (n > 1) { f /= n; l /= n; }
    const corre = yo.corre || teclas.has('ShiftLeft') || teclas.has('ShiftRight');
    const s = (corre ? 4 : 2.5) * dt, sn = Math.sin(yo.yaw), cs = Math.cos(yo.yaw);
    yo.p.x += (-sn * f + cs * l) * s; yo.p.z += (-cs * f - sn * l) * s;
    yo.paseo += s;
    if (!yo.sinPasos && (yo.andado += s) > (corre ? 1.05 : 0.75)) {
      yo.andado = 0;
      sonar(est.zona === 'escalera' ? 'peldano' : yo.p.y > 1 ? 'madera' : 'cemento', { vol: corre ? 0.9 : 0.55 });
    }
  }
  for (let i = 0; i < 2; i++) for (const c of W.muros) {
    if (!c.activo || yo.p.y + 0.3 > c.y1 || yo.p.y + 1.6 < c.y0) continue;
    const cx = Math.max(c.x0, Math.min(yo.p.x, c.x1)), cz = Math.max(c.z0, Math.min(yo.p.z, c.z1));
    const dx = yo.p.x - cx, dz = yo.p.z - cz, d = Math.hypot(dx, dz);
    if (d >= RADIO) continue;
    if (d > 1e-5) { yo.p.x = cx + dx / d * RADIO; yo.p.z = cz + dz / d * RADIO; } else {
      const m = [yo.p.x - c.x0, c.x1 - yo.p.x, yo.p.z - c.z0, c.z1 - yo.p.z], k = m.indexOf(Math.min(...m));
      if (k === 0) yo.p.x = c.x0 - RADIO; else if (k === 1) yo.p.x = c.x1 + RADIO; else if (k === 2) yo.p.z = c.z0 - RADIO; else yo.p.z = c.z1 + RADIO;
    }
  }
  yo.p.y = suelo(yo.p.x, yo.p.z, yo.p.y);
}
const colocar = (x, y, z, yaw, pitch = 0) => { yo.p.set(x, y, z); yo.yaw = yaw; yo.pitch = pitch; };
const haciaYaw = (x, z) => Math.atan2(yo.p.x - x, yo.p.z - z);
/** Gira la cámara suavemente hacia un punto. */
function girarA(x, y, z, s = 1.2) {
  const y0 = yo.yaw, p0 = yo.pitch, c = yo.camFija || cam.position;
  let dy = haciaYaw(x, z) - y0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const p1 = Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z));
  return animar(s, k => { k = k * k * (3 - 2 * k); yo.yaw = y0 + dy * k; yo.pitch = p0 + (p1 - p0) * k; });
}
/** Un personaje camina por una lista de puntos [x, z], con pasos que suenan donde está. */
async function caminar(m, puntos, vel = 1.2) {
  m.atento = false;
  for (const [x, z] of puntos) {
    const a = m.g.position.clone(), d = Math.hypot(x - a.x, z - a.z); let n = 0;
    m.g.rotation.y = Math.atan2(x - a.x, z - a.z);
    await animar(d / vel, k => {
      const px = a.x + (x - a.x) * k, pz = a.z + (z - a.z) * k, y = suelo(px, pz, m.g.position.y);
      m.g.position.set(px, y, pz); m.andar(d * k * 5.5);
      if (d * k > n * 0.55) { n++; sonar(y > 0.05 && y < ALTO - 0.05 ? 'peldano' : 'cemento', { pos: en(m.g.position), vol: 1 }); }
    });
  }
  m.andar(0); m.atento = true;
}
const mirarme = m => { m.g.rotation.y = Math.atan2(yo.p.x - m.g.position.x, yo.p.z - m.g.position.z); };
/** Los que están de pie te siguen con la cabeza. */
function cabezas(dt) {
  for (const m of [W.hugo, W.oscar, W.roge]) {
    if (!m.g.visible || !m.atento) continue;
    let a = Math.atan2(yo.p.x - m.g.position.x, yo.p.z - m.g.position.z) - m.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
    m.cab.rotation.y += (Math.max(-1.1, Math.min(1.1, a)) - m.cab.rotation.y) * Math.min(1, dt * 3);
  }
}

/* ---------- Marcos que cambian cuando no miras ---------- */
const pendientes = new Map(); // id -> foto que toca poner en cuanto no se vea
const aLaVista = (pos, d = 9) => v.copy(pos).sub(cam.position).length() < d && v.angleTo(cam.getWorldDirection(dir)) < 1.15 && Math.abs(pos.y - cam.position.y) < 2;
const cambiarMarco = id => pendientes.set(id, W.marcos[id].fotos[1]);
const COMENTARIOS = {
  espaldas: 'En este cuadro no había nadie. Ahora hay dos personas de espaldas. Y una tiene mi mochila.',
  cama: 'Somos nosotros haciendo la cama. Esta cama. Hace cinco minutos.',
  los3: 'Los tres. Sonriendo. Si estamos los tres... ¿quién hace la foto?',
};
let fijo = null, fijoT = 0;
function marcos(dt) {
  for (const [id, f] of pendientes) if (!aLaVista(W.marcos[id].pos)) { W.marcos[id].poner(f); pendientes.delete(id); }
  if (yo.quieto || $('subtitulo').textContent) return;
  // Si te quedas mirando una foto nueva, la comentas (una vez cada una)
  let m = null;
  for (const id in W.marcos) {
    const k = W.marcos[id], n = k.foto.replace('marcos/', '');
    if (COMENTARIOS[n] && v.copy(k.pos).sub(cam.position).length() < 2.9 && v.angleTo(cam.getWorldDirection(dir)) < 0.3) m = n;
  }
  if (m !== fijo) { fijo = m; fijoT = 0; }
  if (m && (fijoT += dt) > 0.6) { const t = COMENTARIOS[m]; delete COMENTARIOS[m]; fijo = null; pensar(t); }
}

/* ---------- Puertas de arriba: se abren y cierran siempre ---------- */
const PUERTAS = ['bano', 'A', 'B', 'C', 'banoA', 'banoB'];
for (const k of PUERTAS) {
  const p = W.puertas[k];
  accion(p.pos, () => p.abierta ? 'Cerrar' : 'Abrir', () => {
    p.poner(!p.abierta, k === 'C' ? 0.8 : 1.6);
    sonar(k === 'C' && p.abierta ? 'puertalenta' : 'puerta', { pos: en(p.pos), vol: 0.8 });
  }, { cuando: () => Math.abs(yo.p.y - ALTO) < 0.3 });
}

/* =========================================================================
   Guion
   ========================================================================= */
// Reparto, se decide en el menú. `compi` hace de Oscar en las escenas comunes; si juegas con Oscar, es Hugo.
let TU = 'Hugo', OTRO = 'Roge', otro = W.roge, COMPI = 'Oscar', compi = W.oscar;

async function acto1() {
  ambiente(0.5, 0.12, 0);
  yo.luz = false; est.cielo = 1; colocar(1.4, 0, 9.6, 0.12, 0.05);
  W.faros.intensity = 14;
  compi.dePie(-0.6, 0, 1, 0); otro.dePie(1.9, 0, 1.2, 0);
  let puertasCoche = true;
  (async () => { while (puertasCoche) { sonar('coche', { pos: P.coche }); await esperar(1.3); } })();
  await negro(false, 2);
  yo.quieto = false;
  let vistos = 0, recogiendo = false;
  const objMirar = () => { if (!recogiendo) objetivo(`Mira alrededor (${vistos}/5) o coge ya los bultos del coche`); };
  objMirar();
  const extras = [];
  const interes = (pos, texto, op, fn) => {
    const a = accion(pos, texto, () => { quitar(a); vistos++; objMirar(); fn(); }, op); extras.push(a);
  };
  interes([-3.8, 1.2, 13.6], 'Mirar el trastero', { dist: 6, tol: 0.2 }, () => { sonar('puerta', { pos: [-3.8, 1, 13.6], vol: 0.8 }); pensar('Un trastero con la puerta entreabierta. No. Gracias.'); });
  interes([-6.2, 1.6, 4], 'Mirar la terraza', { dist: 9, tol: 0.2 }, () => { sonar('crujido', { pos: [-7, 3, 1] }); pensar('Una terraza con mesa de piedra. Ideal para que te asesinen desayunando.'); });
  interes([-9.5, 4, -3.2], '¿Qué hay ahí arriba?', { dist: 22, tol: 0.1 }, async () => { sonar('burro', { pos: P.burro, vol: 1.6 }); await esperar(5); pensar('...Eso era un burro. Creo.'); });
  interes([12.5, 1, 6], 'Mirar las ovejas', { dist: 13, tol: 0.15 }, async () => {
    sonar('oveja', { pos: P.ovejas, vol: 1.4 }); await esperar(1.8); sonar('perrolejos', { pos: P.perro, vol: 3 }); oye('un perro ladra en la casa de enfrente', 2); await esperar(1); W.luzLejana.visible = false;
    await esperar(1.2); pensar('Se ha apagado la luz de esa casa. Justo ahora. Qué bien.');
  });
  interes(W.puertas.entrada.pos, 'Mirar las llaves', { dist: 2.4 }, async () => {
    sonar('llaves', { pos: P.entrada }); await pensar('Alguien ha dejado las llaves puestas. Eso es peor que no tenerlas.');
  });
  (async () => {
    await pensar('Veinte minutos subiendo una montaña a oscuras. Esto no puede acabar bien.');
    if (!vistos && !recogiendo) await pensar('Esto parece una casa abandonada. En las fotos no lo parecía.');
  })();

  // Los bultos: dos viajes, el segundo corriendo
  let dentro = 0;
  const gritos = [[OTRO, TU === 'Roge' ? '¡No te quedes ahí parada!' : '¡No te quedes ahí parado!'], [COMPI, '¡CORRE! ¡Que he oído algo!']];
  const acB = W.bultos.map(b => {
    const a = accion(b.position.clone().setY(0.5), 'Coger el bulto', () => {
      quitar(a); recogiendo = true; est.conBulto = b;
      cam.add(b); b.position.set(0.42, -0.75, -0.75); b.rotation.set(0, 0.3, 0); sonar('bulto');
      if (!W.puertas.entrada.abierta) { W.puertas.entrada.poner(true, 1.5); sonar('puerta', { pos: P.entrada, vol: 1.3 }); }
      const i = dentro; decir(...gritos[i]);
      if (i) yo.corre = true;
      W.faros.intensity = [7, 0.8][i]; if (i) W.faroMat.color.set(0x4a3510);
      est.cielo = [0.8, 0.45][i];
      ambiente(0.6 + i * 0.3, i ? 0 : 0.08, i * 0.2);
      esperar(1.6).then(() => i === 0 ? sonar('perrolejos', { pos: P.perro, n: 3, cada: 1.1, vol: 3 }) : sonar('burro', { pos: P.burro, vol: 1.8 }));
      objetivo('Mete el bulto en la casa');
    }, { dist: 2.4, cuando: () => !est.conBulto });
    return a;
  });
  while (dentro < 2) {
    await hasta(() => est.conBulto && est.zona === 'comedor' && yo.p.z < -0.9);
    const b = est.conBulto; scene.add(b); b.position.set(1.55, 0, -0.45 - dentro * 0.3); b.rotation.set(0, 1.57, 0);
    est.conBulto = null; dentro++; sonar('bulto', { pos: [1.5, 0, -0.5] });
    if (dentro < 2) objetivo('Queda un bulto en el coche');
  }
  extras.forEach(quitar); acB.forEach(quitar);
  objetivo('¡Entra y cierra la puerta!');
  await unaVez(W.puertas.entrada.pos, 'CERRAR', { dist: 2.6, cuando: () => est.zona === 'comedor' && yo.p.z < -0.45 });
  W.puertas.entrada.poner(false, 9);
  await esperar(0.12); sonar('portazo', { pos: P.entrada }); puertasCoche = false; yo.corre = false;
  W.faros.intensity = 0; W.faroMat.color.set(0x111111);
  dentroDeCasa();
  objetivo('Echa el pestillo');
  await unaVez(W.puertas.entrada.pos, 'Echar el pestillo', { dist: 2.6 });
  sonar('pestillo', { pos: P.entrada, vol: 1.3 });
  objetivo(''); await pensar('Cerrada. Que se queden fuera. Sean quienes sean.', 2.8);
}

/** Ambiente y personajes una vez cerrada la puerta. */
function dentroDeCasa() {
  W.puertas.entrada.poner(false, 9); est.cielo = 0.55; ambiente(0.22, 0, 0.04);
  W.faros.intensity = 0; W.luzLejana.visible = true;
  compi.dePie(-2.4, 0, -2.9, 0.9); otro.dePie(-0.7, 0, -5, 0.1);
}

/** Los pasos, vividos por Oscar: estás en el baño y hay alguien andando al otro lado de la puerta. */
async function pasosOscar() {
  await esperar(3); objetivo('Ve al baño. No aguantas más'); await pensar('Tanto susto me ha dado ganas de ir al baño.', 2.4);
  await unaVez([1.8, ALTO + 0.5, -0.4], 'Usar el baño', { dist: 2.4, cuando: () => est.zona === 'bano' });
  objetivo(''); yo.quieto = true; W.puertas.bano.poner(false); sonar('puerta', { pos: en(W.puertas.bano.pos), vol: 0.7 });
  yo.camFija = new THREE.Vector3(1.8, ALTO + 1.15, -0.45); await girarA(0.2, ALTO + 1.1, -0.65, 1);
  ambiente(0.06, 0, 0.12, 1); await esperar(2.5);
  const callar = sonar('arriba', { pos: [-1.6, ALTO + 0.2, -2.5], lejos: 0.35, vol: 1.5 });
  await esperar(2.5); await oye('pasos en el rellano', 2.6); await esperar(1);
  await pensar('Hugo y Roge están abajo.', 2.4); await esperar(1);
  await decir('Hugo, desde abajo', 'Oscar, ¿estás arriba?', 2.6);
  callar(); ambiente(0, 0, 0, 0.3); await esperar(2.6);
  await pensar('Se han parado. Justo en la puerta.', 2.6); await esperar(1);
  compi.dePie(-2.6, 0, -3, 0.3); otro.dePie(-1.3, 0, -3.6, 0.1);
  yo.camFija = null; yo.p.set(1.2, ALTO, -0.95); yo.quieto = false; ambiente(0.14, 0, 0.08);
  objetivo('Baja con los demás'); await hasta(() => est.zona === 'comedor'); objetivo('');
  await decir('Hugo', '¿Qué hacías andando tanto rato ahí arriba?'); await decir(TU, 'Estaba en el baño. Sentado.', 2.6);
  await esperar(1); yo.quieto = true; await girarA(-0.65, 1.5, 0);
  sonar('perro', { pos: [3, 1, 9], n: 2, cada: 0.8, lejos: 0.4, vol: 1.3 }); await oye('ladra el perro', 1.8);
  yo.quieto = false; ambiente(0.22, 0, 0.04); await pensar('Entonces esos pasos... no eran de ninguno.');
}

async function acto2() {
  const falta = new Set(['comedor', 'cocina', 'bano', 'A', 'C']);
  const total = falta.size;
  yo.luz = true;
  const marcar = k => {
    if (!falta.delete(k)) return;
    objetivo(`Reconoce la casa (${total - falta.size}/${total})`);
    if (total - falta.size === 3) cambiarMarco('rellano2');
  };
  objetivo(`Reconoce la casa (0/${total})`);
  const aVentana = accion([-0.5, 1.5, 0], 'Mirar por la ventana', async () => {
    quitar(aVentana); marcar('comedor'); sonar('perrolejos', { pos: P.perro, n: 2, cada: 1, vol: 2.2, lejos: 0.3 });
    await pensar('Alguien nos vigila. Probablemente un vecino. Probablemente.');
  }, { dist: 2.2, cuando: () => est.zona === 'comedor' });
  let grifo = true;
  (async () => { while (grifo) { if (est.zona === 'cocina') sonar('grifo', { pos: [5.1, 0.9, -5] }); await esperar(1.7); } })();
  const alEntrar = {
    async cocina() { await esperar(1.2); sonar('golpe', { pos: [3.8, 1.4, 0], vol: 1.4 }); oye('golpe seco en la ventana', 1.6); await esperar(1.8); pensar('El viento. Los golpes los da el viento. Es lo que hace.'); },
    async bano() {
      await pensar('Un espejo. No pasa nada. Nunca pasa nada hasta que pasa.');
      await hasta(() => est.zona !== 'bano'); est.luz.bano = 0; sonar('interruptor', { pos: [0.4, ALTO + 1.2, -1] }); await esperar(0.18); est.luz.bano = 1;
    },
    async A() { pensar('Cama hecha y baño propio. Esta es la buena: no hay que salir al rellano.'); },
    async B() { // opcional: no cuenta para el objetivo
      await esperar(0.8); sonar('puerta', { pos: [1.5, ALTO + 1, -5], vol: 0.7 }); pensar('El armario se abre solo. Puerta mal ajustada. Eso ya lo sabía.'); },
    async C() { ambiente(0.08, 0, 0.22, 1); await hasta(() => est.zona !== 'C'); ambiente(0.22, 0, 0.04); }, // aquí no se dice nada
  };
  while (falta.size) {
    await hasta(() => alEntrar[est.zona] || !falta.size);
    const z = est.zona, f = alEntrar[z];
    if (f) { delete alEntrar[z]; marcar(z); f(); }
  }
  if (TU === 'Oscar') { grifo = false; return pasosOscar(); }
  // Los pasos: Oscar desaparece del comedor cuando no lo estás mirando
  objetivo('Vuelve al comedor');
  await hasta(() => est.zona !== 'comedor' || !aLaVista(compi.g.position, 12));
  compi.g.visible = false;
  await esperar(2);
  await hasta(() => est.zona === 'comedor');
  grifo = false; await esperar(1.5); objetivo('');
  ambiente(0.1, 0, 0.1, 1);
  // Grabación real de pasos en el piso de arriba, colocada alta y hacia fuera para que no se sepa de dónde viene
  const callar = sonar('arriba', { pos: [-5.5, 3.4, 1.5], lejos: 0.35, vol: 1.7 });
  await esperar(2.5); await oye('pasos... ¿arriba?', 3); await esperar(2);
  await decir(TU, 'Oscar, ¿estás arriba?', 2.6);
  await esperar(2); callar(); ambiente(0.04, 0, 0.02, 0.5);
  await esperar(2.8);
  compi.dePie(-0.7, ALTO, -0.6, 0);
  await caminar(compi, [[-1, -0.55], [-4.4, -0.55], [-4.4, -2.8], [-2.6, -2.9]]);
  mirarme(compi);
  await decir('Oscar', '¿Qué pasa? Estaba en el baño.');
  await esperar(1);
  yo.quieto = true; compi.atento = false; compi.g.rotation.y = 0.6; compi.cab.rotation.y = 0;
  await girarA(-0.5, 1.5, 0);
  await esperar(1); sonar('perro', { pos: [3, 1, 9], n: 2, cada: 0.8, lejos: 0.4, vol: 1.3 }); await oye('ladra el perro', 1.8);
  await esperar(0.6); yo.quieto = false; compi.atento = true; ambiente(0.22, 0, 0.04);
  await pensar('Entonces los pasos de fuera... eran de fuera.');
}

/** Las dos camas juntas en la habitación A. Tú duermes en la verde, la del lado de la puerta. */
function camasJuntas() { W.camas.B.g.rotation.y = Math.PI; W.camas.B.mover(-3.3, -6.48); }
const TUMBADO = ALTO + 0.69;
function dormirTodos() {
  // Hugo y Oscar comparten cama; Roge tiene la otra para ella sola
  compi.tumbado(-3.3, TUMBADO, TU === 'Roge' ? -7.6 : -6.75, -1); compi.ojos(false);
  otro.tumbado(-3.3, TUMBADO, TU === 'Roge' ? -8.2 : -7.9, -1); otro.ojos(false);
}

/** Cena, peli y apagón. El susto es el burro. */
async function apagon() {
  yo.quieto = true; await negro(true, 1); await cartel(`Para relajarnos, pusimos una peli. ${TU === 'Oscar' ? 'La elegiste tú' : 'La eligió Oscar'}. Era de miedo.`, 4);
  compi.sentado(-1.85, -5.35, 0.9); otro.sentado(-4.35, -4.6, 1.75);
  encender('tele'); W.pantalla.visible = true; yo.luz = false; est.cielo = 0.3;
  yo.p.set(-0.9, 0, -2.9); yo.camFija = new THREE.Vector3(-0.9, 1.35, -2.9); yo.yaw = haciaYaw(1.05, -6.5); yo.pitch = -0.04;
  let peli = true;
  (async () => { while (peli) { est.luz.tele = 0.5 + Math.random() * 0.8; W.pantalla.material.color.setHSL(0.58, 0.35, 0.35 + est.luz.tele * 0.3); await esperar(0.12 + Math.random() * 0.5); } })();
  await negro(false, 1); await esperar(1.2);
  await decir(OTRO, '¿Por qué vemos esto? ¿AQUÍ?'); await decir('Oscar', 'Relajaos, que es una peli.'); await esperar(1);
  peli = false; await esperar(0.55); sonar('interruptor', { vol: 2 }); encender(); W.pantalla.visible = false; ambiente(0.05, 0, 0.12, 0.3); est.cielo = 0.22;
  await esperar(1.6); await oye('silencio. Ni la nevera', 2.2);
  await decir('Oscar', 'Yo no he tocado nada.', 2); await decir(OTRO, TU === 'Oscar' ? 'Ve tú, que la peli es tuya.' : TU === 'Roge' ? 'Ve tú, que eres la valiente.' : 'Ve tú, que eres el valiente.', 2.2);
  yo.camFija = null; yo.quieto = false; yo.luz = true;
  objetivo('Sube los plomos: la caja está junto a la puerta de entrada');
  hasta(() => yo.p.z > -2.2).then(() => sonar('crujido', { pos: [-4, 3, -3], vol: 1.2 }));
  await unaVez([1.86, 1.62, -0.67], 'Subir los plomos', { dist: 2.1, cuando: () => est.zona === 'comedor' });
  objetivo(''); yo.quieto = true; sonar('interruptor', { pos: [1.86, 1.6, -0.67], vol: 2.2 }); encender(...CASA); est.cielo = 0.55;
  await esperar(0.9); ambiente(0, 0, 0, 0.1);
  sonar('golpe', { pos: [-0.5, 1.5, 0.1], vol: 1.6 }); await esperar(0.55);
  const a = yo.p.clone(); yo.sinMirar = true;
  await Promise.all([girarA(-0.5, 1.5, 0.1, 0.55), animar(0.55, k => { yo.p.x = a.x + (-0.45 - a.x) * k; yo.p.z = a.z + (-1.35 - a.z) * k; })]);
  await girarA(-0.5, 1.5, 0.1, 0.2); await esperar(0.6);
  W.susto.visible = true; sonar('susto'); sonar('burro', { pos: [-0.5, 1.5, 0.3], vol: 1 });
  await animar(0.09, k => { W.susto.position.z = 0.95 - 0.6 * k; });
  await animar(2.2, k => { W.susto.rotation.z = Math.sin(k * 22) * 0.09 * (1 - k); W.susto.position.y = 1.42 + Math.abs(Math.sin(k * 14)) * 0.05; });
  await pensar('El burro. Era. El. Burro.', 2.4);
  await animar(0.5, k => { W.susto.position.z = 0.35 + k; W.susto.position.y = 1.42 - k * 1.2; }); W.susto.visible = false;
  yo.sinMirar = false; yo.quieto = false; ambiente(0.22, 0, 0.04);
  compi.dePie(-1.4, 0, -4.4, 0.4); otro.dePie(-3.1, 0, -3.3, 0.8);
  await decir('Oscar', 'He gritado yo, ¿no? He sido yo.', 2.6);
}

async function acto3() {
  await apagon();
  await decir(OTRO, OTRO === 'Roge' ? 'Yo sola no duermo.' : 'Yo solo no duermo.', 2); await decir('Oscar', 'Aquí nadie duerme solo.', 2);
  objetivo('Junta las camas: lleva la de la habitación verde a la salmón');
  const ac = accion([-6, ALTO + 0.6, -2.8], 'Arrastrar esta cama', () => pensar('Esta habitación está helada. Esta cama se queda donde está.'), { cuando: () => est.zona === 'C' });
  await unaVez([3.9, ALTO + 0.6, -4.5], 'Arrastrar esta cama', { dist: 2.4, cuando: () => est.zona === 'B' });
  quitar(ac); yo.quieto = true; objetivo('');
  sonar('arrastre'); await negro(true, 0.8); await oye('una cama rascando el suelo', 2.8);
  camasJuntas();
  compi.dePie(-1.5, ALTO, -7.9, -0.6); otro.dePie(-2.2, ALTO, -5.2, -1.6);
  W.puertas.A.yaMismo(true); W.marcos.A.poner(W.marcos.A.fotos[1]);
  colocar(-0.9, ALTO, -6.3, 1.65, -0.12); await negro(false); yo.quieto = false;
  const [x, y] = TU === 'Roge' ? ['Oscar', 'Hugo'] : ['Hugo', 'Oscar'];
  await decir(x, `${y}, no te pegues.`); await decir(y, 'Tú no me des patadas.');
  if (TU === 'Roge') await pensar('La verde, para mí sola. Menos mal.', 2.4);
  objetivo('Acuéstate');
  await unaVez([-2.6, ALTO + 0.6, -6.5], 'Dormir', { dist: 2.6 });
  objetivo(''); yo.quieto = true; await negro(true, 1);

  // La noche: en la cama, mirando la ventana de atrás, la que da al prado del burro
  dormirTodos();
  encender(); yo.luz = false; est.cielo = 0.4; scene.background.set(0x2c456e); W.lejos.visible = false; // cielo limpio para que se vea la sombra
  W.puertas.A.yaMismo(false); sonar('interruptor');
  yo.p.set(-3.9, ALTO, -6.3); yo.camFija = new THREE.Vector3(-3.9, ALTO + 1.15, -6.3);
  yo.yaw = haciaYaw(-1.6, -8.8); yo.pitch = 0.08;
  ambiente(0.3, 0.06, 0.03); await negro(false, 1.5);
  await esperar(1); sonar('burro', { pos: [-8, 3, -18], vol: 1.5, lejos: 0.35 }); await oye('se oye un burro', 3); await esperar(3);
  sonar('oveja', { pos: [10, 1, 4], vol: 1.6, lejos: 0.3 }); await esperar(1.3); sonar('oveja', { pos: [12, 1, 2], vol: 1.4, lejos: 0.3 }); await oye('se oyen ovejas', 2.4);
  sonar('perrolejos', { pos: [20, 1, 20], n: 3, cada: 1.1, vol: 2.5 }); await oye('ladra un perro', 3);
  sonar('crujido', { pos: [-2, ALTO + 3.5, -7], vol: 1.4 }); await oye('algo cruje en el tejado', 2.6);
  await esperar(1);
  W.sombra.visible = true; ambiente(0.04, 0, 0.3, 0.5);
  let pisa = 0;
  await animar(5, k => { W.sombra.position.set(-5.5 + k * 8.5, 2.5, -10); if (k * 8 > pisa) { pisa++; sonar('cemento', { pos: en(W.sombra.position), lejos: 0.5, vol: 1.6 }); } });
  W.sombra.visible = false; ambiente(0.22, 0.06, 0.02);
  await esperar(0.5); await pensar('Era el burro. Otra vez.', 2.4);
  await esperar(2.2); ambiente(0.05, 0, 0, 0.3); await esperar(1.6);
  if (TU === 'Oscar') { await pensar('Tengo que ir al baño. Solo no voy. Voy a despertar a Hugo.', 3); await esperar(0.8); }
  // Una cara a un palmo de la tuya
  yo.sinMirar = true; yo.pitch = 0;
  const c = yo.camFija, dx = -Math.sin(yo.yaw), dz = -Math.cos(yo.yaw);
  compi.ojos(true); compi.dePie(c.x + dx * 0.62, c.y - 1.71, c.z + dz * 0.62, Math.atan2(-dx, -dz)); compi.atento = false; compi.cab.rotation.z = 0.12;
  enfocar(true); yo.luz = true; sonar('susto', { vol: 0.9 }); await esperar(1.3);
  if (TU === 'Oscar') { await decir('Hugo', '¿Tú tampoco puedes dormir?', 2); await decir(TU, 'AHORA YA NO, HUGO.', 2); } else {
    await decir('Oscar', TU === 'Roge' ? '¿Estás despierta?' : '¿Estás despierto?', 2); await decir(TU, 'AHORA SÍ, OSCAR.', 2);
  }
  await decir('Oscar', 'Tengo que ir al baño. Acompáñame.', 2.4);
  await negro(true, 0.6); yo.luz = false; enfocar(false); yo.sinMirar = false; compi.g.visible = false;
  await cartel('Fuimos los tres.', 2.6);
   yo.camFija = null; scene.background.set(FONDO); W.lejos.visible = true;
  await cartel('Segundo día: más de lo mismo.', 3.5);
}

async function mensaje(quien, texto, s) {
  $('chat-quien').textContent = quien; $('chat-texto').textContent = texto; $('chat').hidden = false;
  if (s) { await esperar(s); $('chat').hidden = true; }
}

/** Última noche con Hugo o Roge: vas a ver a Oscar. */
async function irAVerle() {
  W.rendija.visible = true; colocar(-1.7, ALTO, -6.4, Math.PI, 0);
  ambiente(0.15, 0, 0.05); await negro(false, 2); yo.quieto = false;
  objetivo('Ver cómo está Oscar');
  await pensar('Oscar no está en la cama. Y la casa, demasiado callada.');
  await hasta(() => W.puertas.C.abierta);
  objetivo(''); W.rendija.visible = false; est.luz.C = 1; yo.quieto = true;
  const a = yo.p.clone();
  await esperar(1.6);
  await Promise.all([animar(1.8, k => { yo.p.x = a.x + (-4.55 - a.x) * k; yo.p.z = a.z + (-2.65 - a.z) * k; }), girarA(-7.2, ALTO + 0.8, -2.8, 1.8)]);
  await girarA(-7.2, ALTO + 0.8, -2.8, 0.5);
  await esperar(1);
  await animar(2.2, k => { W.oscar.cab.rotation.x = 1.05 * k; }); // levanta la cabeza hacia ti, despacio
  await esperar(0.5);
}

/** Última noche con Oscar: estás en la cama, con la sudadera puesta, y alguien viene por el rellano. */
async function enLaCama() {
  W.oscar.cab.visible = false; W.oscar.brazos[1].rotation.set(-0.35, 0, 0.1); // se ve tu propio cuerpo tumbado
  est.luz.C = 1; yo.luz = false; yo.p.set(-7.2, ALTO, -2.8); yo.camFija = new THREE.Vector3(-7.25, ALTO + 1.2, -2.8);
  yo.yaw = haciaYaw(-3.4, -2.6); yo.pitch = -0.12; ambiente(0.15, 0, 0.05); await negro(false, 2);
  await pensar('Sudadera puesta. Pantalones puestos. Luz encendida.', 3); await pensar('Con la luz encendida no entra nada.', 2.6); await esperar(1.4);
  ambiente(0.04, 0, 0.14, 1); W.hugo.dePie(-3.05, ALTO, -2.6, -Math.PI / 2); W.hugo.ojos(true);
  for (let i = 0; i < 6; i++) { sonar('madera', { pos: [-1.6 - i * 0.25, ALTO, -4.6 + i * 0.36], lejos: 0.3, vol: 2 }); if (i === 1) oye('pasos en el rellano', 2.6); await esperar(0.95); }
  await esperar(1.4); await pensar('Se ha parado delante.', 2); await esperar(0.8);
  W.puertas.C.poner(true, 0.5); sonar('puertalenta', { pos: en(W.puertas.C.pos) });
  await girarA(-3.1, ALTO + 1.4, -2.6, 1.5); await esperar(2.6);
}

async function acto4() {
  const soyOscar = TU === 'Oscar', VISITA = soyOscar ? 'Hugo' : TU;
  await cartel(soyOscar ? 'Última noche. Estás malo. Te has ido a dormir solo, para no contagiar a nadie.' : 'Última noche. Oscar se ha puesto malo.', 4);
  camasJuntas(); encender(); est.cielo = 0.3; yo.luz = true;
  otro.tumbado(-3.3, TUMBADO, TU === 'Roge' ? -8.2 : -7.9, -1); otro.ojos(false);
  W.marcos.rellano1.poner(W.marcos.rellano1.fotos[1]);
  for (const k of PUERTAS) W.puertas[k].yaMismo(false);
  W.oscar.tumbado(-6.5, TUMBADO, -2.8, -1); W.oscar.ojos(true); W.oscar.capucha.visible = true; W.oscar.movil.visible = true; W.oscar.brazos[1].rotation.set(-0.9, 0, 0.1);
  yo.sinPasos = true; // en este acto los únicos pasos son los de los demás
  await (soyOscar ? enLaCama() : irAVerle());
  for (const [q, t] of [['Oscar', 'No digas nada.'], [VISITA, '¿Estás durmiendo con la sudadera puesta?'], ['Oscar', 'Con la luz encendida no entra nada.'], [VISITA, '¿Y los pantalones?'],
    ['Oscar', 'Por si hay que salir corriendo.'], [VISITA, 'Estás malo, Oscar.'], ['Oscar', 'Estoy malo, no muerto. Y pienso seguir así.']]) { await decir(q, t); await esperar(0.35); }
  await esperar(2.5);

  // El giro
  ambiente(0.06, 0, 0.1, 3);
  await decir('Oscar', `...Oye. Dime que has sido ${TU === 'Roge' ? 'tú la' : 'tú el'} que ha bajado antes a la cocina.`, 5);
  await esperar(0.6); await decir(VISITA, 'Yo no he bajado.', 2.4);
  ambiente(0, 0, 0, 0.2); await esperar(3);
  if (soyOscar) { await caminar(W.hugo, [[-4.5, -2.5], [-4.7, -1.65]], 0.9); W.hugo.g.rotation.y = Math.PI / 2; W.hugo.atento = false; } // se aparta de la puerta
  sonar('llaves', { pos: P.entrada, lejos: 0.15, vol: 1.6 }); await oye('las llaves de la entrada', 3);
  sonar('pestillo', { pos: P.entrada, lejos: 0.15, vol: 2 }); await esperar(1.2);
  W.puertas.entrada.poner(true, 0.25); sonar('puertalenta', { pos: P.entrada, lejos: 0.25, vol: 1.8 }); await oye('la puerta se abre. Despacio', 4); await esperar(3.4);
  // Paso... muleta. Paso... muleta
  const cojear = async (pos, lejos, vol) => { sonar(pos[1] > 0.2 ? 'peldano' : 'cemento', { pos, lejos, vol: vol * 1.6 }); await esperar(0.55); sonar('muleta', { pos, lejos, vol }); await esperar(0.95); };
  for (let i = 0; i < 4; i++) { if (i === 1) oye('un paso... y un golpe. Un paso... y un golpe', 4); await cojear([0.3 - i * 1.1, 0.1, -1.2 - i * 0.4], 0.2, 1.3); }
  await decir('Oscar', '...Eso es una muleta.', 2.4);
  await esperar(0.8);
  sonar('movil', { pos: [-6.2, ALTO + 0.8, -2.6], n: 2, cada: 0.7, vol: 1.6 }); await esperar(0.8);
  await mensaje('Lidia 🩼', '¿Qué tal la casa? Yo aquí en el sofá, con la pata en alto. Mandad fotos 😘', 6);
  await esperar(0.8); await decir('Oscar', 'Lidia está en su casa.', 2.2);
  for (const p of [[-4.4, 0.6, -1.4], [-3.4, 1.2, -0.5], [-2.4, 1.9, -0.5]]) await cojear(p, 0.05, 1.5);
  W.luces.C.intensity = 0; est.luz.C = 0; sonar('interruptor'); await esperar(0.15); est.luz.C = 1; await esperar(0.5);
  await decir('Oscar', '...No apagues la luz.', 2.4);
  await cojear([-1.3, 2.7, -0.5], 0, 1.7);

  // Está en el rellano
  W.lidia.dePie(-1.25, ALTO, -2.25, -Math.PI / 2 + 0.1); W.lidia.cab.rotation.z = 0.38;
  yo.luz = true; await girarA(-1.25, ALTO + 1.45, -2.25, 2.6);
  ambiente(0, 0, 0.35, 2); await esperar(1.6);
  await decir('¿Lidia?', '¿Me habéis echado de menos?', 3.4);
  await esperar(0.6); await pensar('El esguince... era en el otro pie.', 3);
  await esperar(0.5);
  sonar('interruptor'); encender(); yo.luz = false; est.cielo = 0; W.cielo.intensity = 0; $('subtitulo').textContent = '';
  await esperar(1.1); sonar('muleta', { pos: [-3.5, ALTO, -2.6], vol: 1.6 });
  // A Oscar se le planta a los pies de la cama. Y Hugo ya no está
  const lx = soyOscar ? -5.7 : -3.42, lz = soyOscar ? -2.75 : -2.6;
  if (soyOscar) W.hugo.g.visible = false;
  W.lidia.dePie(lx, ALTO, lz, -Math.PI / 2); W.lidia.cab.rotation.z = -0.3;
  yo.yaw = haciaYaw(lx, lz); yo.pitch = soyOscar ? 0.12 : -0.08;
  await esperar(0.9); enfocar(true); yo.potencia = 4; sonar('susto'); yo.luz = true; await esperar(0.75);
  yo.luz = false; $('hud').hidden = true; ambiente(0, 0, 0, 0.1);
  await negro(true, 0.05); await esperar(1.6); sonar('latido'); await esperar(3);
  await cartel('CONTINUARÁ...', 4);
  $('fin').hidden = false; document.exitPointerLock?.(); await esperar(3.5);
  sonar('movil', { n: 2, cada: 0.7 });
  await mensaje('Lidia 🩼', 'Oye, en la foto que habéis mandado... ¿quién es la que sale detrás?');
  await esperar(2); est.jugando = false;
}

async function partida() {
  const desde = Math.min(4, Math.max(1, +params.get('acto') || 1));
  if (desde <= 1) await acto1(); else dentroDeCasa();
  if (desde <= 2) { if (desde === 2) { colocar(0.5, 0, -1.4, 0); await negro(false); yo.quieto = false; } await acto2(); }
  if (desde <= 3) { if (desde === 3) { colocar(0.5, 0, -1.4, 0); yo.luz = true; await negro(false); yo.quieto = false; } await acto3(); }
  await acto4();
}

/* ---------- Bucle ---------- */
function luces(dt) {
  const k = Math.min(1, dt * 14), y = yo.p.y, dentro = est.zona !== 'fuera';
  for (const n in W.luces) {
    const abajo = n === 'comedor' || n === 'cocina' || n === 'tele';
    const toca = abajo ? (dentro || W.puertas.entrada.abierta) && y < 2 : y > 0.8;
    W.luces[n].intensity += ((toca ? est.luz[n] * FUERZA[n] : 0) - W.luces[n].intensity) * k;
    if (W.bombillas[n]) W.bombillas[n].visible = est.luz[n] > 0;
  }
  W.cielo.intensity += (est.cielo - W.cielo.intensity) * Math.min(1, dt * 4);
  linterna.intensity = yo.luz ? yo.potencia : 0;
  audio.nevera(!est.luz.cocina ? 0 : est.zona === 'cocina' ? 0.35 : est.zona === 'comedor' ? 0.06 : 0);
  W.fuego.visible = est.luz.comedor > 0;
}
const BALANCEO = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.022;
let antes = 0;
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const real = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
  if (est.jugando) {
    const dt = real * VEL_TEST;
    reloj += dt;
    for (const f of [...tareas]) f();
    const listos = esperas.filter(e => e.cond()); // se resuelven fuera del filtro para no perder las nuevas
    if (listos.length) { esperas = esperas.filter(e => !listos.includes(e)); listos.forEach(e => e.res()); }
    mover(real);
    est.zona = zonaDe(yo.p);
    for (const n in W.puertas) W.puertas[n].update(dt);
    luces(dt); cabezas(dt); marcos(dt);
    audio.oyente(cam.position, yo.yaw, est.zona !== 'fuera');
  }
  if (yo.camFija) cam.position.copy(yo.camFija); else cam.position.set(yo.p.x, yo.p.y + 1.6 + Math.sin(yo.paseo * 8.4) * BALANCEO, yo.p.z);
  cam.rotation.set(yo.pitch, yo.yaw, 0);
  cam.updateMatrixWorld();
  if (est.jugando) buscarAccion();
  render.render(scene, cam);
}
requestAnimationFrame(cuadro);

// Elegir personaje empieza la partida
for (const b of document.querySelectorAll('.elige')) {
  b.disabled = false;
  b.addEventListener('click', async () => {
    const id = b.dataset.quien; capturarRaton();
    document.querySelectorAll('.elige').forEach(x => { x.disabled = true; });
    $('carga').textContent = 'Subiendo la montaña…';
    await audio.iniciar();
    TU = { hugo: 'Hugo', roge: 'Roge', oscar: 'Oscar' }[id];
    if (TU === 'Roge') { OTRO = 'Hugo'; otro = W.hugo; }
    if (TU === 'Oscar') { COMPI = 'Hugo'; compi = W.hugo; COMENTARIOS.espaldas = 'En este cuadro no había nadie. Ahora están Hugo y Roge, de espaldas. Pero si están abajo.'; }
    W.hugo.g.visible = W.roge.g.visible = W.oscar.g.visible = false;
    $('menu').hidden = true; $('hud').hidden = false; est.jugando = true; antes = performance.now();
    partida();
  });
}
$('carga').textContent = '¿Quién eres?';
if (params.has('vel')) window.CASA = { render, yo, est, W, acciones, usar, cam, scene, colocar, encender, get actual() { return actual; } };
