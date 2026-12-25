/* Convierte un tramo de tramos.js en escenario: relieve, calles, casas, árboles, alambrado y carteles. */
(() => {
'use strict';
const T = THREE, TAU = Math.PI * 2;
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const C = {
  asfalto: '#8E93A0', vereda: '#D5D7D6', cordon: '#EEF0EE', pasto: '#A9CB5C', patio: '#BFD07A', tierra: '#D9B582', huella: '#C79C6B', guadal: '#F0D9A6',
  blanco: '#F6F8F8', rojo: '#E0262F', azul: '#2F62C9', amarillo: '#F7C928', verde: '#2E9B57', negro: '#2B2F38', chapa: '#A9BAC6', teja: '#CF6247', madera: '#A67A4C', agua: '#7FC3E6', poste: '#8A7560', gris: '#A8AEB6',
};
for (const k in C) C[k] = hex(C[k]);
const PAREDES = ['#F7F5EF', '#F5E08E', '#F2AE97', '#A9D4EA', '#AEDDBF', '#D27457', '#D3D7DC', '#F7F5EF', '#EBC99A', '#C9B6DE'].map(hex);
const TECHOS = ['#A9BAC6', '#CF6247', '#8FA3B0', '#C9CDD0', '#7FA58C'].map(hex);

class Malla {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  tri(a, b, c, col, id, ua, ub, uc) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const B = Malla.blanco;
    for (const [v, w] of [[a, ua || B], [b, ub || B], [c, uc || B]]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.u.push(w[0], w[1]); this.c.push(col[0], col[1], col[2]); this.i.push(id); }
  }
  // a, b abajo; c, d arriba. r = celda del atlas [u0, v0, u1, v1]
  quad(a, b, c, d, col, id, r) {
    const A = r && [r[0], r[1]], B = r && [r[2], r[1]], Cc = r && [r[2], r[3]], D = r && [r[0], r[3]];
    this.tri(a, b, c, col, id, A, B, Cc); this.tri(a, c, d, col, id, A, Cc, D);
  }
  caja(cx, y, cz, w, h, d, ang, col, id, techo) {
    const s = Math.sin(ang), c = Math.cos(ang), q = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [cx + a * c + b * s, cz - a * s + b * c]);
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; this.quad([b[0], y, b[1]], [a[0], y, a[1]], [a[0], y + h, a[1]], [b[0], y + h, b[1]], col, id); }
    this.quad([q[0][0], y + h, q[0][1]], [q[3][0], y + h, q[3][1]], [q[2][0], y + h, q[2][1]], [q[1][0], y + h, q[1][1]], techo || col, id);
  }
  tubo(a, b, r0, r1, lados, col, id, tapa) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), e = B.clone().sub(A).normalize(), u = Math.abs(e.y) > .9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
    const v = e.clone().cross(u).normalize(), w = e.clone().cross(v), pt = (o, r, k) => { const t = k / lados * TAU; return [o.x + (v.x * Math.cos(t) + w.x * Math.sin(t)) * r, o.y + (v.y * Math.cos(t) + w.y * Math.sin(t)) * r, o.z + (v.z * Math.cos(t) + w.z * Math.sin(t)) * r]; };
    for (let k = 0; k < lados; k++) {
      this.quad(pt(A, r0, k + 1), pt(A, r0, k), pt(B, r1, k), pt(B, r1, k + 1), col, id);
      if (tapa) { this.tri(b, pt(B, r1, k + 1), pt(B, r1, k), tapa, id); this.tri(a, pt(A, r0, k), pt(A, r0, k + 1), tapa, id); }
    }
  }
  bola(x, y, z, rx, ry, rz, col, id, az, det = 1) {
    const g = new T.IcosahedronGeometry(1, det).attributes.position, m = new Map();
    const v = i => { const k = [g.getX(i), g.getY(i), g.getZ(i)], q = k.map(a => a.toFixed(3)).join(); if (!m.has(q)) m.set(q, az ? .84 + az() * .3 : 1); const f = m.get(q); return [x + k[0] * rx * f, y + k[1] * ry * f, z + k[2] * rz * f]; };
    for (let i = 0; i < g.count; i += 3) this.tri(v(i), v(i + 1), v(i + 2), col, id);
  }
  aplanar() { for (let i = 0; i < this.n.length; i += 3) { this.n[i] = this.n[i + 2] = 0; this.n[i + 1] = 1; } } // luz pareja y sin aristas internas
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('aColor', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aId', new T.Float32BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}
Malla.blanco = [.004, .996];
let cuenta = 0; const nid = () => (cuenta = (cuenta + .61803) % 1) * .98 + .01;

/* Atlas: fachadas, paneles, carteles */
class Atlas {
  constructor(N = 2048) { this.N = N; this.c = lienzoNuevo(N, N); this.g = this.c.getContext('2d'); this.g.fillStyle = '#fff'; this.g.fillRect(0, 0, N, N); this.x = 24; this.y = 2; this.h = 0; }
  celda(w, h, f) {
    if (this.x + w + 2 > this.N) { this.x = 2; this.y += this.h + 3; this.h = 0; }
    if (this.y + h > this.N) throw new Error('El atlas de carteles no alcanza');
    const g = this.g; g.save(); g.translate(this.x, this.y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(g, w, h); g.restore();
    const r = [(this.x + 1) / this.N, 1 - (this.y + h - 1) / this.N, (this.x + w - 1) / this.N, 1 - (this.y + 1) / this.N];
    this.x += w + 3; this.h = Math.max(this.h, h); return r;
  }
  textura() { const t = new T.CanvasTexture(this.c); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; return t; }
}
function trazoRect(g, x, y, w, h, r, col = '#262b36', gr = 3) {
  g.strokeStyle = col; g.lineWidth = gr; g.lineCap = 'round';
  for (const [a, b, c, d] of [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]]) {
    const j = () => (r() - .5) * 3; g.beginPath(); g.moveTo(a + j(), b + j()); g.quadraticCurveTo((a + c) / 2 + j(), (b + d) / 2 + j(), c + j(), d + j()); g.stroke();
  }
}
function ventana(g, x, y, w, h, r, vidrio = '#4B6A8C') {
  g.fillStyle = '#fff'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = vidrio; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(235,245,255,.75)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + w * (.15 + i * .16), y + h * .75); g.lineTo(x + w * (.4 + i * .16), y + h * .2); g.stroke(); }
  g.fillStyle = '#fff'; g.fillRect(x + w / 2 - 2, y, 4, h); trazoRect(g, x - 4, y - 4, w + 8, h + 8, r);
}
function puerta(g, x, y, w, h, r, col) { g.fillStyle = col; g.fillRect(x, y, w, h); trazoRect(g, x, y, w, h, r); trazoRect(g, x + w * .2, y + h * .12, w * .6, h * .3, r, '#262b36', 2); g.fillStyle = '#262b36'; g.fillRect(x + w * .78, y + h * .52, 5, 5); }
/* guarda pampa escalonada, como la de fajas y ponchos */
function guarda(g, w, h, fondo, a, b) {
  g.fillStyle = fondo; g.fillRect(0, 0, w, h); const u = h / 9, P = u * 10;
  for (let x = -P; x < w + P; x += P) for (let k = 0; k < 4; k++) {
    g.fillStyle = a; g.fillRect(x + P / 2 - u * (4 - k), h / 2 - u * (k + .5), u * (8 - 2 * k), u); g.fillRect(x + P / 2 - u * (4 - k), h / 2 + u * (k - .5), u * (8 - 2 * k), u);
    g.fillStyle = b; g.fillRect(x + P / 2 - u * (2 - k), h / 2 - u * (k + .5), Math.max(0, u * (4 - 2 * k)), u); g.fillRect(x + P / 2 - u * (2 - k), h / 2 + u * (k - .5), Math.max(0, u * (4 - 2 * k)), u);
  }
  g.fillStyle = a; g.fillRect(0, 0, w, u * .7); g.fillRect(0, h - u * .7, w, u * .7);
}
function letrero(g, w, h, txt, fondo, tinta, r, peso = 700) {
  g.fillStyle = fondo; g.fillRect(0, 0, w, h); trazoRect(g, 5, 5, w - 10, h - 10, r, tinta, 3);
  g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle'; let t = h * .62; do { g.font = `${peso} ${t}px Overpass`; t -= 1; } while (g.measureText(txt).width > w - 28);
  g.fillText(txt, w / 2, h * .56);
}

/* Índice de segmentos: distancia al borde de la calle más cercana */
class Red {
  constructor(paso) { this.paso = paso; this.m = new Map(); }
  poner(a, b, dato) { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (this.paso / 2))), v = new Set(); for (let k = 0; k <= n; k++) v.add(Math.floor((a[0] + (b[0] - a[0]) * k / n) / this.paso) + ',' + Math.floor((a[1] + (b[1] - a[1]) * k / n) / this.paso)); for (const q of v) { if (!this.m.has(q)) this.m.set(q, []); this.m.get(q).push([a, b, dato]); } }
  cerca(x, z, r = 1) {
    const cx = Math.floor(x / this.paso), cz = Math.floor(z / this.paso); let mejor = [1e9, null];
    for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) for (const [a, b, d] of this.m.get(i + ',' + j) || []) {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), q = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) - d[0];
      if (q < mejor[0]) mejor = [q, d];
    } return mejor;
  }
}
/* Festividades: qué queda tirado en la calle. Cada cosa tiene nombre y forma propia, así no depende del color. */
const FIESTAS = [
  { id: '', nombre: 'Un día cualquiera', cosas: [] },
  { id: 'navidad', nombre: 'Navidad', colores: ['#E0262F', '#F7C928', '#2E9B57', '#F6F8F8'], cosas: [{ nombre: 'Sidra', forma: 'charco', mu: .36, colores: ['#F3E08A'] }, { nombre: 'Papel de regalo', forma: 'papeles', mu: .46, colores: ['#E0262F', '#2E9B57', '#F7C928', '#F6F8F8'] }] },
  { id: 'artesanos', nombre: 'Feria de artesanos', colores: ['#C96A3B', '#F6F8F8', '#2F62C9', '#F7C928'], cosas: [{ nombre: 'Cuentas de collar', forma: 'puntos', mu: .34, colores: ['#2F62C9', '#E0262F', '#F7C928', '#F6F8F8', '#2B2F38'] }, { nombre: 'Viruta', forma: 'papeles', mu: .48, colores: ['#E8C98E', '#D2A868'] }] },
  { id: 'colectividades', nombre: 'Día de las colectividades', colores: ['#F6F8F8'], cosas: [{ nombre: 'Aceite', forma: 'charco', mu: .3, colores: ['#4A4038'] }, { nombre: 'Arroz', forma: 'puntos', mu: .42, colores: ['#F6F8F8', '#F3E08A'] }] },
  { id: 'carnaval', nombre: 'Carnaval', colores: ['#E0262F', '#F7C928', '#2F62C9', '#2E9B57', '#7B4FA3', '#F08BB0'], cosas: [{ nombre: 'Espuma', forma: 'espuma', mu: .38, colores: ['#F6F8F8'] }, { nombre: 'Agua', forma: 'charco', mu: .5, colores: ['#7FC3E6'] }] },
];
const pares = (v, k = .1) => { const o = []; for (let i = 0; i < v.length; i += 2) o.push([v[i] * k, v[i + 1] * k]); return o; };

