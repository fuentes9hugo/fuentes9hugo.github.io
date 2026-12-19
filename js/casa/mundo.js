/* La casa y su exterior, con cajas y planos. Metros. La fachada mira a +z; x crece hacia la derecha
   según se mira la casa. Planta baja en y=0, planta alta en y=ALTO. */
import * as THREE from 'three';

export const ALTO = 2.8;
const TECHO = 5.4, G = 0.16;
/* Escalera pegada a la pared de la entrada: sube hacia la fachada desde la esquina izquierda, gira en un
   descansillo y sigue en paralelo a la pared hacia la puerta. Sale al rellano en x=-1. */
const DESC = 0.75; // altura del descansillo

/** Altura del suelo. `y` es la altura actual, para saber en qué planta estamos. */
export function suelo(x, z, y) {
  if (z > -1.1 && z < 0.05 && x < -1 && x > -5.1) return x < -3.9 ? DESC : DESC + (ALTO - DESC) * (x + 3.9) / 2.9;
  if (y < 1.7 && x < -3.9 && x > -5.1 && z > -2.5 && z <= -1.1) return DESC * (z + 2.5) / 1.4;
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
    padre.add(mesh); mesh.userData.fija = padre === scene;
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
  muro('x', 0, -5, 2, 0, A, M.naranja, M.piedra, [ventana(-0.5, 0, 0.8), puertaH(0.5, 0, 1.1)]);
  muro('x', 0, 2, 5.5, 0, A, M.azulejo, M.piedra, [ventana(3.8, 0, 0.8)]);
  muro('z', -5, -6.8, 0, 0, A, M.piedra, M.naranja);
  muro('x', -6.8, -5, 2, 0, A, M.piedra, M.naranja, [ventana(-2.3, 0, 0.9)]);
  muro('x', -6.8, 2, 5.5, 0, A, M.piedra, M.azulejo);
  muro('z', 5.5, -6.8, 0, 0, A, M.azulejo, M.piedra);
  muro('z', 2, -6.8, 0, 0, A, M.naranja, M.azulejo, [puertaH(-1.8, 0, 1.05)]);
  caja(-5, 5.5, -0.1, 0.01, -6.8, 0.08, M.baldosa);

  // Escalera de madera: peldaños macizos, zanca y barandilla
  for (let i = 0; i < 4; i++) caja(-5, -3.9, 0, DESC * (i + 1) / 4, -2.5 + i * 0.35, -1.1, M.viga);
  caja(-5, -3.9, 0, DESC, -1.1, 0, M.viga);
  const N = 11, paso = 2.9 / N;
  for (let i = 0; i < N; i++) caja(-3.9 + i * paso, -3.9 + (i + 1) * paso, 0, DESC + (A - DESC) * (i + 1) / N - 0.02, -1.1, 0, M.viga);
  const zanca = new THREE.Group(); zanca.position.set(-2.45, (A + DESC) / 2, -1.12); zanca.rotation.z = Math.atan2(A - DESC, 2.9); scene.add(zanca);
  caja(-1.78, 1.78, -0.12, 0.12, -0.03, 0.03, M.madera, { padre: zanca }); caja(-1.75, 1.2, 0.85, 0.93, -0.03, 0.03, M.madera, { padre: zanca });
  caja(-3.96, -3.86, 0, A, -1.18, -1.08, M.viga); caja(-3.93, -3.87, 0.85, 0.93, -2.5, -1.1, M.madera); caja(-3.93, -3.87, 0, 0.93, -2.55, -2.48, M.madera);
  chocar(-3.94, -3.86, 0, 1.9, -2.55, -1.05); chocar(-3.9, -1, 0, 2.5, -1.14, -1.06); chocar(-1.04, -0.98, 0, 2.4, -1.1, 0);

  /* ---------- Planta alta: rellano cuadrado con una puerta en cada pared ----------
     Según se llega arriba: enfrente, el baño común y la habitación B (verde); en la pared opuesta a la
     escalera, la A (salmón); a la izquierda, la C (azul). A y B tienen baño propio. */
  const forjado = (x0, x1, z0, z1) => caja(x0, x1, A - 0.16, A, z0, z1, [M.madera, M.madera, M.parquet, M.madera, M.madera, M.madera]);
  forjado(-5, 5.5, -6.8, -1.1); forjado(-1, 5.5, -1.1, 0); forjado(-7.6, -5, -4.5, -1.1); forjado(-4.4, 2.6, -8.8, -6.8);
  for (const [x0, x1, z0, z1] of [[-5, 5.5, -6.8, 0], [-7.6, -5, -4.5, -1.1], [-4.4, 2.6, -8.8, -6.8]]) caja(x0, x1, T, T + 0.1, z0, z1, M.yeso);

  // Fachada
  muro('x', 0, -5, -1, A, T, M.naranja, M.rojo);
  muro('x', 0, -1, 0.2, A, T, M.granate, M.madera);
  muro('x', 0, 0.2, 3, A, T, M.azulejo, M.madera, [ventana(1.4, A, 0.9)]);
  muro('x', 0, 3, 5.5, A, T, M.azulejo, M.madera, [ventana(4.2, A, 0.9)]);
  // Hueco de la escalera y barandilla del rellano
  muro('z', -5, -1.1, 0, A, T, M.rojo, M.naranja);
  muro('x', -1.1, -7.6, -5, A, T, M.azul, M.rojo, [ventana(-6.4, A, 0.9)]);
  muro('x', -1.1, -5, -3.4, A, T, M.azul, M.naranja);
  caja(-3.4, -1, A + 0.9, A + 0.97, -1.14, -1.06, M.madera); for (let x = -3.3; x < -1; x += 0.28) caja(x, x + 0.04, A, A + 0.9, -1.12, -1.08, M.madera);
  chocar(-3.4, -1, A, A + 1, -1.14, -1.06);
  // Rellano
  muro('z', -3.4, -4.5, -1.1, A, T, M.azul, M.granate, [puertaH(-2.6, A)]);
  muro('x', -4.5, -3.4, 0.2, A, T, M.salmon, M.granate, [puertaH(-1.6, A)]);
  muro('z', 0.2, -4.5, -1.9, A, T, M.granate, M.verde, [puertaH(-3.2, A)]);
  muro('z', 0.2, -1.9, 0, A, T, M.granate, M.azulejo, [puertaH(-0.65, A, 0.85)]);
  // C, azul, sin baño
  muro('z', -7.6, -4.5, -1.1, A, T, M.rojo, M.azul);
  muro('x', -4.5, -7.6, -4.4, A, T, M.rojo, M.azul); muro('x', -4.5, -4.4, -3.4, A, T, M.salmon, M.azul);
  // A, salmón
  muro('z', -4.4, -8.8, -4.5, A, T, M.rojo, M.salmon);
  muro('x', -8.8, -4.4, 0.2, A, T, M.rojo, M.salmon, [ventana(-2.9, A, 0.9), ventana(-1.1, A, 1.2)]);
  muro('z', 0.2, -8.8, -7.9, A, T, M.salmon, M.rojo);
  muro('z', 0.2, -7.9, -5.6, A, T, M.salmon, M.azulejo, [puertaH(-6.6, A, 0.85)]);
  muro('z', 0.2, -5.6, -4.5, A, T, M.salmon, M.verde);
  muro('x', -7.9, 0.2, 2.6, A, T, M.rojo, M.azulejo); muro('z', 2.6, -7.9, -5.6, A, T, M.azulejo, M.rojo);
  // B, verde
  muro('x', -5.6, 0.2, 2.6, A, T, M.azulejo, M.verde); muro('x', -5.6, 2.6, 5.5, A, T, M.rojo, M.verde);
  muro('z', 5.5, -5.6, -1.9, A, T, M.verde, M.rojo, [ventana(-2.9, A, 0.9)]); muro('z', 5.5, -1.9, 0, A, T, M.azulejo, M.rojo);
  muro('x', -1.9, 0.2, 3, A, T, M.verde, M.azulejo); muro('x', -1.9, 3, 5.5, A, T, M.verde, M.azulejo, [puertaH(4.2, A, 0.85)]);
  muro('z', 3, -1.9, 0, A, T, M.azulejo, M.azulejo);

  // Vigas vistas, como en las fotos
  for (let x = -4.4; x < 5.4; x += 1.2) caja(x, x + 0.13, A - 0.32, A - 0.16, -6.8, x < -1 ? -1.2 : 0, M.viga);
  for (let x = -4; x < 5.4; x += 1) caja(x, x + 0.13, T - 0.16, T, x < 2.5 ? -8.7 : -5.5, 0, M.viga);
  for (let x = -7; x < -5; x += 1) caja(x, x + 0.13, T - 0.16, T, -4.4, -1.2, M.viga);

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
    bano: puerta('z', 0.2, -0.65, A, 0.85, 1),
    A: puerta('x', -4.5, -1.6, A, 1, 1),
    B: puerta('z', 0.2, -3.2, A, 1, 1),
    C: puerta('z', -3.4, -2.6, A, 1, -1),
    banoA: puerta('z', 0.2, -6.6, A, 0.85, 1),
    banoB: puerta('x', -1.9, 4.2, A, 0.85, -1),
  };
  const llaves = new THREE.Group(); puertas.entrada.hoja.add(llaves);
  caja(0.9, 0.96, 1.1, 1.13, 0.035, 0.1, M.metal, { padre: llaves });
  caja(0.91, 0.95, 0.96, 1.1, 0.08, 0.09, color(0xd9b24a, { emissive: 0x3a2a08 }), { padre: llaves });

  // Línea de luz bajo la puerta de la C
  const rendija = caja(-3.31, -3.15, A + 0.005, A + 0.03, -3.07, -2.13, brillo(0xffc766));
  rendija.visible = false;

  /* ---------- Muebles ---------- */
  /* Marcos: paisajes casi todos. Solo los que tienen una segunda foto cambian, y solo cuando no miras. */
  const texFoto = {}; const tex = n => texFoto[n] ||= foto(n);
  const marcos = {};
  const marco = (id, w, h, x, y, z, ry, fotos) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
    caja(-w / 2 - 0.05, w / 2 + 0.05, -h / 2 - 0.05, h / 2 + 0.05, -0.02, 0.02, M.viga, { padre: g });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex(fotos[0]), emissive: 0xffffff, emissiveIntensity: 0.06 }));
    m.material.emissiveMap = m.material.map; m.position.z = 0.025; g.add(m);
    marcos[id] = { pos: g.position, fotos, foto: fotos[0], poner(n) { this.foto = n; m.material.map = m.material.emissiveMap = tex(n); } };
    fotos.forEach(tex);
  };
  const mm = n => 'marcos/' + n;
  marco('comedor', 1.2, 0.9, 1.88, 1.75, -4.3, -Math.PI / 2, ['cuadro1']);
  marco('tele', 0.8, 0.6, -0.8, 1.75, -6.69, 0, ['cuadro2']);
  marco('rellano1', 0.6, 0.8, -2.75, A + 1.6, -4.39, 0, [mm('vistas'), mm('los3')]);
  marco('rellano2', 0.6, 0.8, -0.45, A + 1.6, -4.39, 0, [mm('senda'), mm('espaldas')]);
  marco('rellano3', 0.54, 0.72, -3.29, A + 1.6, -3.85, Math.PI / 2, [mm('puente')]);
  marco('A', 0.8, 0.6, -4.29, A + 1.75, -7.2, Math.PI / 2, [mm('burro'), mm('cama')]);
  marco('B', 0.8, 0.6, 3.2, A + 1.6, -5.49, 0, [mm('lago')]);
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
  caja(-4.9, -4.1, 0, 0.45, -5.7, -3.5, flores, { col: true }); caja(-4.92, -4.7, 0.45, 0.95, -5.7, -3.5, flores);
  for (const z of [-5.82, -3.5]) caja(-4.9, -4.1, 0, 0.62, z, z + 0.12, M.rojo);
  caja(-2.2, -1.5, 0, 0.45, -5.9, -5.2, flores, { col: true }); caja(-2.2, -1.5, 0.45, 1, -5.9, -5.7, flores);
  caja(-3.5, -2.8, 0.4, 0.46, -5, -4.1, M.rojo); caja(-3.2, -3.1, 0, 0.4, -4.6, -4.5, M.rojo); chocar(-3.5, -2.8, 0, 0.46, -5, -4.1);
  caja(-4.93, -4.91, 1.2, 2.3, -5.6, -3, M.piedra);
  caja(0.4, 1.7, 0, 0.75, -6.7, -6.25, M.madera, { col: true }); caja(0.6, 1.5, 0.82, 1.35, -6.55, -6.48, M.negro);
  const pantalla = caja(0.63, 1.47, 0.85, 1.32, -6.48, -6.475, brillo(0x9db8d8)); pantalla.visible = false;
  caja(1.84, 1.92, 1.45, 1.85, -0.85, -0.5, M.blanco); caja(1.825, 1.84, 1.55, 1.7, -0.8, -0.55, M.negro); // cuadro de la luz, junto a la entrada
  caja(-4.7, -3.5, 0, 1.15, -6.72, -6.2, M.yeso, { col: true }); caja(-4.45, -3.75, 0.1, 0.75, -6.21, -6.18, M.negro);
  const fuego = caja(-4.3, -3.9, 0.12, 0.38, -6.18, -6.16, brillo(0xff7a1e));
  caja(-2.7, -1.8, 0, 0.55, -1.65, -1.16, M.viga, { col: true });
  // Cocina
  caja(4.85, 5.4, 0, 0.9, -6.1, -0.7, M.cemento, { col: true }); caja(2.75, 5.4, 0, 0.9, -6.7, -6.1, M.cemento, { col: true });
  caja(4.83, 4.86, 0.1, 0.75, -3.4, -2.8, M.blanco); caja(4.83, 4.86, 0.1, 0.8, -4.3, -3.7, M.negro);
  caja(4.95, 5.35, 0.9, 1.2, -2.2, -1.8, M.metal); caja(5, 5.4, 1.6, 2.2, -4.4, -3.6, M.rojo);
  caja(2.1, 2.7, 0, 1.8, -6.7, -6.05, M.blanco, { col: true });
  mesa(3, 4, -4.4, -3.2, 0, M.yeso);
  // Baños
  const espejo = color(0x8fa3a8);
  caja(2.15, 2.9, A, A + 0.55, -1.8, -0.1, M.blanco, { col: true }); caja(0.9, 1.5, A, A + 0.85, -1.82, -1.4, M.blanco, { col: true });
  caja(1.6, 2, A, A + 0.42, -0.6, -0.1, M.blanco, { col: true }); caja(0.95, 1.45, A + 1.2, A + 1.9, -1.82, -1.8, espejo);
  caja(5, 5.42, A, A + 0.85, -1.2, -0.6, M.blanco, { col: true }); caja(5.39, 5.41, A + 1.2, A + 1.9, -1.2, -0.6, espejo); caja(3.1, 3.5, A, A + 0.42, -0.6, -0.1, M.blanco, { col: true });
  caja(1.8, 2.5, A, A + 0.55, -7.8, -5.7, M.blanco, { col: true }); caja(0.9, 1.5, A, A + 0.85, -7.82, -7.4, M.blanco, { col: true }); caja(0.95, 1.45, A + 1.2, A + 1.9, -7.82, -7.8, espejo);
  // Armarios
  const armMat = mat(foto('armario'), 0);
  const armario = (x0, x1, z0, z1, cara) => {
    const m = Array(6).fill(M.viga); m[cara] = armMat;
    caja(x0, x1, A, A + 2, z0, z1, m, { col: true });
  };
  armario(-0.45, 0.1, -8.65, -7.4, 1); armario(1, 2.1, -5.5, -4.95, 4); armario(-5.3, -4.2, -4.4, -3.9, 4);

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
  const camas = { A: cama(-3.3, -7.9, 'colcha-a', Math.PI), B: cama(4.36, -4.6, 'colcha-b'), C: cama(-6.5, -2.8, 'colcha-c', Math.PI) };

  /* ---------- Exterior ---------- */
  caja(-40, 45, -0.3, -0.02, -0.1, 60, M.hierba);
  caja(-5.2, 9, -0.1, 0, 0, 13.5, M.cemento);
  // Porche con postes y mesa de merendero
  caja(-4.6, 5.5, 2.55, 2.7, 0.08, 2.3, M.viga);
  for (const x of [-4.4, -1.6, 2.6, 5.2]) caja(x, x + 0.16, 0, 2.55, 2.05, 2.21, M.madera, { col: true });
  mesa(3, 4.6, 0.7, 1.5, 0, M.madera); caja(3, 4.6, 0.38, 0.44, 1.75, 2, M.madera); 
  // Monte y terraza a la izquierda, a la altura de la planta alta
  const cuesta = [M.piedra, M.piedra, M.hierba, M.piedra, M.piedra, M.piedra];
  caja(-30, -5.15, 0, A - 0.18, -30, -4.2, cuesta); caja(-5.15, 2, 0, A - 0.3, -30, -9.3, cuesta); caja(2, 25, 0, A - 0.3, -30, -6.95, cuesta);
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
  tejado(-5.4, 5.9, -9.2, 0.7, 1.8); tejado(-8, -5.4, -5, -0.6, 1);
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
  const sombra = hacerBurro(1.1); sombra.visible = false;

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
    comedor: punto(0xffa64d, -1.4, 2.2, -3.6, 9), cocina: punto(0xffc98a, 3.7, 2.2, -3, 6),
    pasillo: punto(0xffa64d, -1.5, A + 2.2, -2.8, 6), bano: punto(0xfff0d0, 1.4, A + 2.2, -0.95, 4),
    A: punto(0xffa64d, -2, A + 2.1, -6.4, 7), B: punto(0xffa64d, 2.9, A + 2.1, -3.7, 6), C: punto(0xffc070, -5.3, A + 2.1, -2.7, 6),
    banoA: punto(0xfff0d0, 1.2, A + 2.2, -6.7, 3.5), banoB: punto(0xfff0d0, 4.2, A + 2.2, -0.95, 3.5), tele: punto(0x8fb4e8, 1.05, 1.15, -6.1, 6),
  };
  const bombillas = {};
  for (const k in luces) {
    if (k === 'tele') continue;
    const p = luces[k].position;
    bombillas[k] = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), brillo(0xffd9a0)); bombillas[k].position.set(p.x, p.y + 0.1, p.z); scene.add(bombillas[k]);
  }
  const faros = new THREE.SpotLight(0xffe6b0, 0, 24, 0.62, 0.6, 1); faros.position.set(4.6, 0.7, 7.9); faros.target.position.set(2, 1.6, 0); scene.add(faros, faros.target);
  const cielo = new THREE.HemisphereLight(0x51719f, 0x18202a, 1); scene.add(cielo);

  /* ---------- Personajes: caricaturas con sus rasgos (pelo, barba, pendientes, ropa del viaje) ---------- */
  /** Caja de esquinas redondeadas: r=0 caja, r=1 elipsoide. */
  function bola(w, h, d, r, m, x, y, z, padre) {
    const geo = new THREE.BoxGeometry(2, 2, 2, 7, 7, 7), p = geo.attributes.position, nn = geo.attributes.normal, a = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i); q.copy(a).normalize();
      nn.setXYZ(i, ...q.clone().lerp(new THREE.Vector3().fromBufferAttribute(nn, i), 1 - r).normalize().toArray());
      a.lerp(q, r); p.setXYZ(i, a.x * w / 2, a.y * h / 2, a.z * d / 2);
    }
    const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); padre.add(k); return k;
  }
  /** Cara dibujada en 64x64. */
  function cara(f, cerrados) {
    return lienzo(64, 64, g => {
      const el = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
      g.fillStyle = f.piel; g.fillRect(0, 0, 64, 64);
      el(13, 40, 8, 6, f.mejilla); el(51, 40, 8, 6, f.mejilla);
      if (f.barba) {
        g.save(); g.globalAlpha = f.barba; g.fillStyle = '#2a1d18';
        g.beginPath(); g.moveTo(0, 34); g.quadraticCurveTo(10, 46, 20, 45); g.quadraticCurveTo(32, 39, 44, 45); g.quadraticCurveTo(54, 46, 64, 34); g.lineTo(64, 64); g.lineTo(0, 64); g.fill(); g.restore();
        for (let i = 0; i < 260 * f.barba; i++) { g.fillStyle = 'rgba(25,15,12,.35)'; g.fillRect(azar() * 64, 45 + azar() * 19, 1, 1); }
      }
      for (const s of [-1, 1]) {
        const x = 32 + s * 13;
        if (cerrados) { g.strokeStyle = '#2a1712'; g.lineWidth = 2; g.beginPath(); g.arc(x, 27, 5.5, 0.3, 2.8); g.stroke(); }
        else {
          const a = f.ojo;
          el(x, 29, 7, a, '#f4efe8'); el(x, 29, 3.3, Math.min(a, 3.6), f.iris); el(x, 29, 1.7, 1.9, '#0c0706'); g.fillStyle = '#fff'; g.fillRect(x - 2, 27, 1, 1);
          g.strokeStyle = '#20120e'; g.lineWidth = f.pestanas ? 2.4 : 1.6; g.beginPath(); g.ellipse(x, 29, 7, a, 0, Math.PI, 2 * Math.PI); g.stroke();
          if (f.pestanas) { g.beginPath(); g.moveTo(x + s * 6.5, 28); g.lineTo(x + s * 9, 25); g.stroke(); }
        }
        g.strokeStyle = f.pelo; g.lineWidth = f.ceja; g.beginPath(); g.moveTo(x - s * 7, 21.5); g.quadraticCurveTo(x + s * 2, f.arco, x + s * 9, 21.5); g.stroke();
      }
      g.strokeStyle = 'rgba(90,45,30,.55)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(34, 28); g.lineTo(36, 40); g.quadraticCurveTo(32, 43, 28, 40.5); g.stroke();
      if (f.sonrisa) {
        g.fillStyle = f.labio; g.beginPath(); g.moveTo(21, 48); g.quadraticCurveTo(32, 51, 43, 48); g.quadraticCurveTo(32, 61, 21, 48); g.fill();
        g.fillStyle = '#f6f2ea'; g.beginPath(); g.moveTo(23.5, 49.3); g.quadraticCurveTo(32, 51.5, 40.5, 49.3); g.quadraticCurveTo(32, 56.5, 23.5, 49.3); g.fill();
      } else { el(32, 50, f.boca, 1.7, f.labio); el(32, 52, f.boca - 2, 1.5, f.labio); g.fillStyle = 'rgba(60,20,18,.8)'; g.fillRect(32 - f.boca, 50, f.boca * 2, 1); }
    });
  }
  const cuadros = lienzo(32, 32, g => { g.fillStyle = '#2b4a5e'; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(10,20,40,.55)'; g.fillRect(0, 0, 8, 32); g.fillRect(16, 0, 8, 32); g.fillRect(0, 0, 32, 8); g.fillRect(0, 16, 32, 8); });
  function persona(f) {
    const g = new THREE.Group(), cu = new THREE.Group(); scene.add(g); g.add(cu); cu.scale.setScalar(f.alto / 1.74);
    const ropa = color(f.ropa), hombro = color(f.hombro ?? f.ropa), pant = f.pantalon === 'cuadros' ? new THREE.MeshLambertMaterial({ map: cuadros }) : color(f.pantalon);
    const pelo = color(f.pelo), piel = color(f.piel), an = f.ancho;
    const miembro = (x, y, w, l, m, pie) => {
      const p = new THREE.Group(); p.position.set(x, y, 0); cu.add(p); bola(w, l, w * 1.05, 0.35, m, 0, -l / 2 + 0.03, 0, p);
      if (pie) bola(0.12, 0.1, 0.27, 0.4, color(f.zapato), 0, -l + 0.03, 0.05, p); else bola(0.085, 0.12, 0.09, 0.6, piel, 0, -l, 0, p);
      return p;
    };
    const piernas = [-1, 1].map(s => miembro(s * 0.095, 0.82, 0.165, 0.8, pant, true));
    bola(an * 0.86, 0.3, 0.22, 0.35, pant, 0, 0.88, 0, cu); bola(an, 0.58, 0.25, 0.4, ropa, 0, 1.13, 0, cu);
    bola(an * 1.06, 0.2, 0.24, 0.6, hombro, 0, 1.34, 0, cu);
    const brazos = [-1, 1].map(s => { const b = miembro(s * (an / 2 + 0.03), 1.37, 0.115, 0.56, ropa); b.rotation.z = s * 0.1; return b; });
    bola(0.11, 0.14, 0.11, 0.5, piel, 0, 1.44, 0, cu);
    const cab = new THREE.Group(); cab.position.y = 1.47; cu.add(cab);
    const abierta = new THREE.MeshLambertMaterial({ map: cara(f, false) }), dormida = new THREE.MeshLambertMaterial({ map: cara(f, true) });
    const h = bola(f.cara, 0.3, 0.25, 0.42, [piel, piel, piel, piel, abierta, piel], 0, 0.15, 0, cab);
    for (const s of [-1, 1]) bola(0.03, 0.07, 0.05, 0.6, piel, s * f.cara * 0.49, 0.14, -0.01, cab);
    const aro = color(f.aro ?? 0, { emissive: f.aro ?? 0, emissiveIntensity: 0.25 });
    const B = (w, hh, d, x, y, z, r = 0.6, m = pelo) => bola(w, hh, d, r, m, x, y, z, cab);
    f.peinado(B, { cab, aro, color });
    const capucha = new THREE.Group(); cab.add(capucha); capucha.visible = false;
    bola(0.33, 0.12, 0.33, 0.6, ropa, 0, 0.32, -0.02, capucha); bola(0.33, 0.42, 0.14, 0.5, ropa, 0, 0.14, -0.13, capucha);
    for (const s of [-1, 1]) bola(0.07, 0.4, 0.28, 0.5, ropa, s * 0.145, 0.13, -0.01, capucha);
    const movil = caja(-0.04, 0.04, -0.68, -0.52, 0.04, 0.055, brillo(0x9fc4ff), { padre: brazos[1] }); movil.visible = false;
    return {
      g, cab, capucha, movil, piernas, brazos, cu, atento: true,
      ojos(si) { h.material[4] = si ? abierta : dormida; },
      andar(k) { const a = Math.sin(k) * 0.5; piernas[0].rotation.x = a; piernas[1].rotation.x = -a; brazos[0].rotation.x = -a * 0.7; brazos[1].rotation.x = a * 0.7; },
      dePie(x, y, z, ry = 0) { g.rotation.set(0, ry, 0); g.position.set(x, y, z); cab.rotation.set(0, 0, 0); this.andar(0); this.atento = true; g.visible = true; },
      sentado(x, z, ry) { this.dePie(x, -0.36, z, ry); for (const p of piernas) p.rotation.x = -1.45; for (const b of brazos) b.rotation.x = -0.6; },
      /** Tumbado boca arriba; `cabeza` = +1/-1 según a qué lado de x queda la cabeza. */
      tumbado(x, y, z, cabeza) { g.rotation.order = 'YXZ'; g.rotation.set(-Math.PI / 2, -cabeza * Math.PI / 2, 0); g.position.set(x - cabeza * 0.85, y, z); cab.rotation.set(0, 0, 0); this.andar(0); this.atento = false; g.visible = true; },
    };
  }
  const hugo = persona({ alto: 1.78, ancho: 0.42, cara: 0.235, piel: '#c98f6b', mejilla: 'rgba(170,90,65,.25)', pelo: '#15100f', iris: '#4a2c18', ojo: 4.2, ceja: 3.2, arco: 17.5, barba: 0.28, labio: '#a85f56', boca: 7,
    ropa: 0x23292d, hombro: 0x4d595c, pantalon: 'cuadros', zapato: 0xc9c9c4, aro: 0xc8ccd2,
    peinado(B, { cab, aro }) { // lados cortos, flequillo ondulado, aros
      B(0.245, 0.17, 0.2, 0, 0.23, -0.045, 0.5);
      for (const [x, y, z, t] of [[-0.085, 0.31, 0.06, 0.11], [0, 0.325, 0.08, 0.12], [0.085, 0.31, 0.06, 0.11], [-0.05, 0.335, -0.02, 0.14], [0.05, 0.335, -0.02, 0.14], [0, 0.32, -0.09, 0.15], [-0.065, 0.275, 0.115, 0.065], [0.02, 0.28, 0.122, 0.07], [0.08, 0.28, 0.11, 0.06]]) B(t, t * 0.8, t, x, y, z, 0.8);
      for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 5, 12), aro); a.position.set(s * 0.122, 0.085, 0); a.rotation.y = Math.PI / 2; cab.add(a); }
    } });
  const oscar = persona({ alto: 1.82, ancho: 0.46, cara: 0.225, piel: '#d3a181', mejilla: 'rgba(180,100,80,.2)', pelo: '#17110f', iris: '#5a3a22', ojo: 4, ceja: 3.6, arco: 18.5, barba: 0.42, labio: '#a5645c', boca: 7.5,
    ropa: 0x2d3035, pantalon: 0x4a4d52, zapato: 0x26262a,
    peinado(B) { // corto por los lados y tupé hacia arriba
      B(0.236, 0.18, 0.21, 0, 0.23, -0.04, 0.45); B(0.215, 0.09, 0.22, 0, 0.3, -0.005, 0.7);
      for (const [x, t] of [[-0.075, 0.06], [-0.03, 0.075], [0.02, 0.085], [0.07, 0.07]]) B(0.065, t, 0.1, x, 0.315, 0.075, 0.85).rotation.set(-0.5, 0, -x * 3);
    } });
  const roge = persona({ alto: 1.67, ancho: 0.36, cara: 0.215, piel: '#dba98a', mejilla: 'rgba(205,105,90,.3)', pelo: '#2c1813', iris: '#4b2d1b', ojo: 4.4, ceja: 2.6, arco: 17, barba: 0, pestanas: true, labio: '#b5605c', sonrisa: true,
    ropa: 0x61404a, pantalon: 0x3a2526, zapato: 0x2a2425,
    peinado(B, { color }) { // melena larga con raya en medio y gafas de sol en la cabeza
      B(0.245, 0.14, 0.25, 0, 0.275, -0.015, 0.6); B(0.27, 0.5, 0.11, 0, 0.05, -0.115, 0.4);
      for (const s of [-1, 1]) { B(0.065, 0.5, 0.17, s * 0.122, 0.03, -0.02, 0.5); B(0.06, 0.12, 0.05, s * 0.085, 0.25, 0.1, 0.7); }
      const n = color(0x0b0b0d); for (const s of [-1, 1]) B(0.095, 0.055, 0.03, s * 0.055, 0.335, 0.095, 0.5, n); B(0.2, 0.012, 0.02, 0, 0.345, 0.1, 0.2, n);
    } });
  const lidia = persona({ alto: 1.68, ancho: 0.35, cara: 0.212, piel: '#d9a88b', mejilla: 'rgba(200,110,95,.25)', pelo: '#1a1110', iris: '#3d2416', ojo: 5.4, ceja: 2.6, arco: 16.5, barba: 0, pestanas: true, labio: '#b8646a', boca: 5.5,
    ropa: 0x9a93a6, pantalon: 0x7d768c, zapato: 0xd8d8d0, aro: 0xd9b24a,
    peinado(B, { aro }) { // pelo recogido y pendientes dorados
      B(0.238, 0.16, 0.24, 0, 0.255, -0.03, 0.6); B(0.23, 0.2, 0.1, 0, 0.17, -0.1, 0.5); B(0.13, 0.13, 0.13, 0, 0.36, -0.13, 0.9);
      for (const s of [-1, 1]) B(0.012, 0.07, 0.012, s * 0.11, 0.065, 0.005, 0.3, aro);
    } });
  { // Escayola en el pie DERECHO (la de verdad la lleva en el izquierdo) y muleta en la otra mano
    const m = new THREE.Group(); m.position.set(0.3, 0, 0.06); lidia.cu.add(m);
    caja(-0.015, 0.015, 0, 1.15, -0.015, 0.015, M.metal, { padre: m }); caja(-0.02, 0.02, 0.78, 0.82, -0.02, 0.14, color(0x2f5d8a), { padre: m }); caja(-0.05, 0.05, 1.08, 1.2, -0.05, 0.02, color(0x2f5d8a), { padre: m });
    const yeso = color(0xf4f1e8, { emissive: 0xf4f1e8, emissiveIntensity: 0.12 }), pie = lidia.piernas[0];
    bola(0.2, 0.42, 0.21, 0.35, yeso, 0, -0.56, 0.01, pie); bola(0.18, 0.15, 0.31, 0.4, yeso, 0, -0.755, 0.06, pie);
    bola(0.13, 0.06, 0.06, 0.7, color(0xd9a88b), 0, -0.77, 0.21, pie); // los dedos asomando
    lidia.g.visible = false;
  }

  // El burro, de cerca y por la ventana de la entrada
  const susto = new THREE.Group(); susto.scale.setScalar(1.12); susto.position.set(-0.5, 1.42, 0.42); susto.rotation.y = Math.PI; susto.visible = false; scene.add(susto);
  {
    const gris = color(0x6b5f57), claro = color(0xcfc4b4), blanco = color(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.35 }), osc = color(0x0b0908);
    bola(0.34, 0.42, 0.36, 0.6, gris, 0, 0.1, 0, susto); bola(0.25, 0.3, 0.34, 0.6, claro, 0, -0.14, 0.16, susto); bola(0.3, 0.7, 0.4, 0.4, gris, 0, -0.3, -0.3, susto);
    for (const s of [-1, 1]) {
      const o = bola(0.1, 0.4, 0.07, 0.7, gris, s * 0.14, 0.42, -0.04, susto); o.rotation.z = -s * 0.3;
      bola(0.11, 0.11, 0.06, 1, blanco, s * 0.1, 0.13, 0.17, susto); bola(0.05, 0.06, 0.04, 1, osc, s * 0.095, 0.125, 0.195, susto);
      bola(0.045, 0.06, 0.03, 1, osc, s * 0.06, -0.08, 0.32, susto);
    }
    for (let i = -2; i <= 2; i++) bola(0.034, 0.05, 0.03, 0.3, blanco, i * 0.036, -0.2, 0.315, susto);
    bola(0.13, 0.2, 0.1, 0.6, osc, 0, 0.36, 0.06, susto);
  }

  /* Todas las cajas quietas se funden en una malla por material: de cientos de dibujados a unas decenas. */
  for (const m of [rendija, fuego, luzLejana, pantalla]) m.userData.fija = false;
  const lotes = new Map();
  for (const m of scene.children.filter(o => o.userData.fija)) {
    const g = m.geometry, P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv;
    for (let f = 0; f < 6; f++) {
      const k = Array.isArray(m.material) ? m.material[f] : m.material;
      if (!lotes.has(k)) lotes.set(k, { p: [], n: [], u: [], i: [] });
      const l = lotes.get(k), b = l.p.length / 3;
      for (let v = f * 4; v < f * 4 + 4; v++) {
        l.p.push(P.getX(v) + m.position.x, P.getY(v) + m.position.y, P.getZ(v) + m.position.z);
        l.n.push(Q.getX(v), Q.getY(v), Q.getZ(v)); l.u.push(U.getX(v), U.getY(v));
      }
      l.i.push(b, b + 2, b + 1, b + 2, b + 3, b + 1);
    }
    scene.remove(m); g.dispose();
  }
  for (const [k, l] of lotes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(l.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(l.u, 2)); g.setIndex(l.i);
    scene.add(new THREE.Mesh(g, k));
  }
  scene.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) o.castShadow = o.receiveShadow = true; });

  return { pantalla, susto, lejos, muros, puertas, llaves, rendija, camas, bultos, burro, sombra, faros, faroMat, luces, bombillas, cielo, luzLejana, fuego, coche, marcos, hugo, oscar, roge, lidia };
}
