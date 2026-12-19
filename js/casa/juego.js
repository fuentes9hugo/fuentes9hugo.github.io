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
const W = crearMundo(scene);

const linterna = new THREE.SpotLight(0xfff2d8, 0, 16, 0.5, 0.6, 1.1);
linterna.position.set(0.15, -0.15, 0); linterna.target.position.set(0, 0, -5);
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
const yo = { p: new THREE.Vector3(0.8, 0, 9), yaw: 0, pitch: 0, quieto: true, camFija: null, luz: false, corre: false, andado: 0, sinPasos: false };
const est = { jugando: false, interior: 0, cielo: 1, luz: {}, zona: 'fuera', conBulto: null };
const FUERZA = { comedor: 7, cocina: 5, pasillo: 4, bano: 3, A: 6, B: 6, C: 6, banoA: 2.5, banoB: 2.5 };
const encender = (...ks) => { for (const k in W.luces) est.luz[k] = ks.includes(k) ? 1 : 0; };
encender('comedor', 'cocina', 'pasillo', 'bano', 'A', 'B', 'banoA', 'banoB');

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
const mirar = (dx, dy, k) => { yo.yaw -= dx * k; yo.pitch = Math.max(-1.45, Math.min(1.45, yo.pitch - dy * k)); };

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
const cambiarMarcos = (etapa, ids = Object.keys(W.marcos)) => ids.forEach(id => pendientes.set(id, W.marcos[id].fotos[etapa]));
const COMENTARIOS = {
  cudillero: 'Aquí había un paisaje. Ahora están Oscar y Hugo. En Cudillero. Todavía no hemos ido a Cudillero.',
  santuario: 'Hugo y Roge, de espaldas, en Covadonga. A Covadonga vamos mañana.',
  espaldas: 'Nos han hecho esta foto por detrás. ¿Quién iba detrás?',
  oviedo: '¿Y ese quién es? El de la niebla. Juraría que antes estaba más lejos.',
  'roge-lago': 'Roge, en un lago. Tan tranquila. Esta foto aún no existe.',
  'oscar-prado': 'Oscar, solo, andando por un prado. No parece que sepa que le están mirando.',
  saludo: 'Están saludando. ¿A quién saludan?',
  carroza: 'Dos tíos en una carroza de calabaza. Esto ya no es terror, es peor.',
  los3: 'Los tres. Sonriendo. Si estamos los tres... ¿quién hace la foto?',
  camara: 'En esta, Roge nos está haciendo una foto a nosotros. Desde dentro del cuadro.',
  cama: 'Somos nosotros haciendo la cama. Esta cama. Hace cinco minutos.',
  'oscar-sidra': 'Oscar, de noche, en la puerta de esta casa. Con sidra. Bueno, esa sí me la creo.',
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
let TU = 'Hugo', OTRO = 'Roge', otro = W.roge; // se deciden en el menú

async function acto1() {
  ambiente(0.5, 0.12, 0);
  yo.luz = false; est.cielo = 1; colocar(1.4, 0, 9.6, 0.12, 0.05);
  W.faros.intensity = 14;
  W.oscar.dePie(-0.6, 0, 1, 0); otro.dePie(1.9, 0, 1.2, 0);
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

  // Los bultos
  let dentro = 0;
  const gritos = [['Oscar', '¡Rápido, rápido!'], [OTRO, TU === 'Roge' ? '¡No te quedes ahí parada!' : '¡No te quedes ahí parado!'], ['Oscar', '¡CORRE! ¡Que he oído algo!']];
  const acB = W.bultos.map(b => {
    const a = accion(b.position.clone().setY(0.5), 'Coger el bulto', () => {
      quitar(a); recogiendo = true; est.conBulto = b;
      cam.add(b); b.position.set(0.42, -0.75, -0.75); b.rotation.set(0, 0.3, 0); sonar('bulto');
      if (!W.puertas.entrada.abierta) { W.puertas.entrada.poner(true, 1.5); sonar('puerta', { pos: P.entrada, vol: 1.3 }); }
      const i = dentro; decir(...gritos[i]);
      if (i === 2) yo.corre = true;
      W.faros.intensity = [8, 3.5, 0.8][i]; if (i === 2) W.faroMat.color.set(0x4a3510);
      est.cielo = [0.85, 0.65, 0.45][i];
      ambiente(0.6 + i * 0.15, 0.12 - i * 0.06, i * 0.1);
      esperar(1.6).then(() => i === 0 ? sonar('oveja', { pos: P.ovejas, vol: 1.4 }) : i === 1 ? sonar('perrolejos', { pos: P.perro, n: 3, cada: 1.1, vol: 3 }) : sonar('burro', { pos: P.burro, vol: 1.8 }));
      objetivo('Mete el bulto en la casa');
    }, { dist: 2.4, cuando: () => !est.conBulto });
    return a;
  });
  while (dentro < 3) {
    await hasta(() => est.conBulto && est.zona === 'comedor' && yo.p.z < -0.9);
    const b = est.conBulto; scene.add(b); b.position.set(1.55, 0, -0.45 - dentro * 0.3); b.rotation.set(0, 1.57, 0);
    est.conBulto = null; dentro++; sonar('bulto', { pos: [1.5, 0, -0.5] });
    if (dentro < 3) objetivo(`Mete las cosas del coche (${dentro}/3)`);
  }
  extras.forEach(quitar); acB.forEach(quitar);
  objetivo('¡Entra y cierra la puerta!');
  await unaVez(W.puertas.entrada.pos, 'CERRAR', { dist: 2.6, cuando: () => est.zona === 'comedor' && yo.p.z < -0.45 });
  W.puertas.entrada.poner(false, 9);
  await esperar(0.12); sonar('portazo', { pos: P.entrada }); puertasCoche = false; yo.corre = false;
  W.faros.intensity = 0; W.faroMat.color.set(0x111111);
  dentroDeCasa();
  for (let i = 0; i < 3; i++) {
    objetivo(`Echa el pestillo (${i}/3)`);
    await unaVez(W.puertas.entrada.pos, ['Echar el pestillo', 'Comprobar el pestillo', 'Comprobarlo otra vez'][i], { dist: 2.6 });
    sonar('pestillo', { pos: P.entrada, vol: 1.3 });
    if (i < 2) await pensar('Cerrada. Vuelve a mirar.', 1.8);
  }
  objetivo(''); await pensar('Cerrada. Cerradísima.', 2);
}

/** Ambiente y personajes una vez cerrada la puerta. */
function dentroDeCasa() {
  W.puertas.entrada.poner(false, 9); est.cielo = 0.55; ambiente(0.22, 0, 0.04);
  W.faros.intensity = 0; W.luzLejana.visible = true;
  W.oscar.dePie(-2.4, 0, -2.9, 0.9); otro.dePie(-0.7, 0, -5, 0.1);
}

async function acto2() {
  const falta = new Set(['comedor', 'cocina', 'bano', 'A', 'B', 'C']);
  const total = falta.size;
  yo.luz = true;
  const marcar = k => {
    if (!falta.delete(k)) return;
    objetivo(`Reconoce la casa (${total - falta.size}/${total})`);
    // A partir de la segunda zona, las fotos empiezan a no ser las de antes
    if (total - falta.size === 2) cambiarMarcos(1, ['comedor', 'tele', 'C', 'rellano1']);
    if (total - falta.size === 4) cambiarMarcos(1, ['rellano2', 'rellano3', 'B']);
  };
  objetivo(`Reconoce la casa (0/${total})`);
  const aVentana = accion([-0.65, 1.5, 0], 'Mirar por la ventana', async () => {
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
    async B() { await esperar(0.8); sonar('puerta', { pos: [1.5, ALTO + 1, -5], vol: 0.7 }); pensar('El armario se abre solo. Puerta mal ajustada. Eso ya lo sabía.'); },
    async C() { ambiente(0.08, 0, 0.22, 1); await hasta(() => est.zona !== 'C'); ambiente(0.22, 0, 0.04); }, // aquí no se dice nada
  };
  while (falta.size) {
    await hasta(() => (falta.has(est.zona) && alEntrar[est.zona]) || !falta.size);
    const z = est.zona;
    if (falta.has(z) && alEntrar[z]) { marcar(z); alEntrar[z](); }
  }
  // Los pasos: Oscar desaparece del comedor cuando no lo estás mirando
  objetivo('Vuelve al comedor');
  await hasta(() => est.zona !== 'comedor' || !aLaVista(W.oscar.g.position, 12));
  W.oscar.g.visible = false;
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
  W.oscar.dePie(-0.7, ALTO, -0.6, 0);
  await caminar(W.oscar, [[-1, -0.55], [-4.4, -0.55], [-4.4, -2.8], [-2.6, -2.9]]);
  mirarme(W.oscar);
  await decir('Oscar', '¿Qué pasa? Estaba en el baño.');
  await esperar(1);
  yo.quieto = true; W.oscar.atento = false; W.oscar.g.rotation.y = 0.6; W.oscar.cab.rotation.y = 0;
  await girarA(-0.65, 1.5, 0);
  await esperar(1); sonar('perro', { pos: [3, 1, 9], n: 2, cada: 0.8, lejos: 0.4, vol: 1.3 }); await oye('ladra el perro', 1.8);
  await esperar(0.6); yo.quieto = false; W.oscar.atento = true; ambiente(0.22, 0, 0.04);
  await pensar('Entonces los pasos de fuera... eran de fuera.');
}

/** Las dos camas juntas en la habitación A. Tú duermes en la verde, la del lado de la puerta. */
function camasJuntas() { W.camas.B.g.rotation.y = Math.PI; W.camas.B.mover(-3.3, -6.48); }
const TUMBADO = ALTO + 0.69;
function dormirTodos(conOscar) {
  // Hugo y Oscar comparten cama; Roge tiene la otra para ella sola
  if (conOscar) { W.oscar.tumbado(-3.3, TUMBADO, TU === 'Hugo' ? -6.75 : -7.6, -1); W.oscar.ojos(false); }
  otro.tumbado(-3.3, TUMBADO, TU === 'Hugo' ? -7.9 : -8.2, -1); otro.ojos(false);
}

async function acto3() {
  await decir(OTRO, OTRO === 'Roge' ? 'Yo sola no duermo.' : 'Yo solo no duermo.', 2); await decir('Oscar', 'Aquí nadie duerme solo.', 2);
  objetivo('Junta las camas: lleva la de la habitación verde a la salmón');
  const ac = accion([-6, ALTO + 0.6, -2.8], 'Arrastrar esta cama', () => pensar('Esta habitación está helada. Esta cama se queda donde está.'), { cuando: () => est.zona === 'C' });
  await unaVez([3.9, ALTO + 0.6, -4.5], 'Arrastrar esta cama', { dist: 2.4, cuando: () => est.zona === 'B' });
  quitar(ac); yo.quieto = true; objetivo('');
  sonar('arrastre'); await negro(true, 0.8); await oye('una cama rascando el suelo', 2.8);
  camasJuntas();
  W.oscar.dePie(-1.5, ALTO, -7.9, -0.6); otro.dePie(-2.2, ALTO, -5.2, -1.6);
  W.puertas.A.yaMismo(true); W.marcos.A.poner(W.marcos.A.fotos[2]); cambiarMarcos(2, ['comedor', 'tele', 'B']);
  colocar(-0.9, ALTO, -6.3, 1.65, -0.12); await negro(false); yo.quieto = false;
  const [x, y] = TU === 'Hugo' ? ['Hugo', 'Oscar'] : ['Oscar', 'Hugo'];
  await decir(x, `${y}, no te pegues.`); await decir(y, 'Tú no me des patadas.');
  if (TU === 'Roge') await pensar('La verde, para mí sola. Menos mal.', 2.4);
  objetivo('Acuéstate');
  await unaVez([-2.6, ALTO + 0.6, -6.5], 'Dormir', { dist: 2.6 });
  objetivo(''); yo.quieto = true; await negro(true, 1);
  await cartel('Nadie fue a por agua solo.', 3);

  // La noche: en la cama, mirando la ventana de atrás, la que da al prado del burro
  dormirTodos(true);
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
  await esperar(0.5); await pensar('Era el burro.', 2.4);
  await negro(true, 1.5); yo.camFija = null; scene.background.set(FONDO); W.lejos.visible = true;
  await cartel('Segundo día: más de lo mismo.', 3.5);
}

async function mensaje(quien, texto, s) {
  $('chat-quien').textContent = quien; $('chat-texto').textContent = texto; $('chat').hidden = false;
  if (s) { await esperar(s); $('chat').hidden = true; }
}

async function acto4() {
  await cartel('Última noche. Oscar se ha puesto malo.', 3.8);
  camasJuntas(); dormirTodos(false); encender(); est.cielo = 0.3; yo.luz = true;
  pendientes.clear(); for (const id in W.marcos) W.marcos[id].poner(W.marcos[id].fotos[2]);
  for (const k of PUERTAS) W.puertas[k].yaMismo(false);
  W.rendija.visible = true;
  W.oscar.tumbado(-6.5, TUMBADO, -2.8, -1); W.oscar.ojos(true); W.oscar.capucha.visible = true; W.oscar.movil.visible = true; W.oscar.brazos[1].rotation.set(-0.9, 0, 0.1);
  colocar(-1.7, ALTO, -6.4, Math.PI, 0);
  yo.sinPasos = true; // en este acto los únicos pasos son los de abajo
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
  for (const [q, t] of [['Oscar', 'No digas nada.'], [TU, '¿Estás durmiendo con la sudadera puesta?'], ['Oscar', 'Con la luz encendida no entra nada.'], [TU, '¿Y los pantalones?'],
    ['Oscar', 'Por si hay que salir corriendo.'], [TU, 'Estás malo, Oscar.'], ['Oscar', 'Estoy malo, no muerto. Y pienso seguir así.']]) { await decir(q, t); await esperar(0.35); }
  await esperar(2.5);

  // El giro
  ambiente(0.06, 0, 0.1, 3);
  await decir('Oscar', `...Oye. Dime que has sido ${TU === 'Roge' ? 'tú la' : 'tú el'} que ha bajado antes a la cocina.`, 5);
  await esperar(0.6); await decir(TU, 'Yo no he bajado.', 2.4);
  ambiente(0, 0, 0, 0.2); await esperar(3);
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
  W.lidia.dePie(-3.42, ALTO, -2.6, -Math.PI / 2); W.lidia.cab.rotation.z = -0.3;
  yo.yaw = haciaYaw(-3.42, -2.6); yo.pitch = -0.08;
  await esperar(0.9); sonar('golpe', { vol: 1.6 }); yo.luz = true; await esperar(0.75);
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
    const abajo = n === 'comedor' || n === 'cocina';
    const toca = abajo ? (dentro || W.puertas.entrada.abierta) && y < 2 : y > 0.8;
    W.luces[n].intensity += ((toca ? est.luz[n] * FUERZA[n] : 0) - W.luces[n].intensity) * k;
    W.bombillas[n].visible = est.luz[n] > 0;
  }
  W.cielo.intensity += (est.cielo - W.cielo.intensity) * Math.min(1, dt * 4);
  linterna.intensity = yo.luz ? 9 : 0;
  audio.nevera(est.zona === 'cocina' ? 0.35 : est.zona === 'comedor' ? 0.06 : 0);
  W.fuego.visible = est.luz.comedor > 0;
}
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
  if (yo.camFija) cam.position.copy(yo.camFija); else cam.position.set(yo.p.x, yo.p.y + 1.6, yo.p.z);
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
    TU = id === 'roge' ? 'Roge' : 'Hugo'; OTRO = id === 'roge' ? 'Hugo' : 'Roge'; otro = id === 'roge' ? W.hugo : W.roge;
    W.hugo.g.visible = W.roge.g.visible = false;
    $('menu').hidden = true; $('hud').hidden = false; est.jugando = true; antes = performance.now();
    partida();
  });
}
$('carga').textContent = '¿Quién eres?';
if (params.has('vel')) window.CASA = { yo, est, W, acciones, usar, cam, scene, colocar, encender, get actual() { return actual; } };