/* Parte del mundo que usa la física: no necesita dibujo */
function trazarPista(t, fiestaId = '') {
  const fiesta = FIESTAS.find(f => f.id === fiestaId);
  const calles = t.tipo === 'calles', circuito = t.tipo === 'circuito', eje = pares(t.eje), n = eje.length, cerrado = calles || circuito, r = azarCon(t.id.length * 977 + n);
  const en = i => cerrado ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i));
  const tan = [], k = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = eje[en(i - 1)], b = eje[en(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); tan.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); }
  for (let i = 0; i < n; i++) { const a = tan[en(i - 1)], b = tan[en(i + 1)]; k[i] = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) / 6; } // positivo: dobla a la derecha
  const hw = t.ancho / 2, base = hw + (calles ? 2.2 : circuito ? 9 : 6.5), limI = new Float32Array(n), limD = new Float32Array(n);
  for (let i = 0; i < n; i++) { limI[i] = k[i] < 0 ? Math.min(base, .8 / -k[i]) : base; limD[i] = k[i] > 0 ? Math.min(base, .8 / k[i]) : base; }
  for (const L of [limI, limD]) { const o = L.slice(); for (let i = 0; i < n; i++) for (let j = -3; j <= 3; j++) L[i] = Math.min(L[i], o[en(i + j)] + Math.abs(j) * .5); }
  if (circuito) for (let i = 0; i < n; i++) { // el guardarraíl no puede pisar otra parte de la pista
    let d = 1e9; for (let j = 0; j < n; j += 2) { const s = Math.abs(i - j); if (Math.min(s, n - s) > 40) d = Math.min(d, Math.hypot(eje[i][0] - eje[j][0], eje[i][1] - eje[j][1])); }
    limI[i] = Math.max(hw + 1.6, Math.min(limI[i], d / 2 - .6)); limD[i] = Math.max(hw + 1.6, Math.min(limD[i], d / 2 - .6));
  }
  const sup = new Uint8Array(n); { let c = 0; for (let i = 0; i < n; i++) { while (c + 1 < t.sup.length && t.sup[c + 1][0] <= i) c++; sup[i] = t.sup[c][1]; } }

  const recto = (i, m) => { for (let j = -m; j <= m; j++) if (Math.abs(k[en(i + j)]) > .004) return false; return true; };
  const lomas = [], guadales = [];
  if (!cerrado) for (let i = 70; i < n - 60; i += 60 + Math.floor(r() * 50)) {
    if (!recto(i, 9)) continue;
    if (r() < .62) lomas.push({ i, x: eje[i][0], z: eje[i][1], d: tan[i], a: r() < .7 ? .9 + r() * .6 : -(.5 + r() * .4), s: 7.5 + r() * 4 });
    else guadales.push({ i0: i, i1: i + 4 + Math.floor(r() * 6), lado: r() < .5 ? -1 : 1 });
  }
  // lo que quedó tirado ocupa media calzada: se esquiva por el otro lado
  if (fiesta.cosas.length) for (let i = 45; i < n - 50; i += 45 + Math.floor(r() * 55)) {
    const i1 = i + 4 + Math.floor(r() * 5), cosa = Math.floor(r() * fiesta.cosas.length), ld = r() < .5 ? -1 : 1; let libre = true;
    for (let j = i - 4; j <= i1 + 4; j++) if (Math.abs(k[en(j)]) > .012) libre = false;
    if (libre && !lomas.some(l => Math.abs(l.i - i) < 16) && !guadales.some(g => Math.abs(g.i0 - i) < 20)) guadales.push({ i0: i, i1, lado: ld, cosa, mu: fiesta.cosas[cosa].mu, nombre: fiesta.cosas[cosa].nombre });
  }
  const celdaL = new Map(); for (const l of lomas) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = (Math.floor(l.x / 60) + a) + ',' + (Math.floor(l.z / 60) + b); if (!celdaL.has(q)) celdaL.set(q, []); celdaL.get(q).push(l); } }

  const A = t.alt, exag = cerrado ? 1 : 1.7, V = (i, j) => A.v[Math.max(0, Math.min(A.nz - 1, j)) * A.nx + Math.max(0, Math.min(A.nx - 1, i))];
  function altura(x, z) {
    const u = (x - A.x0) / A.paso, w = (z - A.z0) / A.paso, i = Math.round(u), j = Math.round(w), a = u - i, b = w - j;
    const p = [.5 * (.5 - a) ** 2, .75 - a * a, .5 * (.5 + a) ** 2], q = [.5 * (.5 - b) ** 2, .75 - b * b, .5 * (.5 + b) ** 2]; let h = 0;
    for (let m = 0; m < 3; m++) for (let l = 0; l < 3; l++) h += p[l] * q[m] * V(i + l - 1, j + m - 1);
    h *= .1 * exag;
    const L = celdaL.get(Math.floor(x / 60) + ',' + Math.floor(z / 60));
    if (L) for (const o of L) { const dx = x - o.x, dz = z - o.z, s = dx * o.d[0] + dz * o.d[1], c = dx * -o.d[1] + dz * o.d[0]; h += o.a * Math.exp(-s * s / (2 * o.s * o.s) - (c / 16) ** 4); }
    return h;
  }
  const nombreEn = i => { let o = t.nombres.length && cerrado ? t.nombres[t.nombres.length - 1][1] : t.nombres[0] ? t.nombres[0][1] : ''; for (const [a, q] of t.nombres) if (a <= i) o = q; return o; };

  /* hoja de ruta: curvas ordenadas de 1 (cerrada) a 6 (casi a fondo) */
  const notas = [];
  for (let i = cerrado ? 8 : 12; i < n - 4;) {
    if (Math.abs(k[i]) < .009) { i++; continue; }
    const s = Math.sign(k[i]); let j = i, g = 0, mx = 0; while (j < n - 1 && Math.sign(k[j]) === s && Math.abs(k[j]) > .006) { g += k[j] * 3; mx = Math.max(mx, Math.abs(k[j])); j++; }
    if (Math.abs(g) > .2) { const R = 1 / mx, cat = R < 11 ? 1 : R < 18 ? 2 : R < 30 ? 3 : R < 48 ? 4 : R < 75 ? 5 : 6, a = nombreEn(en(i - 6)), b = nombreEn(en(j + 8)); notas.push({ i, fin: j, lado: s, cat, ang: Math.abs(g), calle: b !== a ? b : '' }); }
    i = Math.max(j, i + 1);
  }
  for (const l of lomas) notas.push({ i: l.i - 3, fin: l.i + 2, aviso: l.a > 0 ? 'Loma' : 'Badén' });
  for (const g of guadales) notas.push({ i: g.i0, fin: g.i1, aviso: g.nombre || 'Guadal', lado: g.lado, mancha: !!g.mu });
  notas.sort((a, b) => a.i - b.i);

  return { t, fiesta, calles, circuito, cerrado, eje, n, en, tan, k, hw, limI, limD, sup, lomas, guadales, altura, notas, nombreEn, largo: n * 3 };
}

