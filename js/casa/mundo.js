/* La casa y su exterior, con cajas y planos. Metros. La fachada mira a +z; x crece hacia la derecha
   según se mira la casa. Planta baja en y=0, planta alta en y=ALTO. */
import * as THREE from 'three';

export const ALTO = 2.8;
const TECHO = 5.4, G = 0.16;
export const ESCALERA = { x0: -5, x1: -3.8, z0: -5.2, z1: -1.2 };

/** Altura del suelo. `y` es la altura actual, para saber en qué planta estamos. */
export function suelo(x, z, y) {
  const e = ESCALERA;
  if (x > e.x0 && x < e.x1 && z > e.z0 && z < e.z1) return ALTO * (e.z1 - z) / (e.z1 - e.z0);
  return y > ALTO / 2 ? ALTO : 0;
}

/* ---------- Texturas ---------- */
const azar = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
function retro(t) {
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  return t;
}
function lienzo(w, h, pintar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); pintar(g, w, h);
  return retro(new THREE.CanvasTexture(c));
}
function motas(g, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = azar() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    g.fillRect(azar() * w | 0, azar() * h | 0, 1 + azar() * 2, 1 + azar() * 2);
  }
}
const liso = (color, a = 0.06) => lienzo(64, 64, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); motas(g, w, h, 500, a); });
const cuadricula = (color, junta, n) => lienzo(64, 64, (g, w, h) => {
  g.fillStyle = junta; g.fillRect(0, 0, w, h);
  const p = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = color; g.fillRect(i * p + 1, j * p + 1, p - 1, p - 1);
    g.fillStyle = `rgba(0,0,0,${azar() * 0.18})`; g.fillRect(i * p + 1, j * p + 1, p - 1, p - 1);
  }
  motas(g, w, h, 200, 0.05);
});
const tablas = color => lienzo(64, 64, (g, w, h) => {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) {
    g.fillStyle = `rgba(0,0,0,${azar() * 0.25})`; g.fillRect(0, y, w, 16);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, y, w, 1);
    for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(azar() * w, y + azar() * 16, 8 + azar() * 22, 1); }
  }
});