function construir(pista, mat) {
  const { t, calles, circuito, cerrado, eje, n, en, tan, hw, altura } = pista, r = azarCon(n * 31 + 5), grupo = new T.Group();
  const red = new Red(30); for (const [w, s, p] of t.calles) { const q = pares(p); for (let i = 1; i < q.length; i++) red.poner(q[i - 1], q[i], [w / 2, s]); }
  const guia = new Red(60); for (let i = 0; i < n - (cerrado ? 0 : 1); i++) guia.poner(eje[i], eje[en(i + 1)], [0, i]);
  const lejos = new Red(400); for (let i = 0; i < n - 8; i += 8) lejos.poner(eje[i], eje[i + 8], [0, i]);
  const trozos = new Map(), M = (x, z) => { const q = Math.floor(x / 340) + ',' + Math.floor(z / 340); if (!trozos.has(q)) trozos.set(q, new Malla()); return trozos.get(q); };
  const lado = (i, d) => { const e = Math.floor(i), f = (i - e) * 3, p = eje[en(e)], v = tan[en(e)]; return [p[0] - v[1] * d + v[0] * f, p[1] + v[0] * d + v[1] * f]; }; // d positivo: a la derecha
  const P = (x, z, y = 0) => [x, altura(x, z) + y, z];
  const at = new Atlas();

  /* ---- atlas ---- */
  const fach = [];
  for (let v = 0; v < 6; v++) fach.push(at.celda(250, 110, (g, w, h) => {
    const col = ['#8A5A3A', '#2E6E57', '#3A568A', '#B8B8B8', '#A33C34', '#5B4636'][v]; g.fillStyle = 'rgba(120,120,130,.35)'; g.fillRect(0, h - 12, w, 12);
    if (v === 3) { g.fillStyle = '#C6CCD2'; g.fillRect(14, 28, 120, 82); g.strokeStyle = '#6b7480'; g.lineWidth = 2; for (let y = 36; y < 108; y += 8) { g.beginPath(); g.moveTo(14, y); g.lineTo(134, y + r() * 2); g.stroke(); } trazoRect(g, 14, 28, 120, 82, r); puerta(g, 156, 36, 32, 74, r, col); ventana(g, 204, 42, 32, 34, r); }
    else if (v === 4) { ventana(g, 16, 34, 88, 56, r, '#7FA9BE'); puerta(g, 118, 34, 34, 76, r, col); ventana(g, 166, 34, 70, 56, r, '#7FA9BE'); g.fillStyle = col; g.fillRect(8, 8, w - 16, 18); trazoRect(g, 8, 8, w - 16, 18, r); }
    else { const px = [104, 20, 186, 0, 0, 104][v]; puerta(g, px, 36, 36, 74, r, col); if (px > 90) ventana(g, 28, 40, 50, 38, r); if (px < 170) ventana(g, 172, 40, 50, 38, r); if (px < 60) ventana(g, 88, 40, 50, 38, r); if (px > 150) ventana(g, 104, 40, 50, 38, r); }
  }));
  const altos = []; for (let v = 0; v < 2; v++) altos.push(at.celda(250, 210, (g, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) if (y && x === v) puerta(g, 24 + x * 76, 126, 40, 84, r, '#5B4636'); else ventana(g, 22 + x * 76, 28 + y * 104, 46, 46, r); g.fillStyle = 'rgba(90,90,100,.6)'; g.fillRect(0, 100, w, 5); }));
  const vent = []; for (let v = 0; v < 4; v++) vent.push(at.celda(96, 84, (g, w, h) => { if (v < 3) ventana(g, 20 + v * 4, 18, 52 - v * 8, 42 + v * 4, r, ['#4B6A8C', '#6F8FA8', '#3D5673'][v]); g.fillStyle = 'rgba(80,85,95,.55)'; g.fillRect(0, h - 5, w, 4); }));
  const pan = [['#E0262F', '#fff', '#2B2F38'], ['#2F62C9', '#F7C928', '#fff'], ['#F7C928', '#2B2F38', '#E0262F'], ['#fff', '#E0262F', '#2B2F38'], ['#2E9B57', '#fff', '#F7C928'], ['#fff', '#2F62C9', '#F7C928']].map(q => at.celda(300, 50, (g, w, h) => guarda(g, w, h, ...q)));
  const nomPan = at.celda(300, 50, (g, w, h) => letrero(g, w, h, t.loc, '#fff', '#2F62C9', r, 900));
  const banda = txt => at.celda(620, 74, (g, w, h) => { guarda(g, w, h, '#fff', '#E0262F', '#2B2F38'); g.fillStyle = '#fff'; g.fillRect(w * .2, 0, w * .6, h); g.fillStyle = '#2B2F38'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 54px Overpass'; g.fillText(txt, w / 2, h * .58); });
  const bLarga = banda('Largada'), bLlega = banda('Llegada');
  const flecha = [1, -1].map(s => at.celda(110, 110, (g, w, h) => { g.fillStyle = '#F7C928'; g.fillRect(0, 0, w, h); g.fillStyle = '#2B2F38'; g.translate(w / 2, h / 2); g.scale(s, 1); for (const x of [-32, 4]) { g.beginPath(); g.moveTo(x, -38); g.lineTo(x + 14, -38); g.lineTo(x + 36, 0); g.lineTo(x + 14, 38); g.lineTo(x, 38); g.lineTo(x + 20, 0); g.fill(); } g.setTransform(1, 0, 0, 1, 0, 0); }));
  const avisos = {}; for (const q of ['Loma', 'Badén', 'Guadal', ...pista.fiesta.cosas.map(c => c.nombre)]) avisos[q] = at.celda(q.length > 8 ? 250 : 150, 60, (g, w, h) => letrero(g, w, h, q, '#F7C928', '#2B2F38', r, 900));
  const gomas = at.celda(240, 76, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let f = 0; f < 2; f++) for (let k = 0; k < 6; k++) { const x = k * 40 + 20, y = 19 + f * 38; g.fillStyle = (k + f) & 1 ? '#E0262F' : '#F6F8F8'; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); g.strokeStyle = '#2B2F38'; g.lineWidth = 4; g.beginPath(); g.arc(x + (r() - .5) * 2, y + (r() - .5) * 2, 17, 0, 7); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); } });
  const frenada = [100, 50].map(q => at.celda(110, 70, (g, w, h) => letrero(g, w, h, String(q), '#fff', '#2B2F38', r, 900)));
  const torre = at.celda(420, 60, (g, w, h) => letrero(g, w, h, t.nombre, '#1E5FA8', '#fff', r, 900));
  const cartel = new Map(), nombre = q => { if (!cartel.has(q)) cartel.set(q, at.celda(250, 40, (g, w, h) => letrero(g, w, h, q, '#1E5FA8', '#fff', r))); return cartel.get(q); };

  /* ---- suelo ---- */
  const A = t.alt, manchas = (x, z) => Math.sin(x * .021 + Math.sin(z * .013) * 2) * Math.sin(z * .017 + Math.sin(x * .009) * 2);
  const LOTES = ['#E9CC63', '#8DBB4A', '#F0D34F', '#C6A072', '#A9CB5C', '#DCC27A', '#79AE45'].map(hex), PUNA = ['#C9CC74', '#DCCB7C', '#B4C163', '#CDBB78'].map(hex);
  const sueloId = nid();
  for (let j = 0; j < A.nz - 1; j++) for (let i = 0; i < A.nx - 1; i++) {
    const x = A.x0 + i * A.paso, z = A.z0 + j * A.paso, d = lejos.cerca(x + 20, z + 20, 3)[0]; if (d > 1050) continue;
    let col, id = sueloId;
    if (calles) col = C.patio; else if (circuito) col = C.pasto;
    else if (!t.monte) { const a = Math.floor(x / 400), b = Math.floor(z / 280), h = Math.abs(Math.sin(a * 127.1 + b * 311.7) * 43758.5) % 1; col = LOTES[Math.floor(h * LOTES.length)]; id = h * .9 + .05; }
    else col = PUNA[0];
    const s = d < 75 ? (cerrado ? 2 : 8) : 1, e = A.paso / s, m = M(x + 20, z + 20);
    for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) { const x0 = x + a * e, z0 = z + b * e; m.quad(P(x0, z0 + e), P(x0 + e, z0 + e), P(x0 + e, z0), P(x0, z0), col, id); if (!calles && t.monte) for (let q = m.p.length - 18; q < m.p.length; q += 3) { const f = (manchas(m.p[q], m.p[q + 2]) * .5 + .5) * 2.999, u = Math.floor(f); for (let w = 0; w < 3; w++) m.c[q + w] = PUNA[u][w] + (PUNA[u + 1][w] - PUNA[u][w]) * (f - u); } }
  }
  const plano = (poli, y, col, id) => {
    const q = poli.map(v => new T.Vector2(v[0], v[1])), f = T.ShapeUtils.triangulateShape(q, []); if (!f.length) return; const m = M(poli[0][0], poli[0][1]);
    for (const v of f) { const a = v.map(k => [poli[k][0], typeof y === 'number' ? y : altura(poli[k][0], poli[k][1]) + y[0], poli[k][1]]); m.tri(a[0], a[1], a[2], col, id); }
  };
  for (const p of t.agua) { const q = pares(p); let y = 1e9; for (const v of q) y = Math.min(y, altura(v[0], v[1])); plano(q, y + .5, C.agua, nid()); }

  /* cinta que copia el relieve */
  const cinta = (pts, a, b, y, col, id, corte = 1, cierra) => {
    const N = pts.length, nor = pts.map((p, i) => { const u = pts[Math.max(0, i - 1)], v = pts[Math.min(N - 1, i + 1)], c = cierra ? [pts[(i - 1 + N) % N], pts[(i + 1) % N]] : [u, v], l = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) || 1; return [-(c[1][1] - c[0][1]) / l, (c[1][0] - c[0][0]) / l]; });
    const at2 = (i, d) => P(pts[i][0] + nor[i][0] * d, pts[i][1] + nor[i][1] * d, y);
    for (let i = 0; i < N - (cierra ? 0 : 1); i++) { const j = (i + 1) % N, m = M(pts[i][0], pts[i][1]); for (let c = 0; c < corte; c++) { const d0 = a + (b - a) * c / corte, d1 = a + (b - a) * (c + 1) / corte; m.quad(at2(i, d1), at2(j, d1), at2(j, d0), at2(i, d0), col, id); } }
  };
  const partir = (q, paso) => { const o = [q[0]]; for (let i = 1; i < q.length; i++) { const l = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]), k = Math.max(1, Math.ceil(l / paso)); for (let a = 1; a <= k; a++) o.push([q[i - 1][0] + (q[i][0] - q[i - 1][0]) * a / k, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * a / k]); } return o; };
  const idVer = nid(), idAsf = nid(), idTie = nid();
  if (!circuito) for (const q of t.parques) { const p = partir([...pares(q), pares(q)[0]], 12).slice(0, -1); plano(p, [.1], C.pasto, nid()); }
  for (const [w, s, p] of t.calles) {
    const q = partir(pares(p), calles ? 14 : 7); if (q.length < 2) continue;
    if (calles && !s) cinta(q, -w / 2 - 3, w / 2 + 3, .05, C.vereda, idVer);
    cinta(q, -w / 2, w / 2, s ? .1 : .13, s ? C.tierra : C.asfalto, s ? idTie : idAsf, 1);
  }
  const E = eje;
  if (calles) {
    cinta(E, -hw - 3, hw + 3, .07, C.vereda, idVer, 1, true); cinta(E, -hw - .28, hw + .28, .15, C.cordon, nid(), 1, true); cinta(E, -hw, hw, .17, C.asfalto, idAsf, 2, true);
    for (let i = 0; i < n; i += 4) if (Math.abs(pista.k[i]) < .02) M(...E[i]).quad(P(...lado(i, .09), .2), P(...lado(i + 1.0, .09), .2), P(...lado(i + 1, -.09), .2), P(...lado(i, -.09), .2), C.blanco, .5);
  } else if (circuito) {
    cinta(E, -hw, hw, .17, C.asfalto, idAsf, 2, true); const idL = nid();
    for (const d of [-1, 1]) cinta(E, d * (hw - .55) - .13, d * (hw - .55) + .13, .19, C.blanco, idL, 1, true);
    const piano = (i, s) => { const a = lado(i, s * hw), b = lado(i + 1, s * hw), c = lado(i + 1, s * (hw + 1.3)), d = lado(i, s * (hw + 1.3)), col = i & 1 ? C.rojo : C.blanco; s > 0 ? M(...a).quad(P(...d, .2), P(...c, .2), P(...b, .2), P(...a, .2), col, .41 + (i & 1) * .1) : M(...a).quad(P(...a, .2), P(...b, .2), P(...c, .2), P(...d, .2), col, .41 + (i & 1) * .1); };
    for (const q of pista.notas) if (q.cat < 6) { for (let i = q.i - 3; i <= q.fin + 3; i++) piano(en(i), q.lado); for (let i = q.fin - 5; i <= q.fin + 9; i++) piano(en(i), -q.lado); }
    for (let p = 0; p < 4; p++) { const i = n - 5 - Math.floor(p / 2) * 3, o = p % 2 ? 2.2 : -2.2, q = (u, v) => P(...lado(i + .75 + u, o + v), .195); for (const [u0, u1, v0, v1] of [[0, .09, -1.15, 1.15], [-.5, 0, -1.15, -.95], [-.5, 0, .95, 1.15]]) M(...lado(i, o)).quad(q(u0, v1), q(u1, v1), q(u1, v0), q(u0, v0), C.blanco, idL); }
  } else {
    const idR = nid(), idHuella = idR + .002; let i0 = 0;
    for (let i = 1; i <= n; i++) if (i === n || pista.sup[i] !== pista.sup[i0]) { cinta(E.slice(i0, Math.min(n, i + 1)), -hw, hw, .14, pista.sup[i0] ? C.tierra : C.asfalto, pista.sup[i0] ? idR : idAsf, 2); if (pista.sup[i0]) for (const d of [-2.5, -1, 1, 2.5]) cinta(E.slice(i0, Math.min(n, i + 1)), d - .34, d + .34, .165, C.huella, idHuella); i0 = i; }
    for (const g of pista.guadales) { if (g.mu) continue; const id = nid(), N = (g.i1 - g.i0 + 1) * 3, borde = j => { const f = j / N, a = 2.2 * Math.sqrt(Math.sin(Math.PI * f)) * (1 + .12 * Math.sin(j * 1.7 + g.i0)), i = g.i0 - .5 + f * (g.i1 - g.i0 + 1), c = g.lado * hw * .5; return [P(...lado(i, c - a), .19), P(...lado(i, c + a), .19)]; }; for (let j = 0; j < N; j++) { const a = borde(j), b = borde(j + 1); M(a[0][0], a[0][2]).quad(a[1], b[1], b[0], a[0], C.guadal, id); } }
  }
  /* ---- festividad: lo tirado en la calle ---- */
  const F = pista.fiesta, hoja = (p, w, h, an, col, id, y = .22) => { const c = Math.cos(an), s = Math.sin(an), q = (a, b) => P(p[0] + a * c - b * s, p[1] + a * s + b * c, y); M(...p).quad(q(-w, -h), q(-w, h), q(w, h), q(w, -h), col, id); };
  for (const g of pista.guadales) if (g.mu) {
    const c = F.cosas[g.cosa], cols = c.colores.map(hex), rz = azarCon(g.i0 * 7 + 3), L = g.i1 - g.i0 + 1, cen = g.lado * hw * .5, id = nid(), N = L * 3;
    if (c.forma === 'charco') { const borde = j => { const f = j / N, a = hw * .42 * Math.sqrt(Math.sin(Math.PI * f)) * (1 + .16 * Math.sin(j * 1.7 + g.i0)), i = g.i0 - .5 + f * L; return [P(...lado(i, cen - a), .22), P(...lado(i, cen + a), .22)]; }; for (let j = 0; j < N; j++) { const a = borde(j), b = borde(j + 1); M(a[0][0], a[0][2]).quad(a[1], b[1], b[0], a[0], cols[0], id); } }
    else for (let j = 0; j < L * (c.forma === 'espuma' ? 5 : 11); j++) {
      const f = .04 + rz() * .92, p = lado(g.i0 - .5 + f * L, cen + (rz() * 2 - 1) * hw * .42 * Math.sqrt(Math.sin(Math.PI * f))), col = cols[j % cols.length];
      if (c.forma === 'puntos') hoja(p, .13, .13, rz() * 3, col, nid());
      else if (c.forma === 'papeles') hoja(p, .2 + rz() * .12, .3 + rz() * .16, rz() * 3, col, nid());
      else { const e = .28 + rz() * .3; M(...p).bola(p[0], altura(...p) + .2 + e * .3, p[1], e, e * .6, e, col, nid(), rz, 0); }
    }
  }
  for (const p of t.vias) { const q = partir(pares(p), 6); cinta(q, -1.4, 1.4, .1, C.poste, nid()); for (const d of [-.7, .7]) cinta(q, d - .06, d + .06, .2, C.negro, nid()); }

  /* ---- casas y edificios ---- */
  for (const [x, z, fr, fo, gi, alto, sem] of t.casas) {
    const s = Math.sin(gi), c = Math.cos(gi), q = (a, b) => [x + a * c + b * s, z - a * s + b * c], m = M(x, z), id = nid(), col = PAREDES[sem % PAREDES.length], y0 = altura(x, z) - .5;
    const e = [q(-fr / 2, -fo / 2), q(fr / 2, -fo / 2), q(fr / 2, fo / 2), q(-fr / 2, fo / 2)], y1 = y0 + .5 + alto, V = (p, y) => [p[0], y, p[1]];
    m.quad(V(e[1], y0 + .4), V(e[0], y0 + .4), V(e[0], y1), V(e[1], y1), col, id, alto > 6 ? altos[sem % 2] : fach[sem % 6]);
    for (const [a, b] of [[1, 2], [2, 3], [3, 0]]) m.quad(V(e[b], y0), V(e[a], y0), V(e[a], y1), V(e[b], y1), col, id);
    const te = TECHOS[sem % TECHOS.length];
    if (sem % 5 < 2 && alto < 5) { // techo de chapa a dos aguas
      const h = y1 + fr * .17, a = V(q(0, -fo / 2 - .4), h), b = V(q(0, fo / 2 + .4), h), i2 = nid(), g = [q(-fr / 2 - .35, -fo / 2 - .4), q(fr / 2 + .35, -fo / 2 - .4), q(fr / 2 + .35, fo / 2 + .4), q(-fr / 2 - .35, fo / 2 + .4)].map(p => V(p, y1 - .08));
      m.quad(g[0], g[3], b, a, te, i2); m.quad(g[2], g[1], a, b, te, i2); m.tri(V(e[1], y1), V(e[0], y1), [a[0], h, a[2]], col, id); m.tri(V(e[3], y1), V(e[2], y1), [b[0], h, b[2]], col, id);
    } else {
      m.quad(V(e[0], y1 - .3), V(e[3], y1 - .3), V(e[2], y1 - .3), V(e[1], y1 - .3), C.gris, nid());
      if (sem % 3 === 0) { const p = q(fr * .2, fo * .15); m.tubo([p[0], y1, p[1]], [p[0], y1 + 1.5, p[1]], .7, .7, 8, C.blanco, nid(), C.gris); }
    }
  }
  for (const [alto, iglesia, p] of t.edif) {
    let q = pares(p), ar = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) q.reverse();
    let y0 = 1e9; for (const v of q) y0 = Math.min(y0, altura(v[0], v[1])); const id = nid(), sem = Math.floor(r() * 997), col = iglesia ? hex('#F5E08E') : PAREDES[sem % PAREDES.length], pisos = Math.max(1, Math.round(alto / 3.2)), hp = alto / pisos, m = M(...q[0]);
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = l > 3.2 ? Math.max(1, Math.round(l / 4)) : 1, f = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      if (l < .05) continue; m.quad([a[0], y0 - .6, a[1]], [b[0], y0 - .6, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]], col, id);
      for (let h = 0; h < pisos; h++) for (let j = 0; j < k; j++) { const u = f(j / k), v = f((j + 1) / k); m.quad([u[0], y0 + h * hp, u[1]], [v[0], y0 + h * hp, v[1]], [v[0], y0 + (h + 1) * hp, v[1]], [u[0], y0 + (h + 1) * hp, u[1]], col, id, l > 2.6 ? vent[pisos > 2 ? sem % 3 : (sem + j * 3 + i) % 4] : undefined); }
    }
    plano(q, y0 + alto, C.gris, nid());
    if (iglesia) { const c = [q[0][0] * .75 + (q.reduce((s, v) => s + v[0], 0) / q.length) * .25, q[0][1] * .75 + (q.reduce((s, v) => s + v[1], 0) / q.length) * .25], an = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]); m.caja(c[0], y0, c[1], 3.6, alto + 7, 3.6, -an, col, nid()); m.tubo([c[0], y0 + alto + 7, c[1]], [c[0], y0 + alto + 11.5, c[1]], 2.7, .05, 4, C.teja, nid()); m.caja(c[0], y0 + alto + 11.4, c[1], .14, 1.6, .14, 0, C.negro, nid()); m.caja(c[0], y0 + alto + 12.3, c[1], .9, .14, .14, 0, C.negro, nid()); }
  }

  /* ---- bordes de la pista ---- */
  const borde = (d, i) => lado(i, d > 0 ? pista.limD[en(i)] : -pista.limI[en(i)]);
  const valla = (a, b, s, h, cara, id) => { // s: hacia qué lado mira
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * s * .3, nz = (b[0] - a[0]) / l * s * .3, m = M(...a), A0 = P(a[0], a[1], -.2), B0 = P(b[0], b[1], -.2), A1 = P(a[0], a[1], h), B1 = P(b[0], b[1], h), f = p => [p[0] + nx, p[1], p[2] + nz];
    if (s > 0) m.quad(A0, B0, B1, A1, C.blanco, id, cara); else m.quad(B0, A0, A1, B1, C.blanco, id, cara);
    m.quad(A1, B1, f(B1), f(A1), C.gris, id); m.quad(f(A0), f(B0), f(B1), f(A1), C.gris, id);
  };
  const deLado = (cara, a, b) => [cara[0] + (cara[2] - cara[0]) * a, cara[1], cara[0] + (cara[2] - cara[0]) * b, cara[3]];
  const fin = cerrado ? n : n - 2, afuera = new Int8Array(n); if (circuito) for (const q of pista.notas) for (let i = q.i - 2; i <= q.fin + 8; i++) afuera[en(i)] = -q.lado;
  for (const s of [1, -1]) {
    let cara = pan[0], id = nid(), c = 0;
    for (let i = 0; i < fin; i++) {
      const a = borde(s, i), b = borde(s, i + 1);
      if (calles) {
        if (i % 2 === 0) { const g = Math.floor(i / 16) % 7; cara = g === 6 ? nomPan : pan[g]; id = nid(); }
        valla(a, b, s, .92, s > 0 ? deLado(cara, 1 - i % 2 / 2, .5 - i % 2 / 2) : deLado(cara, .5 + i % 2 / 2, i % 2 / 2), id);
      } else if (circuito) { // gomas del lado de afuera de las curvas, paneles en las rectas y guardarraíl en el resto
        const recta = Math.abs(pista.k[i]) < .003 && Math.floor(i / 16) % 3 === 0;
        if (afuera[i] === s) valla(a, b, s, 1.05, deLado(gomas, i % 2 / 2, (i % 2 + 1) / 2), id);
        else if (recta) { if (i % 2 === 0) { cara = Math.floor(i / 16) % 2 ? nomPan : pan[Math.floor(i / 48) % 6]; id = nid(); } valla(a, b, s, .92, s > 0 ? deLado(cara, 1 - i % 2 / 2, .5 - i % 2 / 2) : deLado(cara, .5 + i % 2 / 2, i % 2 / 2), id); }
        else { const m = M(...a); if (i % 2 === 0) m.tubo(P(a[0], a[1], -.3), P(a[0], a[1], .8), .07, .07, 4, C.gris, .52); for (const y of [.3, .55]) m.quad(P(a[0], a[1], y), P(b[0], b[1], y), P(b[0], b[1], y + .2), P(a[0], a[1], y + .2), C.chapa, .56); }
      } else {
        const cruce = red.cerca(a[0], a[1])[0] < 1.5 && lejos.cerca(a[0], a[1])[0] > hw + 1;
        if (cruce) { valla(a, b, s, .9, deLado(pan[3], 0, .5), id); continue; }
        const m = M(...a), h = i % 2 === 0;
        if (h) m.tubo(P(a[0], a[1], -.3), P(a[0], a[1], 1.35), .075, .06, 4, C.poste, nid());
        if (r() < .012) { const d = nid(); for (const y of [.35, .75, 1.15]) m.quad(P(a[0], a[1], y), P(b[0], b[1], y), P(b[0], b[1], y + .14), P(a[0], a[1], y + .14), C.madera, d); m.quad(P(a[0], a[1], .35), P(a[0] + (b[0] - a[0]) * .05, a[1] + (b[1] - a[1]) * .05, .2), P(b[0], b[1], 1.15), P(b[0], b[1], 1.29), C.madera, d); continue; }
        for (const y of [.45, .82, 1.2]) m.quad(P(a[0], a[1], y), P(b[0], b[1], y), P(b[0], b[1], y + .035), P(a[0], a[1], y + .035), C.negro, .77);
      }
    }
  }
  const poste = (p, h, col = C.poste, g = .06) => M(...p).tubo(P(p[0], p[1], -.2), P(p[0], p[1], h), g, g, 5, col, nid());
  const chapa = (p, dir, y, w, h, cara, id = nid()) => { // de frente a quien llega con rumbo dir
    const x = -dir[1] * w / 2, z = dir[0] * w / 2, a = [p[0] - x, p[1] - z], b = [p[0] + x, p[1] + z], y0 = altura(p[0], p[1]) + y;
    M(...p).quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y0 + h, b[1]], [a[0], y0 + h, a[1]], C.blanco, id, cara);
  };
  for (const q of pista.notas) {
    if (q.aviso) { const p = lado(q.i - 9, hw + 2.6); poste(p, 1.6); chapa(p, tan[en(q.i - 9)], 1.35, q.aviso.length > 8 ? 3.1 : 1.9, .76, avisos[q.aviso]); }
    else if (q.cat < (circuito ? 4 : 5)) for (let j = 0; j < 3; j++) { const i = Math.round(q.i + (q.fin - q.i) * (.35 + j * .22)), d = -q.lado * ((q.lado > 0 ? pista.limI : pista.limD)[en(i)] + .5), p = lado(i, d); poste(p, 1.1); chapa(p, tan[en(q.i - 3)], 1.05, 1.15, 1.15, flecha[q.lado > 0 ? 0 : 1]); }
  }
  if (circuito) for (const q of pista.notas) if (q.cat < 5) frenada.forEach((cara, j) => { const i = q.i - (j ? 17 : 33), p = lado(i, -q.lado * (hw + 2.4)); if (Math.abs(pista.k[en(i)]) > .006) return; poste(p, 1.2, C.gris); chapa(p, tan[en(i)], 1.1, 1.25, .8, cara); });
  for (const [i, nom] of t.esquinas) { const p = lado(i - 2, hw + 2.75); poste(p, 3, C.gris); chapa(p, tan[en(i - 2)], 2.55, 2.5, .42, nombre(nom)); }
  const arco = (i, cara) => { const a = lado(i, hw + 1.9), b = lado(i, -hw - 1.9), y = Math.max(altura(...a), altura(...b)); for (const p of [a, b]) M(...p).caja(p[0], altura(...p) - .3, p[1], .7, 6, .7, -Math.atan2(tan[en(i)][1], tan[en(i)][0]), C.rojo, nid()); const m = M(...a), id = nid(); m.quad([b[0], y + 4.6, b[1]], [a[0], y + 4.6, a[1]], [a[0], y + 6, a[1]], [b[0], y + 6, b[1]], C.blanco, id, cara); { const a = lado(i + .12, hw + 1.9), b = lado(i + .12, -hw - 1.9); m.quad([a[0], y + 4.6, a[1]], [b[0], y + 4.6, b[1]], [b[0], y + 6, b[1]], [a[0], y + 6, a[1]], C.blanco, id, cara); } for (let k = -4; k < 4; k++) for (let f = 0; f < 2; f++) { const w = hw / 4, q = (u, v) => P(...lado(i + v * .32, u), .215); m.quad(q((k + 1) * w, f), q((k + 1) * w, f + 1), q(k * w, f + 1), q(k * w, f), (k + f) & 1 ? C.negro : C.blanco, .2 + ((k + f) & 1) * .1); } };
  arco(cerrado ? 0 : 5, bLarga); if (!cerrado) arco(n - 14, bLlega);

  /* postes de luz con cables */
  let ant = null;
  for (let i = 4; i < (circuito ? 0 : n - 4); i += calles ? 12 : 17) {
    const p = lado(i, -(hw + (calles ? 2.9 : 12))); if (Math.abs(pista.k[i]) > .015 || red.cerca(p[0], p[1])[0] < (calles ? 1 : 2)) { ant = null; continue; }
    const y = altura(...p), m = M(...p), id = nid(), v = tan[i], w = 1.1; m.tubo([p[0], y - .3, p[1]], [p[0], y + 7.6, p[1]], .15, .1, 6, C.poste, id); m.quad([p[0] + v[1] * w, y + 7, p[1] - v[0] * w], [p[0] - v[1] * w, y + 7, p[1] + v[0] * w], [p[0] - v[1] * w, y + 7.18, p[1] + v[0] * w], [p[0] + v[1] * w, y + 7.18, p[1] - v[0] * w], C.poste, id);
    if (ant) for (const s of [-1, 1]) { const f = (o, u) => [o[0][0] + o[2][1] * w * s, o[1] + 7.2 + u, o[0][1] - o[2][0] * w * s], a = f(ant, 0), b = f([p, y, v], 0); for (let k = 0; k < 5; k++) { const g = u => { const h = -4 * .55 * u * (1 - u); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + h, a[2] + (b[2] - a[2]) * u]; }, u = g(k / 5), q = g((k + 1) / 5); m.quad(u, q, [q[0], q[1] + .045, q[2]], [u[0], u[1] + .045, u[2]], C.negro, .33); } }
    ant = [p, y, v];
  }

  /* ---- especies repetidas ---- */
  // cada especie va con todo el detalle cerca y con bolas de 20 caras lejos, donde mide pocos puntos
  const arbol = f => [1, 0].map(det => { const m = new Malla(), bola = m.bola; if (!det) m.bola = function (...q) { q[9] = 0; bola.apply(this, q); }; f(m, azarCon(91)); return m.geo(); });
  const TR = hex('#7A5A40'), geos = [
    arbol((m, a) => { m.tubo([0, -.3, 0], [0, 2.4, 0], .16, .11, 6, TR, .1); const v = hex('#6FB04A'), w = hex('#8CC653'); m.bola(0, 3.6, 0, 1.6, 1.45, 1.6, v, .3, a); m.bola(.8, 3.1, .5, 1.05, .9, 1.05, w, .45, a); m.bola(-.75, 3.3, -.5, 1, .95, 1, w, .6, a); }),
    arbol((m, a) => { const o = hex('#5E4A3A'); m.tubo([0, -.4, 0], [.3, 1.7, .1], .34, .24, 6, o, .1); m.tubo([.3, 1.6, .1], [1.7, 3.2, .5], .2, .1, 5, o, .1); m.tubo([.3, 1.6, .1], [-1.5, 3, -.4], .2, .1, 5, o, .1); m.tubo([.3, 1.6, .1], [.1, 3.3, -1.2], .16, .08, 5, o, .1); const v = hex('#7E9A45'), w = hex('#99AE55'); m.bola(.2, 3.9, 0, 2.6, 1, 2.3, v, .3, a); m.bola(2.1, 3.4, .7, 1.6, .75, 1.5, w, .45, a); m.bola(-1.9, 3.3, -.5, 1.7, .8, 1.5, w, .6, a); m.bola(.1, 3.5, -1.9, 1.4, .7, 1.2, v, .75, a); }),
    arbol((m, a) => { m.tubo([0, -.3, 0], [0, 4, 0], .2, .13, 6, hex('#A08D7C'), .1); const v = hex('#4F9A5B'), w = hex('#69AE63'); m.bola(0, 5, 0, 1.3, 2.4, 1.3, v, .3, a); m.bola(.2, 7.6, .1, 1, 2.1, 1, w, .45, a); }),
    arbol((m, a) => { const p = hex('#E6D77F'), q = hex('#CDBB5F'); for (let k = 0; k < 9; k++) { const t = k / 9 * TAU, d = .3 + a() * .3, h = .45 + a() * .4; m.tri([Math.cos(t) * .1 - .05, 0, Math.sin(t) * .1], [Math.cos(t) * .1 + .06, 0, Math.sin(t) * .1 + .04], [Math.cos(t) * d, h, Math.sin(t) * d], k % 2 ? p : q, .4 + k * .03); } m.aplanar(); }),
    arbol((m, a) => { const v = hex('#8FA04E'); m.bola(0, .55, 0, .95, .7, .9, v, .3, a); m.bola(.7, .4, .3, .55, .45, .55, hex('#A6B45C'), .5, a, 0); }),
    arbol(m => { m.tubo([0, 0, 0], [0, .85, 0], .15, .2, 5, hex('#3F5F9E'), .2); m.tubo([0, .8, 0], [0, 1.45, 0], .25, .2, 6, [1, 1, 1], .4, [1, 1, 1]); m.bola(0, 1.66, 0, .16, .19, .16, hex('#D9A27E'), .6); m.bola(0, 1.75, -.02, .18, .14, .18, hex('#3A2C24'), .7); m.tubo([.24, 1.35, 0], [.42, 1.75, .1], .06, .05, 4, [1, 1, 1], .4); m.tubo([-.24, 1.35, 0], [-.36, .9, .1], .06, .05, 4, [1, 1, 1], .4); }),
    arbol(m => { const b = hex('#A5523A'), k = hex('#F4F1EC'); m.caja(0, .62, 0, 1.7, .75, .68, 0, b, .2); m.caja(1.05, .95, 0, .55, .42, .36, 0, k, .4); m.caja(.82, .78, 0, .4, .5, .4, 0, b, .2); for (const [x, z] of [[-.7, -.24], [-.7, .24], [.65, -.24], [.65, .24]]) m.caja(x, -.05, z, .15, .72, .15, 0, k, .6); m.tubo([-.86, 1.3, 0], [-1, .6, 0], .04, .05, 4, b, .2); }),
  ];
  const CELDA = 390, lotes = new Map(), q4 = new T.Quaternion(), eY = new T.Vector3(0, 1, 0);
  const planta = (k, x, z, e, gi = r() * TAU, tinte) => { const c = k + '|' + Math.floor(x / CELDA) + ',' + Math.floor(z / CELDA); if (!lotes.has(c)) lotes.set(c, []); lotes.get(c).push([new T.Matrix4().compose(new T.Vector3(x, altura(x, z), z), q4.setFromAxisAngle(eY, gi).clone(), new T.Vector3(e, e * (.88 + r() * .24), e)), tinte]); };
  // puestos y arbolitos de la festividad: se reservan antes de plantar, así ningún árbol les crece adentro
  const puestos = [], tapado = new Set(), polis = F.id && cerrado ? t.edif.map(e => pares(e[2])) : [];
  const construido = (x, z) => polis.some(q => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; })
    || t.casas.some(([cx, cz, fr, fo, gi]) => { const dx = x - cx, dz = z - cz, sn = Math.sin(gi), cs = Math.cos(gi); return Math.abs(dx * cs - dz * sn) < fr / 2 && Math.abs(dx * sn + dz * cs) < fo / 2; });
  if (F.id && cerrado) for (let i = 9, v = 0; i < n - 4; i += circuito ? 26 : 13, v++) {
    const arbolito = F.id === 'navidad' && v % 4 === 1; if (Math.abs(pista.k[i]) > .012 || !(arbolito || (F.id !== 'navidad' && v % 2 === 0))) continue;
    const s = v & 2 ? 1 : -1, j = i + 5, d = (s > 0 ? pista.limD : pista.limI)[en(j)] + 1.25, p = lado(j, s * d); if (red.cerca(...p)[0] < 1.5 || [-1, 0, 1.2].some(f => [-1.4, 1.4].some(e => construido(...lado(j + e / 3, s * (d + f)))))) continue;
    puestos.push({ v, s, j, d, p, arbolito }); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) tapado.add((Math.round(p[0] / 3) + a) + ',' + (Math.round(p[1] / 3) + b));
  }
  for (let i = 0; i < t.arboles.length; i += 3) if (!tapado.has(Math.round(t.arboles[i] / 3) + ',' + Math.round(t.arboles[i + 1] / 3))) planta(t.arboles[i + 2], t.arboles[i], t.arboles[i + 1], .8 + r() * .5);
  if (!cerrado) {
    for (let i = 0; i < n; i++) for (let k = 0; k < 7; k++) { const d = (r() < .5 ? -1 : 1) * (hw + .4 + r() ** 1.6 * 42), p = lado(i, d); if (guia.cerca(p[0], p[1])[0] < hw + .3 || red.cerca(p[0], p[1])[0] < .5) continue; if (r() < .88) planta(3, p[0], p[1], .7 + r() * .9); else if (Math.abs(d) > hw + 8) planta(4, p[0], p[1], .6 + r() * .9); }
    for (let k = 0; k < 9; k++) { const i = 30 + Math.floor(r() * (n - 60)), s = r() < .5 ? -1 : 1, d0 = 26 + r() * 60; for (let j = 0; j < 7; j++) { const p = lado(i + (r() - .5) * 14 | 0, s * (d0 + r() * 22)); if (guia.cerca(...p)[0] > 18 && red.cerca(...p)[0] > 4) planta(6, p[0], p[1], .95 + r() * .2); } }
  }
  /* recta principal del circuito: tribuna con techo a la izquierda, boxes y torre a la derecha */
  function tribunas() {
    const rumbo = i => -Math.atan2(tan[en(i)][1], tan[en(i)][0]), idT = nid(), idB = nid();
    for (let i = n - 30; i < n + 26; i++) {
      const L = pista.limI[en(i)] + 2.5, m = M(...lado(i, -L)), y = Math.max(altura(...lado(i, -L)), altura(...lado(i + 1, -L)));
      const v = (j, d, h) => { const p = lado(j, -(L + d)); return [p[0], y + h, p[1]]; };
      for (let f = 0; f < 6; f++) { m.quad(v(i, f * 1.1, f * .6), v(i + 1, f * 1.1, f * .6), v(i + 1, f * 1.1, f * .6 + .6), v(i, f * 1.1, f * .6 + .6), C.gris, idT); m.quad(v(i, f * 1.1, f * .6 + .6), v(i + 1, f * 1.1, f * .6 + .6), v(i + 1, f * 1.1 + 1.1, f * .6 + .6), v(i, f * 1.1 + 1.1, f * .6 + .6), C.cordon, idT + .003); }
      m.quad(v(i, 6.6, -.3), v(i + 1, 6.6, -.3), v(i + 1, 6.6, 6.6), v(i, 6.6, 6.6), C.chapa, idT + .006); m.quad(v(i, 6.6, 6.6), v(i + 1, 6.6, 6.6), v(i + 1, .4, 7.5), v(i, .4, 7.5), C.rojo, idT + .009);
      if ((i - n) % 8 === 0) { const p = lado(i, -(L + .5)); m.tubo([p[0], y, p[1]], [p[0], y + 7.45, p[1]], .09, .09, 5, C.negro, .23); }
      for (let f = 0; f < 6; f++) for (let k = 0; k < 2; k++) if (r() < .72) { const p = lado(i + (k + r()) / 2, -(L + f * 1.1 + .55)), e = .9 + r() * .15; const c = '5|' + Math.floor(p[0] / CELDA) + ',' + Math.floor(p[1] / CELDA); if (!lotes.has(c)) lotes.set(c, []); lotes.get(c).push([new T.Matrix4().compose(new T.Vector3(p[0], y + f * .6 + .6, p[1]), q4.setFromAxisAngle(eY, Math.atan2(-tan[en(i)][1], tan[en(i)][0])).clone(), new T.Vector3(e, e, e)), ROPA[Math.floor(r() * ROPA.length)]]); }
    }
    for (let i = n - 34, k = 0; i < n + 20; i += 2, k++) { const p = lado(i + 1, pista.limD[en(i)] + 6), y = altura(...p) - .3, m = M(...p); m.caja(p[0], y, p[1], 6.1, 3.5, 7, rumbo(i + 1), PAREDES[k % 3 ? 0 : 6], idB, C.gris); m.caja(p[0], y + 3.5, p[1], 6.1, .5, 7.6, rumbo(i + 1), k & 1 ? C.rojo : C.azul, idB + .004); const f = lado(i + 1, pista.limD[en(i)] + 2.48); m.caja(f[0], y + .3, f[1], 4.4, 2.5, .08, rumbo(i + 1), C.negro, idB + .008); }
    const p = lado(n + 23, pista.limD[en(n + 23)] + 7), y = altura(...p) - .3, m = M(...p); m.caja(p[0], y, p[1], 6, 10.5, 6, rumbo(n + 23), PAREDES[0], nid(), C.gris); m.caja(p[0], y + 7.4, p[1], 6.3, 2.1, 6.3, rumbo(n + 23), hex('#4B6A8C'), nid()); m.caja(p[0], y + 10.5, p[1], 7.2, .4, 7.2, rumbo(n + 23), C.rojo, nid());
    const q = lado(n + 23, pista.limD[en(n + 23)] + 3.9), d = tan[en(n + 23)]; M(...q).quad([q[0] - d[0] * 3.5, y + 5.6, q[1] - d[1] * 3.5], [q[0] + d[0] * 3.5, y + 5.6, q[1] + d[1] * 3.5], [q[0] + d[0] * 3.5, y + 6.7, q[1] + d[1] * 3.5], [q[0] - d[0] * 3.5, y + 6.7, q[1] - d[1] * 3.5], C.blanco, nid(), torre);
  }
  const ROPA = ['#E0262F', '#2F62C9', '#F7C928', '#2E9B57', '#fff', '#7B4FA3', '#F08BB0'].map(hex);
  const publico = (i, s, cuantos) => { for (let j = 0; j < cuantos; j++) { const a = i + Math.floor((r() - .5) * 12), L = (s > 0 ? pista.limD : pista.limI)[en(a)], p = lado(a, s * (L + .8 + r() * 1.3)); if (guia.cerca(...p)[0] < L * .9) continue; const v = tan[en(a)]; planta(5, p[0], p[1], .92 + r() * .18, Math.atan2(v[1] * s, -v[0] * s) , ROPA[Math.floor(r() * ROPA.length)]); } };
  for (const q of pista.notas) if (!q.aviso) publico(Math.round((q.i + q.fin) / 2), -q.lado, calles ? 9 : 7);
  if (circuito) tribunas();
  /* ---- festividad: lo colgado y los puestos ---- */
  if (F.id && cerrado) {
    const cols = F.colores.map(hex), paso = circuito ? 26 : 13;
    const banderas = F.id !== 'colectividades' ? null : [['v', '#2E9B57', '#fff', '#E0262F'], ['h', '#C8102E', '#F7C928', '#C8102E'], ['h', '#2B2F38', '#D0202A', '#F7C928'], ['v', '#2F62C9', '#fff', '#E0262F'], ['h', '#75AADB', '#fff', '#75AADB'], ['h', '#D0202A', '#F7C928', '#2E9B57'], ['h', '#D0202A', '#fff', '#2F62C9'], ['v', '#D0202A', '#fff', '#D0202A'], ['h', '#2F62C9', '#F7C928'], ['h', '#fff', '#D0202A']]
      .map(([d, ...c]) => at.celda(60, 40, (g, w, h) => { c.forEach((q, j) => { g.fillStyle = q; d === 'v' ? g.fillRect(w * j / c.length, 0, w / c.length + 1, h) : g.fillRect(0, h * j / c.length, w, h / c.length + 1); }); trazoRect(g, 1, 1, w - 2, h - 2, r, '#262b36', 2); }));
    for (let i = 9, v = 0; i < n - 4; i += paso, v++) {
      if (Math.abs(pista.k[i]) > .012) continue;
      const a = lado(i, -pista.limI[i] - .45), b = lado(i, pista.limD[i] + .45), ya = altura(...a) + 6.3, yb = altura(...b) + 6.3, m = M(...a), id = nid(), comba = circuito ? 1.6 : .9, K = circuito ? 14 : 8;
      poste(a, 6.3, C.gris, .07); poste(b, 6.3, C.gris, .07);
      const g = u => [a[0] + (b[0] - a[0]) * u, ya + (yb - ya) * u - 4 * comba * u * (1 - u), a[1] + (b[1] - a[1]) * u];
      for (let j = 0; j < K; j++) {
        const u = g(j / K), w = g((j + 1) / K), col = cols[(j + v) % cols.length], md = [(u[0] + w[0]) / 2, (u[1] + w[1]) / 2, (u[2] + w[2]) / 2];
        m.quad(u, w, [w[0], w[1] + .06, w[2]], [u[0], u[1] + .06, u[2]], F.id === 'navidad' ? C.verde : C.negro, id);
        if (banderas) { const h = .62; m.quad([u[0], u[1] - h, u[2]], [w[0], w[1] - h, w[2]], w, u, C.blanco, nid(), banderas[(j + v * 3) % banderas.length]); }
        else if (F.id === 'navidad') m.bola(md[0], md[1] - .24, md[2], .2, .22, .2, col, nid(), null, 0);
        else m.tri(u, w, [md[0], md[1] - .7, md[2]], col, nid());
      }
    }
    for (const { v, s, j, d, p, arbolito } of puestos) {
      const y = Math.max(altura(...p), altura(...lado(j, s * (d - 1)))), mm = M(...p);
      if (arbolito) { const ia = nid(); mm.tubo([p[0], y - .2, p[1]], [p[0], y + .8, p[1]], .16, .16, 5, C.madera, nid()); for (let q = 0; q < 3; q++) mm.tubo([p[0], y + .6 + q * 1.05, p[1]], [p[0], y + 2.3 + q * 1.05, p[1]], 1.25 - q * .3, .08, 8, C.verde, ia + q * .004, C.verde); for (let q = 0; q < 9; q++) { const an = q * 2.4, hh = .9 + q * .32, rr = (1.15 - q * .1) * .8; mm.bola(p[0] + Math.cos(an) * rr, y + hh, p[1] + Math.sin(an) * rr, .13, .13, .13, cols[q % 2], nid(), null, 0); } mm.bola(p[0], y + 4.55, p[1], .2, .2, .2, C.amarillo, nid(), null, 0); continue; }
      // puesto: lo que se ve por encima de la valla es el toldo inclinado, la cenefa y el paño del fondo con lo que se vende colgado
      const an = -Math.atan2(tan[en(j)][1], tan[en(j)][0]), ip = nid(), col = cols[(v >> 1) % cols.length], Q = (e, f, h) => { const q = lado(j + e / 3, s * (d + f)); return [q[0], y + h, q[1]]; };
      for (const [e, f, h] of [[-1.5, -.9, 2.25], [1.5, -.9, 2.25], [1.5, .75, 2.9], [-1.5, .75, 2.9]]) mm.tubo(Q(e, f, -.2), Q(e, f, h), .05, .05, 4, C.gris, ip);
      mm.quad(Q(-1.6, -1, 2.2), Q(1.6, -1, 2.2), Q(1.6, .85, 2.95), Q(-1.6, .85, 2.95), col, nid());
      mm.quad(Q(-1.6, -1, 1.78), Q(1.6, -1, 1.78), Q(1.6, -1, 2.2), Q(-1.6, -1, 2.2), C.blanco, nid(), pan[(v >> 1) % pan.length]);
      mm.quad(Q(-1.5, .75, .2), Q(1.5, .75, .2), Q(1.5, .75, 2.9), Q(-1.5, .75, 2.9), C.blanco, nid());
      mm.caja(p[0], y, p[1], 2.6, 1.08, .9, an, C.madera, nid(), F.id === 'artesanos' ? hex('#C96A3B') : C.blanco);
      for (let q = 0; q < 5; q++) { const o = Q((q - 2) * .55, .62, 1.45 + (q % 2) * .45); mm.bola(o[0], o[1], o[2], .17, .21, .17, cols[(q + v) % cols.length], nid(), null, 0); if (q < 4) { const u = Q((q - 1.5) * .5, 0, 1.24); mm.bola(u[0], u[1], u[2], .14, .16, .14, cols[(q + v + 1) % cols.length], nid(), null, 0); } }
      publico(j, s, 3);
    }
  }
  for (const s of [1, -1]) { publico(cerrado ? 0 : 8, s, circuito ? 0 : 18); if (!cerrado) publico(n - 14, s, 16); }
  // hasta dónde se dibuja cada especie, en metros al borde de su celda: pasto, arbustos, gente y vacas no se distinguen más allá
  const especies = [], TOPE = [2600, 2600, 2600, 180, 700, 900, 900];
  const recortar = cam => { for (const { im, le, k } of especies) { const s = im.boundingSphere, d = Math.max(0, s.center.distanceTo(cam) - s.radius); im.visible = d < 110; le.visible = !im.visible && d < TOPE[k]; } };
  for (const [c, v] of lotes) {
    const k = +c.split('|')[0], [im, le] = geos[k].map(g => new T.InstancedMesh(g, mat, v.length)); v.forEach(([m], i) => im.setMatrixAt(i, m));
    if (k === 5) v.forEach(([, q], i) => im.setColorAt(i, new T.Color(...q)));
    im.computeBoundingSphere(); le.instanceMatrix = im.instanceMatrix; le.instanceColor = im.instanceColor; le.boundingSphere = im.boundingSphere; im.matrixAutoUpdate = le.matrixAutoUpdate = false; grupo.add(im, le); especies.push({ im, le, k });
  }

  /* molinos, tanques y silos */
  const ruedas = [];
  if (!calles) for (let k = 0, puestos = 0; k < 60 && puestos < (circuito ? 2 : 7); k++) {
    const i = 40 + Math.floor(r() * (n - 80)), p = lado(i, (r() < .5 ? -1 : 1) * (22 + r() * 40)); if (guia.cerca(...p)[0] < (circuito ? 30 : 18) || red.cerca(...p)[0] < 6) continue; puestos++;
    const y = altura(...p), m = M(...p), id = nid(), H = 9.5; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { m.tubo([p[0] + a * 1.1, y - .3, p[1] + b * 1.1], [p[0] + a * .12, y + H, p[1] + b * .12], .06, .05, 4, C.gris, id); for (const f of [.25, .5, .72]) { const u = 1.1 - .98 * f, w = a === b ? [a * u, -b * u] : [-a * u, b * u]; m.tubo([p[0] + a * u, y + H * f, p[1] + b * u], [p[0] + w[0], y + H * f, p[1] + w[1]], .03, .03, 3, C.gris, id); } }
    const g = new Malla(); for (let q = 0; q < 14; q++) { const a = q / 14 * TAU, b = a + .26; g.quad([.12, Math.cos(a) * .4, Math.sin(a) * .4], [0, Math.cos(b) * .4, Math.sin(b) * .4], [0, Math.cos(b) * 1.6, Math.sin(b) * 1.6], [.22, Math.cos(a) * 1.6, Math.sin(a) * 1.6], q % 7 ? hex('#DDE3E8') : C.rojo, q * .06 + .05); }
    const w = new T.Mesh(g.geo(), mat.objeto); w.position.set(p[0] + .5, y + H + .2, p[1]); grupo.add(w); ruedas.push(w); m.quad([p[0] - .2, y + H, p[1]], [p[0] - 2, y + H - .3, p[1]], [p[0] - 2, y + H + .7, p[1]], [p[0] - .2, y + H + .4, p[1]], C.rojo, nid());
    m.tubo([p[0] + 5, y - .3, p[1] + 1], [p[0] + 5, y + 1.3, p[1] + 1], 2.6, 2.6, 14, C.chapa, nid(), C.agua);
    if (!t.monte) for (const o of [0, 4.4]) { m.tubo([p[0] - 8, y - .3, p[1] + o], [p[0] - 8, y + 6, p[1] + o], 2, 2, 12, hex('#D3DAE0'), nid()); m.tubo([p[0] - 8, y + 6, p[1] + o], [p[0] - 8, y + 7.4, p[1] + o], 2.1, .1, 12, C.gris, nid()); }
  }

  for (const m of trozos.values()) { const e = new T.Mesh(m.geo(), mat); e.matrixAutoUpdate = false; grupo.add(e); }
  grupo.matrixAutoUpdate = false;
  return { grupo, atlas: at.textura(), ruedas, idAsf, recortar, soltar() { grupo.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.dispose) o.dispose(); }); } };
}