export function crearMundo(scene) {
  const cargador = new THREE.TextureLoader();
  const foto = n => retro(cargador.load(`img/web/casa/${n}.jpg`));
  // `tam`: metros que ocupa una repetición de la textura
  const mat = (map, tam = 1, extra = {}) => { const m = new THREE.MeshLambertMaterial({ map, ...extra }); m.userData.tam = tam; return m; };
  const color = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
  const brillo = (c, extra = {}) => new THREE.MeshBasicMaterial({ color: c, ...extra });

  const M = {
    piedra: mat(foto('piedra'), 1.6),
    naranja: mat(liso('#d9792b')), salmon: mat(liso('#c07a5c')), verde: mat(liso('#5fae2c')), azul: mat(liso('#1d6fa8')),
    granate: mat(liso('#7a1f2c')), rojo: mat(liso('#b4472c')),
    azulejo: mat(cuadricula('#dcdcd4', '#9a9a92', 4), 0.8),
    baldosa: mat(cuadricula('#94432a', '#2e201a', 2), 0.7),
    parquet: mat(tablas('#5a2a17'), 1.1), viga: mat(tablas('#3a2415'), 1), madera: mat(tablas('#7a5130'), 1.2),
    hierba: mat(liso('#33502c', 0.16), 2), cemento: mat(liso('#6b6a62', 0.12), 2),
    teja: mat(cuadricula('#7a3f2a', '#3a1d14', 8), 1.5),
    negro: color(0x08080a), blanco: color(0xd8d8d0), metal: color(0x777c80), yeso: mat(liso('#b9b4a6')),
  };

  const muros = [];        // colisiones: {x0,x1,y0,y1,z0,z1,activo}
  const chocar = (x0, x1, y0, y1, z0, z1) => { const c = { x0, x1, y0, y1, z0, z1, activo: true }; muros.push(c); return c; };

  /** Caja por esquinas. `m` es un material o un array de 6 (+x,-x,+y,-y,+z,-z). */
  function caja(x0, x1, y0, y1, z0, z1, m, { col = false, padre = scene } = {}) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const geo = new THREE.BoxGeometry(dx, dy, dz);
    const uv = geo.attributes.uv, dims = [[dz, dy], [dz, dy], [dx, dz], [dx, dz], [dx, dy], [dx, dy]];
    for (let f = 0; f < 6; f++) {
      const tam = (Array.isArray(m) ? m[f] : m).userData.tam;
      if (tam) for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * dims[f][0] / tam, uv.getY(i) * dims[f][1] / tam);
    }
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    padre.add(mesh);
    if (col) chocar(x0, x1, y0, y1, z0, z1);
    return mesh;
  }

  /** Muro recto. eje 'x': corre a lo largo de x en z=fijo. `mNeg`/`mPos`: cara hacia -/+ del eje perpendicular.
      huecos: {c: centro, w: ancho, y0, y1} (absolutos). */
  function muro(eje, fijo, a0, a1, y0, y1, mNeg, mPos, huecos = []) {
    const trozo = (p0, p1, q0, q1) => {
      if (p1 - p0 < 0.01 || q1 - q0 < 0.01) return;
      if (eje === 'x') caja(p0, p1, q0, q1, fijo - G / 2, fijo + G / 2, [M.viga, M.viga, M.viga, M.viga, mPos, mNeg], { col: true });
      else caja(fijo - G / 2, fijo + G / 2, q0, q1, p0, p1, [mPos, mNeg, M.viga, M.viga, M.viga, M.viga], { col: true });
    };
    let a = a0;
    for (const h of [...huecos].sort((p, q) => p.c - q.c)) {
      trozo(a, h.c - h.w / 2, y0, y1);
      trozo(h.c - h.w / 2, h.c + h.w / 2, y0, h.y0);
      trozo(h.c - h.w / 2, h.c + h.w / 2, h.y1, y1);
      a = h.c + h.w / 2;
      if (h.ventana) {
        // Marco en cruz y cristal que no se atraviesa
        const t = 0.025, w0 = h.c - h.w / 2, w1 = h.c + h.w / 2, ym = (h.y0 + h.y1) / 2;
        const barra = (p0, p1, q0, q1) => eje === 'x' ? caja(p0, p1, q0, q1, fijo - t, fijo + t, M.viga) : caja(fijo - t, fijo + t, q0, q1, p0, p1, M.viga);
        barra(h.c - t, h.c + t, h.y0, h.y1); barra(w0, w1, ym - t, ym + t);
        if (eje === 'x') chocar(w0, w1, h.y0, h.y1, fijo - G / 2, fijo + G / 2); else chocar(fijo - G / 2, fijo + G / 2, h.y0, h.y1, w0, w1);
      }
    }
    trozo(a, a1, y0, y1);
  }
  const puertaH = (c, y = 0, w = 1) => ({ c, w, y0: y, y1: y + 2.1 });
  const ventana = (c, y = 0, w = 1) => ({ c, w, y0: y + 0.95, y1: y + 2, ventana: true });

  /* ---------- Planta baja ---------- */
  const A = ALTO, T = TECHO;
  muro('x', 0, -5, 2, 0, A, M.naranja, M.piedra, [ventana(-2.1), puertaH(0.5, 0, 1.1)]);
  muro('x', 0, 2, 5.5, 0, A, M.azulejo, M.piedra, [ventana(3.8, 0, 0.8)]);
  muro('z', -5, -6.8, 0, 0, A, M.piedra, M.naranja);
  muro('x', -6.8, -5, 2, 0, A, M.piedra, M.naranja);
  muro('x', -6.8, 2, 5.5, 0, A, M.piedra, M.azulejo);
  muro('z', 5.5, -6.8, 0, 0, A, M.azulejo, M.piedra);
  muro('z', 2, -6.8, 0, 0, A, M.naranja, M.azulejo, [puertaH(-1.8, 0, 1.05)]);
  caja(-5, 5.5, -0.1, 0.01, -6.8, 0.08, M.baldosa);

  // Escalera: peldaños, costado y cierre por detrás
  const E = ESCALERA, N = 14;
  for (let i = 0; i < N; i++) {
    const z = E.z1 - (i + 1) * 4 / N;
    caja(E.x0, E.x1, 0, A * (i + 1) / N - 0.04, z, z + 4 / N, M.viga);
  }
  caja(E.x1 - 0.06, E.x1 + 0.02, 0, A - 0.15, E.z0, E.z1, M.madera, { col: true });
  caja(E.x0, E.x1, 0, 2.5, E.z0 - 0.06, E.z0, M.naranja, { col: true });

  /* ---------- Planta alta ---------- */
  const forjado = (x0, x1, z0, z1) => caja(x0, x1, A - 0.16, A, z0, z1, [M.madera, M.madera, M.parquet, M.madera, M.madera, M.madera]);
  forjado(-3.8, 5.5, -5.2, 0); forjado(-6, 5.5, -6.8, -5.2); forjado(-6, -1, -11, -6.8); forjado(-10, -6, -8.5, -4.2);
  for (const [x0, x1, z0, z1] of [[-5, 5.5, -6.8, 0], [-6, -5, -6.8, -5.2], [-6, -1, -11, -6.8], [-10, -6, -8.5, -4.2]]) caja(x0, x1, T, T + 0.1, z0, z1, M.yeso);

  muro('x', 0, -5, -3.8, A, T, M.naranja, M.rojo);
  muro('x', 0, -3.8, -1, A, T, M.azulejo, M.madera);
  muro('x', 0, -1, 5.5, A, T, M.salmon, M.madera, [ventana(1.2, A, 1.1), ventana(3.9, A, 1.1)]);
  muro('z', 5.5, -5.2, 0, A, T, M.salmon, M.rojo);
  muro('z', 5.5, -6.8, -5.2, A, T, M.granate, M.rojo);
  muro('x', -5.2, -6, -5, A, T, M.granate, M.rojo);
  muro('x', -5.2, -3.8, -1, A, T, M.granate, M.azulejo, [puertaH(-2.4, A)]);
  muro('x', -5.2, -1, 5.5, A, T, M.granate, M.salmon, [puertaH(0.2, A)]);
  muro('x', -6.8, -6, -1, A, T, M.verde, M.granate, [puertaH(-4.4, A)]);
  muro('x', -6.8, -1, 5.5, A, T, M.rojo, M.granate);
  muro('z', -5, -5.2, 0, A, T, M.rojo, M.naranja);
  muro('z', -3.8, -5.2, 0, A, T, M.naranja, M.azulejo);
  muro('z', -1, -5.2, 0, A, T, M.azulejo, M.salmon);
  // Habitación C (azul)
  muro('z', -6, -5.2, -4.2, A, T, M.azul, M.rojo);
  muro('z', -6, -6.8, -5.2, A, T, M.azul, M.granate, [puertaH(-6, A)]);
  muro('z', -6, -8.5, -6.8, A, T, M.azul, M.verde);
  muro('z', -10, -8.5, -4.2, A, T, M.rojo, M.azul);
  muro('x', -4.2, -10, -6, A, T, M.azul, M.rojo, [ventana(-8, A)]);
  muro('x', -8.5, -10, -6, A, T, M.rojo, M.azul);
  // Habitación B (verde)
  muro('z', -6, -11, -8.5, A, T, M.rojo, M.verde);
  muro('z', -1, -11, -6.8, A, T, M.verde, M.rojo);
  muro('x', -11, -6, -1, A, T, M.rojo, M.verde, [ventana(-3.5, A)]);

  // Vigas vistas, como en las fotos
  for (let x = -3.2; x < 5.4; x += 1.2) caja(x, x + 0.13, A - 0.32, A - 0.16, -6.8, 0, M.viga);
  for (let x = -0.4; x < 5.4; x += 1) caja(x, x + 0.13, T - 0.16, T, -5.2, 0, M.viga);
  for (let x = -5.5; x < -1; x += 1) caja(x, x + 0.13, T - 0.16, T, -11, -6.8, M.viga);
  for (let x = -9.5; x < -6; x += 1) caja(x, x + 0.13, T - 0.16, T, -8.5, -4.2, M.viga);

  /* ---------- Puertas ---------- */
  function puerta(eje, fijo, centro, y, w, sentido) {
    const g = new THREE.Group();
    g.position.set(eje === 'x' ? centro - w / 2 : fijo, y, eje === 'x' ? fijo : centro - w / 2);
    if (eje === 'z') g.rotation.y = -Math.PI / 2;
    scene.add(g);
    const hoja = new THREE.Group(); g.add(hoja);
    caja(0.01, w - 0.01, 0.03, 2.09, -0.035, 0.035, M.madera, { padre: hoja });
    for (const z of [-0.06, 0.06]) caja(w - 0.16, w - 0.08, 1, 1.06, z - 0.02, z + 0.02, M.metal, { padre: hoja });
    const col = eje === 'x' ? chocar(centro - w / 2, centro + w / 2, y, y + 2.1, fijo - 0.06, fijo + 0.06)
      : chocar(fijo - 0.06, fijo + 0.06, y, y + 2.1, centro - w / 2, centro + w / 2);
    const p = {
      hoja, abierta: false, vel: 2.5, pos: new THREE.Vector3(eje === 'x' ? centro : fijo, y + 1.1, eje === 'x' ? fijo : centro),
      poner(ab, vel = 2.5) { p.abierta = ab; p.vel = vel; col.activo = !ab; },
      yaMismo(ab) { p.poner(ab); hoja.rotation.y = ab ? sentido * 1.7 : 0; },
      update(dt) {
        const obj = p.abierta ? sentido * 1.7 : 0, d = obj - hoja.rotation.y;
        hoja.rotation.y += Math.sign(d) * Math.min(Math.abs(d), p.vel * dt);
      },
    };
    return p;
  }
  const puertas = {
    entrada: puerta('x', 0, 0.5, 0, 1.1, 1),
    bano: puerta('x', -5.2, -2.4, A, 1, -1),
    A: puerta('x', -5.2, 0.2, A, 1, -1),
    B: puerta('x', -6.8, -4.4, A, 1, 1),
    C: puerta('z', -6, -6, A, 1, -1),
  };
  const llaves = new THREE.Group(); puertas.entrada.hoja.add(llaves);
  caja(0.9, 0.96, 1.1, 1.13, 0.035, 0.1, M.metal, { padre: llaves });
  caja(0.91, 0.95, 0.96, 1.1, 0.08, 0.09, color(0xd9b24a, { emissive: 0x3a2a08 }), { padre: llaves });

  // Línea de luz bajo la puerta de la C
  const rendija = caja(-5.91, -5.75, A + 0.005, A + 0.03, -6.47, -5.53, brillo(0xffc766));
  rendija.visible = false;

  /* ---------- Muebles ---------- */
  const cuadro = (n, w, h, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(foto(n), 0)); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  };
  // Comedor: mesa con sillas, tele, sofá estampado, chimenea, arcón
  const mesa = (x0, x1, z0, z1, y, m) => {
    caja(x0, x1, y + 0.7, y + 0.76, z0, z1, m);
    for (const x of [x0 + 0.05, x1 - 0.13]) for (const z of [z0 + 0.05, z1 - 0.13]) caja(x, x + 0.08, y, y + 0.7, z, z + 0.08, M.viga);
    chocar(x0, x1, y, y + 0.76, z0, z1);
  };
  const silla = (x, z, r) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; scene.add(g);
    caja(-0.2, 0.2, 0.4, 0.45, -0.2, 0.2, M.madera, { padre: g }); caja(-0.2, 0.2, 0.45, 1, -0.2, -0.15, M.madera, { padre: g });
    for (const a of [-0.18, 0.13]) for (const b of [-0.18, 0.13]) caja(a, a + 0.05, 0, 0.4, b, b + 0.05, M.madera, { padre: g });
  };
  mesa(0.6, 1.7, -5.2, -3.4, 0, M.rojo);
  silla(0.35, -4.8, -Math.PI / 2 + Math.PI); silla(0.35, -3.9, -Math.PI / 2 + Math.PI); silla(1.1, -5.5, 0);
  const flores = mat(cuadricula('#8d8a4a', '#4a5f86', 4), 0.7);
  caja(-2.9, -0.6, 0, 0.45, -6.7, -5.95, flores, { col: true }); caja(-2.9, -0.6, 0.45, 0.95, -6.7, -6.5, flores);
  caja(0.4, 1.7, 0, 0.75, -6.7, -6.25, M.madera, { col: true }); caja(0.6, 1.5, 0.82, 1.35, -6.55, -6.48, M.negro);
  caja(-4.7, -3.5, 0, 1.15, -6.72, -6.2, M.yeso, { col: true }); caja(-4.45, -3.75, 0.1, 0.75, -6.21, -6.18, M.negro);
  const fuego = caja(-4.3, -3.9, 0.12, 0.38, -6.18, -6.16, brillo(0xff7a1e));
  caja(-1.5, -0.5, 0, 0.55, -0.6, -0.1, M.viga, { col: true });
  cuadro('cuadro1', 1.2, 0.9, 1.9, 1.75, -4.3, -Math.PI / 2); cuadro('cuadro2', 0.8, 0.6, -1.7, 1.75, -6.7, 0);
  // Cocina
  caja(4.85, 5.4, 0, 0.9, -6.1, -0.7, M.cemento, { col: true }); caja(2.75, 5.4, 0, 0.9, -6.7, -6.1, M.cemento, { col: true });
  caja(4.83, 4.86, 0.1, 0.75, -3.4, -2.8, M.blanco); caja(4.83, 4.86, 0.1, 0.8, -4.3, -3.7, M.negro);
  caja(4.95, 5.35, 0.9, 1.2, -2.2, -1.8, M.metal); caja(5, 5.4, 1.6, 2.2, -4.4, -3.6, M.rojo);
  caja(2.1, 2.7, 0, 1.8, -6.7, -6.05, M.blanco, { col: true });
  mesa(3, 4, -4.4, -3.2, 0, M.yeso);
  // Baño
  caja(-3.7, -2.9, A, A + 0.55, -2, -0.1, M.blanco, { col: true }); caja(-1.6, -1.1, A, A + 0.85, -3.6, -2.9, M.blanco, { col: true });
  caja(-1.5, -1.1, A, A + 0.42, -1.6, -1.1, M.blanco, { col: true }); caja(-1.12, -1.09, A + 1.2, A + 2, -3.6, -2.9, color(0x8fa3a8));
  // Armarios
  const armMat = mat(foto('armario'), 0);
  const armario = (x0, x1, z0, z1, cara) => {
    const m = Array(6).fill(M.viga); m[cara] = armMat;
    caja(x0, x1, A, A + 2, z0, z1, m, { col: true });
  };
  armario(-0.9, -0.35, -3, -1.6, 0); armario(-1.6, -1.1, -10.4, -9.2, 1); armario(-7.4, -6.3, -8.4, -7.9, 4);

  const cojin = color(0xcfc9b8);
  /** Cama con la cabecera hacia +x (o hacia -x con giro). Centro en (x, z). */
  function cama(x, z, colcha, giro = 0, w = 1.4) {
    const g = new THREE.Group(); g.position.set(x, A, z); g.rotation.y = giro; scene.add(g);
    const o = { padre: g };
    caja(-1, 1, 0.12, 0.3, -w / 2, w / 2, M.viga, o);
    caja(-1.01, 0.98, 0.26, 0.55, -w / 2 - 0.02, w / 2 + 0.02, mat(foto(colcha), 1.4), o);
    caja(0.5, 0.95, 0.55, 0.67, -w / 2 + 0.1, w / 2 - 0.1, cojin, o);
    for (const y of [0.75, 1.05]) caja(1, 1.04, y, y + 0.04, -w / 2, w / 2, M.negro, o);
    for (let i = 0; i <= 5; i++) { const b = -w / 2 + i * (w - 0.04) / 5; caja(1, 1.04, 0, 1.09, b, b + 0.04, M.negro, o); }
    const c = chocar(0, 0, A, A + 0.6, 0, 0);
    const cm = { g, col: c, mover(nx, nz) { g.position.x = nx; g.position.z = nz; c.x0 = nx - 1; c.x1 = nx + 1; c.z0 = nz - w / 2; c.z1 = nz + w / 2; } };
    cm.mover(x, z); return cm;
  }
  const camas = { A: cama(4.35, -3.9, 'colcha-a'), B: cama(-4.85, -9.6, 'colcha-b', Math.PI), C: cama(-8.85, -6.1, 'colcha-c', Math.PI) };

  /* ---------- Exterior ---------- */
  caja(-40, 45, -0.3, -0.02, -0.1, 60, M.hierba);
  caja(-5.2, 9, -0.1, 0, 0, 13.5, M.cemento);
  // Porche con postes y mesa de merendero
  caja(-4.6, 5.5, 2.55, 2.7, 0.08, 2.3, M.viga);
  for (const x of [-4.4, -1.6, 2.6, 5.2]) caja(x, x + 0.16, 0, 2.55, 2.05, 2.21, M.madera, { col: true });
  mesa(3, 4.6, 0.7, 1.5, 0, M.madera); caja(3, 4.6, 0.38, 0.44, 1.75, 2, M.madera); 
  // Monte y terraza a la izquierda, a la altura de la planta alta
  const cuesta = [M.piedra, M.piedra, M.hierba, M.piedra, M.piedra, M.piedra];
  caja(-30, -5.15, 0, A - 0.18, -30, -4.2, cuesta); caja(-5.15, 25, 0, A - 0.3, -30, -6.95, cuesta);
  caja(-30, -5.15, 0, 2.4, -4.2, 3, cuesta); caja(-30, -7.2, 0, 1.6, 3, 8, cuesta);
  for (let i = 0; i < 8; i++) caja(-7.2, -5.2, 0, 2.4 - i * 0.3, 3 + i * 0.35, 3.35 + i * 0.35, M.cemento);
  caja(-9.2, -7.8, 3.05, 3.2, -1.6, -0.4, M.piedra); caja(-8.8, -8.2, 2.4, 3.05, -1.3, -0.7, M.piedra);
  for (const z of [-2.4, 0.2]) caja(-9.1, -7.9, 2.4, 2.85, z, z + 0.4, M.piedra);
  for (let x = -14; x < -5.2; x += 1.4) caja(x, x + 0.08, 2.4, 3.3, 2.85, 2.93, M.madera);
  caja(-14, -5.2, 3.2, 3.28, 2.86, 2.92, M.madera);
  // Tejado
  const tejado = (x0, x1, z0, z1, h) => {
    const s = new THREE.Shape(); s.moveTo(z0, 0); s.lineTo((z0 + z1) / 2, h); s.lineTo(z1, 0);
    const t = M.teja.map.clone(); t.repeat.set(0.6, 0.6);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }), new THREE.MeshLambertMaterial({ map: t }));
    m.rotation.y = -Math.PI / 2; m.position.set(x1, T + 0.1, 0); scene.add(m);
  };
  tejado(-5.4, 5.9, -7.2, 0.7, 1.5); tejado(-10.3, -5.4, -8.8, -3.8, 1); tejado(-6.2, -0.8, -11.3, -6.9, 1.1);
  // Trastero de piedra enfrente, con la puerta entreabierta
  caja(-6.4, -4.3, 0, 2.7, 13.6, 18, M.piedra); caja(-3.3, -0.6, 0, 2.7, 13.6, 18, M.piedra); caja(-4.3, -3.3, 2.05, 2.7, 13.6, 18, M.piedra);
  caja(-4.3, -3.3, 0, 2.05, 14.4, 14.5, M.negro); caja(-6.7, -0.3, 2.7, 2.85, 13.2, 18.3, M.teja);
  const ph = new THREE.Group(); ph.position.set(-4.3, 0, 13.6); ph.rotation.y = -0.6; scene.add(ph); caja(0, 0.95, 0, 2, -0.04, 0.04, M.madera, { padre: ph });
  // Valla y ovejas a la derecha
  for (let z = 1; z < 13.5; z += 1.6) caja(9.1, 9.2, 0, 1, z, z + 0.1, M.madera);
  caja(9.12, 9.18, 0.8, 0.9, 1, 13.4, M.madera); caja(9.12, 9.18, 0.4, 0.5, 1, 13.4, M.madera);
  for (const [x, z, r] of [[11.5, 4, 0.3], [13, 6.5, 2], [12.2, 8.6, 4], [15, 5, 1]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; scene.add(g);
    caja(-0.45, 0.45, 0.35, 0.9, -0.25, 0.25, M.blanco, { padre: g }); caja(0.4, 0.7, 0.6, 0.9, -0.13, 0.13, M.negro, { padre: g });
    for (const a of [-0.35, 0.28]) for (const b of [-0.18, 0.1]) caja(a, a + 0.08, 0, 0.35, b, b + 0.08, M.negro, { padre: g });
  }
  // Casa del perro, a lo lejos. La ventana no se ve afectada por la niebla
  const azulLejos = color(0x14304a, { fog: false });
  caja(24, 31, 0, 4, 32, 37, azulLejos);
  const luzLejana = caja(25.6, 26.8, 1.6, 2.7, 31.9, 31.95, brillo(0xffc460, { fog: false }));
  // Siluetas de montes y árboles
  const silueta = brillo(0x05080f, { fog: false });
  const lejos = new THREE.Group(); scene.add(lejos);
  for (const [x, z, r, h] of [[-45, 40, 34, 26], [10, 75, 45, 24], [60, 45, 34, 20], [-50, -35, 36, 30], [15, -60, 46, 30], [60, -20, 32, 22]]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), silueta); m.position.set(x, h / 2 - 2, z); lejos.add(m);
  }
  for (const [x, z] of [[-11, 11], [-9, 17], [4, 19], [9, 17], [14, 15], [18, 10], [17, 1], [-14, 8], [0, 23]]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6, 6), color(0x16241a)); m.position.set(x, 4, z); lejos.add(m);
    caja(x - 0.15, x + 0.15, 0, 1.2, z - 0.15, z + 0.15, M.viga, { padre: lejos });
  }
  // Burro: solo la silueta
  function hacerBurro(esc) {
    const g = new THREE.Group(), o = { padre: g }; g.scale.setScalar(esc); scene.add(g);
    caja(-0.7, 0.6, 0.8, 1.4, -0.25, 0.25, silueta, o); caja(0.5, 0.8, 1.2, 1.9, -0.13, 0.13, silueta, o);
    caja(0.6, 1.25, 1.65, 1.95, -0.14, 0.14, silueta, o);
    for (const z of [-0.14, 0.06]) caja(0.6, 0.7, 1.95, 2.4, z, z + 0.08, silueta, o);
    for (const a of [-0.65, 0.42]) for (const b of [-0.2, 0.08]) caja(a, a + 0.13, 0, 0.8, b, b + 0.12, silueta, o);
    return g;
  }
  const burro = hacerBurro(1.1); burro.position.set(-9.5, 2.6, -3.2);
  const sombra = hacerBurro(1.1); sombra.rotation.y = Math.PI; sombra.visible = false;

  // Coche aparcado de cara a la casa, puertas abiertas
  const rojoCoche = color(0x8f1f1a);
  const coche = new THREE.Group(); coche.position.set(4.6, 0, 10); scene.add(coche);
  { const o = { padre: coche };
    caja(-0.85, 0.85, 0.35, 0.85, -2, 2, rojoCoche, o); caja(-0.75, 0.75, 0.85, 1.4, -0.7, 1.7, color(0x10151a), o); caja(-0.76, 0.76, 1.38, 1.45, -0.6, 1.6, rojoCoche, o);
    for (const x of [-0.88, 0.7]) for (const z of [-1.5, 1]) caja(x, x + 0.18, 0, 0.6, z, z + 0.6, M.negro, o);
    for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.85, 0.4, -0.6); p.rotation.y = s * 0.95; coche.add(p); caja(-0.04, 0.04, 0, 0.9, 0, 1.1, rojoCoche, { padre: p }); }
  }
  const faroMat = brillo(0xfff0c0);
  for (const x of [-0.7, 0.4]) caja(x, x + 0.3, 0.55, 0.75, -2.03, -1.99, faroMat, { padre: coche });
  chocar(3.5, 5.7, 0, 1.5, 7.9, 12.1);

  // Bultos junto al coche
  const bultos = [[2.5, 8.8, 0x2f5d8a], [2.4, 10, 0x7a2f4a], [2.6, 11.2, 0x4a6b2a]].map(([x, z, c]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    caja(-0.25, 0.25, 0, 0.65, -0.17, 0.17, color(c), { padre: g }); caja(-0.1, 0.1, 0.65, 0.75, -0.02, 0.02, M.negro, { padre: g });
    return g;
  });
  // Límites del exterior
  chocar(-8, -5.2, 0, 3, 0, 14); chocar(9, 9.5, 0, 3, 0, 14); chocar(-8, 10, 0, 3, 13.4, 14); chocar(5.5, 10, 0, 3, -1, 0.2);

  /* ---------- Luces ---------- */
  const punto = (c, x, y, z, d) => { const l = new THREE.PointLight(c, 0, d, 1.6); l.position.set(x, y, z); scene.add(l); return l; };
  const luces = {
    comedor: punto(0xffa64d, -1.2, 2.2, -3.2, 9), cocina: punto(0xffc98a, 3.7, 2.2, -3, 6),
    pasillo: punto(0xffa64d, -2.5, A + 2.2, -6, 6), bano: punto(0xfff0d0, -2.3, A + 2.2, -2.5, 4.5),
    A: punto(0xffa64d, 2, A + 2.1, -2.6, 7), B: punto(0xffa64d, -3.5, A + 2.1, -9, 6), C: punto(0xffc070, -7.8, A + 2.1, -6.3, 6),
  };
  const bombillas = {};
  for (const k in luces) {
    const p = luces[k].position;
    bombillas[k] = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), brillo(0xffd9a0)); bombillas[k].position.set(p.x, p.y + 0.1, p.z); scene.add(bombillas[k]);
  }
  const faros = new THREE.SpotLight(0xffe6b0, 0, 24, 0.62, 0.6, 1); faros.position.set(4.6, 0.7, 7.9); faros.target.position.set(2, 1.6, 0); scene.add(faros, faros.target);
  const cielo = new THREE.HemisphereLight(0x51719f, 0x18202a, 1); scene.add(cielo);

  /* ---------- Personajes ---------- */
  function cara(piel, dormido, barba) {
    return lienzo(16, 16, g => {
      g.fillStyle = piel; g.fillRect(0, 0, 16, 16);
      if (barba) { g.fillStyle = 'rgba(40,25,20,.35)'; g.fillRect(2, 11, 12, 5); }
      g.fillStyle = '#2a1a14'; g.fillRect(2, 4, 4, 1); g.fillRect(10, 4, 4, 1);
      if (dormido) { g.fillRect(3, 7, 3, 1); g.fillRect(10, 7, 3, 1); }
      else { g.fillStyle = '#fff'; g.fillRect(2, 6, 4, 4); g.fillRect(10, 6, 4, 4); g.fillStyle = '#100a08'; g.fillRect(4, 7, 1, 2); g.fillRect(11, 7, 1, 2); }
      g.fillStyle = '#7a3530'; g.fillRect(6, 12, 4, 1);
    });
  }
  function muneco({ ropa, pantalon, barba, melena }) {
    const g = new THREE.Group(); scene.add(g);
    const r = color(ropa), pa = color(pantalon), pelo = color(0x1c1310), piel = color(0xd09a78), o = { padre: g };
    caja(-0.17, -0.02, 0, 0.8, -0.09, 0.09, pa, o); caja(0.02, 0.17, 0, 0.8, -0.09, 0.09, pa, o);
    caja(-0.22, 0.22, 0.8, 1.38, -0.13, 0.13, r, o); caja(-0.32, -0.22, 0.8, 1.36, -0.08, 0.08, r, o); caja(0.22, 0.32, 0.8, 1.36, -0.08, 0.08, r, o);
    const cab = new THREE.Group(); cab.position.y = 1.4; g.add(cab);
    const carasMat = { abierta: new THREE.MeshLambertMaterial({ map: cara('#d09a78', false, barba) }), dormida: new THREE.MeshLambertMaterial({ map: cara('#d09a78', true, barba) }) };
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.3, 0.26), [piel, piel, piel, piel, carasMat.abierta, piel]); h.position.y = 0.16; cab.add(h);
    caja(-0.15, 0.15, 0.27, 0.35, -0.15, 0.14, pelo, { padre: cab }); caja(-0.15, 0.15, melena ? -0.2 : 0.1, 0.3, -0.17, -0.1, pelo, { padre: cab });
    const capucha = new THREE.Group(); cab.add(capucha); capucha.visible = false;
    caja(-0.19, 0.19, 0.3, 0.38, -0.2, 0.17, r, { padre: capucha }); caja(-0.19, 0.19, -0.02, 0.3, -0.21, -0.13, r, { padre: capucha });
    for (const x of [-0.19, 0.14]) caja(x, x + 0.05, -0.02, 0.32, -0.2, 0.17, r, { padre: capucha });
    const movil = caja(0.2, 0.34, 0.98, 1.2, 0.13, 0.15, brillo(0x9fc4ff), o); movil.visible = false;
    return {
      g, cab, capucha, movil,
      ojos(abiertos) { h.material[4] = abiertos ? carasMat.abierta : carasMat.dormida; },
      dePie(x, y, z, ry = 0) { g.rotation.set(0, ry, 0); g.position.set(x, y, z); cab.rotation.set(0, 0, 0); g.visible = true; },
      /** Tumbado boca arriba en una cama de altura `y`; `cabeza` = +1/-1 según a qué lado de x queda la cabeza. */
      tumbado(x, y, z, cabeza) { g.rotation.order = 'YXZ'; g.rotation.set(-Math.PI / 2, -cabeza * Math.PI / 2, 0); g.position.set(x - cabeza * 0.85, y, z); cab.rotation.set(0, 0, 0); g.visible = true; },
    };
  }
  const oscar = muneco({ ropa: 0x4c6b45, pantalon: 0x23283a, barba: true });
  const roge = muneco({ ropa: 0xa8402c, pantalon: 0x1b1b22, melena: true });

  return { lejos, muros, puertas, llaves, rendija, camas, bultos, burro, sombra, faros, faroMat, luces, bombillas, cielo, luzLejana, fuego, coche, oscar, roge };
}