/* ---- auto de rally ---- */
function hacerAuto(mat, color, numero, atlas) {
  const col = hex(color), m = new Malla(), idc = nid(), blanco = C.blanco, neg = C.negro, vid = hex('#5F86A8');
  const perfil = (pts, w, c, id) => { // pts [x, y] en sentido antihorario visto desde la derecha; w(y) semiancho
    const f = T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(...p)), []);
    for (const [a, b, d] of f) for (const s of [1, -1]) m.tri([pts[a][0], pts[a][1], s * w(pts[a][1])], [pts[b][0], pts[b][1], s * w(pts[b][1])], [pts[d][0], pts[d][1], s * w(pts[d][1])], c, id);
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; m.quad([a[0], a[1], w(a[1])], [b[0], b[1], w(b[1])], [b[0], b[1], -w(b[1])], [a[0], a[1], -w(a[1])], c, id); }
  };
  const cel = (y) => .84 - Math.max(0, y - .62) * .16;
  perfil([[-1.98, .3], [-.98, .24], [1, .24], [2, .3], [2.04, .56], [1.96, .7], [.82, .9], [-1.72, .94], [-2, .84]], cel, col, idc);
  const cab = y => .775 - Math.max(0, y - .92) * .34;
  perfil([[-1.8, .92], [.84, .89], [.12, 1.38], [-1.3, 1.4]], cab, col, idc);
  const cara = (pts, c, r) => m.quad(...pts, c, nid(), r);
  const Lv = (x, y, s, e = .012) => [x, y, s * (cab(y) + e)];
  for (const s of [1, -1]) {
    cara([Lv(-.42, .96, s), Lv(.66, .95, s), Lv(.13, 1.31, s), Lv(-.42, 1.33, s)], vid); cara([Lv(-1.52, .97, s), Lv(-.5, .96, s), Lv(-.5, 1.33, s), Lv(-1.24, 1.33, s)], vid);
    const z = y => s * (cel(y) + .012); // franja de guarda pampa y número en la puerta
    const f = atlas.guarda; cara(s > 0 ? [[-1.9, .4, z(.4)], [1.95, .4, z(.4)], [1.95, .56, z(.56)], [-1.9, .56, z(.56)]] : [[1.95, .4, z(.4)], [-1.9, .4, z(.4)], [-1.9, .56, z(.56)], [1.95, .56, z(.56)]], blanco, f);
    const a = -.42, b = .2; cara(s > 0 ? [[a, .44, z(.44) + s * .008], [b, .44, z(.44) + s * .008], [b, .88, z(.88) + s * .008], [a, .88, z(.88) + s * .008]] : [[b, .44, z(.44) + s * .008], [a, .44, z(.44) + s * .008], [a, .88, z(.88) + s * .008], [b, .88, z(.88) + s * .008]], blanco, atlas.num);
    for (const x of [-1.24, 1.27]) for (let k = 0; k < 8; k++) { const t0 = k / 8 * Math.PI, t1 = (k + 1) / 8 * Math.PI, q = (t, R) => [x + Math.cos(t) * R, .34 + Math.sin(t) * R, s * .852]; m.tri([x, .34, s * .852], q(t0, .4), q(t1, .4), neg, .9); }
    m.caja(.6, .98, s * .88, .12, .13, .2, 0, col, nid());
    m.caja(-2.02, .62, s * .6, .05, .16, .36, 0, C.rojo, nid()); m.caja(-2.03, .62, s * .32, .05, .16, .14, 0, C.amarillo, nid());
    m.caja(2, .5, s * .6, .06, .18, .34, 0, hex('#FFF3B0'), nid());
    m.tubo([1.98, .72, s * .52], [2.14, .72, s * .52], .13, .15, 10, neg, nid(), hex('#FFF3B0')); m.tubo([2, .7, s * .18], [2.16, .7, s * .18], .13, .15, 10, neg, nid(), hex('#FFF3B0'));
  }
  const W = (x, y, z, k = .82) => [x, y, z * cab(y) * k];
  cara([[.835, .925, .62], [.835, .925, -.62], [.17, 1.365, -.5], [.17, 1.365, .5]], vid); cara([[-1.79, .97, -.62], [-1.79, .97, .62], [-1.35, 1.36, .5], [-1.35, 1.36, -.5]], vid);
  m.caja(-2.01, .34, 0, .15, .16, 1.46, 0, neg, nid()); m.caja(2.03, .32, 0, .13, .16, 1.5, 0, neg, nid());
  for (const s of [1, -1]) for (const x of [-1.24, 1.27]) for (let k = 0; k < 6; k++) { const p = (j, R, z) => [x + Math.cos(j / 6 * Math.PI) * R, .34 + Math.sin(j / 6 * Math.PI) * R, s * z]; m.quad(p(k, .42, .8), p(k + 1, .42, .8), p(k + 1, .4, .97), p(k, .4, .97), col, idc); }
  m.caja(-1.86, 1.16, 0, .36, .05, 1.5, 0, col, nid()); for (const s of [1, -1]) m.caja(-1.86, .9, s * .6, .2, .28, .05, 0, neg, nid());
  m.caja(-.35, 1.39, 0, .42, .1, .34, 0, neg, nid()); 
  cara([[-1.18, 1.412, .32], [-.62, 1.41, .32], [-.62, 1.41, -.32], [-1.18, 1.412, -.32]].map((p, i, a) => a[(i + 0) % 4]), blanco, atlas.techo);
  for (const z of [-.2, .2]) cara([[.95, .892, z + .09], [1.94, .722, z + .09], [1.94, .722, z - .09], [.95, .892, z - .09]], blanco);
  cara([[-2.045, .4, -.24], [-2.045, .4, .24], [-2.045, .56, .24], [-2.045, .56, -.24]], blanco, atlas.patente);
  const g = new T.Group(), caja = new T.Group(); caja.add(new T.Mesh(m.geo(), mat)); g.add(caja);
  const r = new Malla(); r.tubo([0, 0, -.11], [0, 0, .11], .33, .33, 14, hex('#3A3E48'), .31, hex('#3A3E48')); for (const s of [1, -1]) { r.tubo([0, 0, s * .1], [0, 0, s * .118], .2, .19, 10, blanco, .62, blanco); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; r.caja(Math.cos(a) * .12, Math.sin(a) * .12 - .02, s * .12, .05, .05, .01, 0, neg, .8); } }
  const rg = r.geo(), ruedas = [[1.27, .84], [1.27, -.84], [-1.24, .84], [-1.24, -.84]].map(([x, z]) => { const e = new T.Group(), w = new T.Mesh(rg, mat); e.position.set(x, .33, z); e.add(w); g.add(e); return { eje: e, rueda: w }; });
  return { grupo: g, caja, ruedas };
}
function atlasAutos(numeros) {
  const at = new Atlas(512), r = azarCon(3), guardaR = at.celda(480, 26, (g, w, h) => guarda(g, w, h, '#fff', '#2B2F38', '#E0262F')), patente = at.celda(120, 40, (g, w, h) => letrero(g, w, h, 'La Pampa', '#fff', '#2B2F38', r, 900));
  const num = numeros.map(k => { const d = giro => at.celda(100, 74, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); trazoRect(g, 3, 3, w - 6, h - 6, r); g.translate(w / 2, h / 2); g.rotate(giro); g.fillStyle = '#2B2F38'; g.font = '900 58px Overpass'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, 0, 5); g.setTransform(1, 0, 0, 1, 0, 0); }); return { guarda: guardaR, patente, num: d(0), techo: d(Math.PI / 2) }; });
  return { textura: at.textura(), num };
}
window.Mundo = { FIESTAS, trazarPista, construir, hacerAuto, atlasAutos, Malla, hex, C, nid, trazoRect };
})();
