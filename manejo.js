/* Física de los autos y manejo de los rivales. Sin dibujo, así se puede probar sola. */
(() => {
'use strict';
const G = 9.81, L = 2.51, DT = 1 / 120;
const lim = (v, a, b) => v < a ? a : v > b ? b : v;

function nuevoAuto(pista, i, off) {
  const p = pista.eje[pista.en(i)], t = pista.tan[pista.en(i)], x = p[0] - t[1] * off, z = p[1] + t[0] * off;
  return { x, z, y: pista.altura(x, z), vy: 0, th: Math.atan2(t[1], t[0]), vx: 0, vz: 0, r: 0, giro: 0, i, off, s: i * 3, vuelta: 0, vf: 0, vl: 0, enAire: false, golpe: 0, patina: 0, tierra: 0, cab: 0, rol: 0, gas: 0, freno: 0 };
}

function ubicar(a, pista) {
  let mejor = 1e9, mi = a.i, ml = 0, mt = 0;
  for (let d = -10; d <= 10; d++) {
    if (!pista.cerrado && (a.i + d < 0 || a.i + d > pista.n - 1)) continue;
    const i = pista.en(a.i + d), p = pista.eje[i], t = pista.tan[i], dx = a.x - p[0], dz = a.z - p[1], q = dx * dx + dz * dz;
    if (q < mejor) { mejor = q; mi = i; mt = dx * t[0] + dz * t[1]; ml = -dx * t[1] + dz * t[0]; }
  }
  if (pista.cerrado) { const salto = mi - a.i; if (salto < -pista.n / 2) a.vuelta++; else if (salto > pista.n / 2) a.vuelta--; }
  a.i = mi; a.off = ml; a.s = mi * 3 + mt; a.avance = a.vuelta * pista.largo + a.s;
}

function paso(a, c, pista) {
  const cs = Math.cos(a.th), sn = Math.sin(a.th); let vf = a.vx * cs + a.vz * sn, vl = -a.vx * sn + a.vz * cs;
  const tierra = pista.sup[a.i], fuera = Math.abs(a.off) > pista.hw + (pista.circuito ? 1.3 : .3);
  const T = a.tipo || AUTOS[0]; let mu = fuera ? .62 * T.campo : tierra ? .8 * T.campo : 1.12, roce = fuera ? 1.5 / T.campo : tierra ? .45 : .2;
  a.guadal = false; let res = null; for (const g of pista.guadales) if (a.i >= g.i0 && a.i <= g.i1 && a.off * g.lado > -.2) { if (g.mu) { res = g; mu = Math.min(mu, g.mu); } else { a.guadal = true; mu = .5; roce = 3.4 + Math.abs(vf) * .06; } }
  // al pisar algo resbaloso la cola se va para un costado y la dirección responde tarde
  if (res && !a.enAire && a.res !== res) a.r += -res.lado * .75 * Math.min(1, Math.abs(vf) / 26); a.res = res;
  a.tierra = tierra || fuera ? 1 : 0;
  a.giro += lim(c.giro - a.giro, -DT * 5.5, DT * 5.5);
  const av = Math.abs(vf);
  if (!a.enAire) {
    let ac = 0;
    if (c.gas > 0) ac += c.gas * Math.min((c.fuerza || 1) * T.pot * (c.rebufo ? 1.05 : 1) * 195 / Math.max(av, 4), mu * G * .66);
    if (c.freno > 0) { if (vf > .6) ac -= c.freno * mu * G * .92 * T.frena; else ac -= c.freno * 4.2 * (vf > -9 ? 1 : 0); }
    if (c.mano && av > .5) ac -= Math.sign(vf) * mu * G * .38;
    ac -= vf * av * .00165 * (c.rebufo ? .55 : 1) + Math.sign(vf) * Math.min(roce, av * 4);
    const e = 1.2, pend = (pista.altura(a.x + cs * e, a.z + sn * e) - pista.altura(a.x - cs * e, a.z - sn * e)) / (2 * e); ac -= G * pend * .8; a.pend = pend;
    vf += ac * DT;
    const d = a.giro * .62 * T.dobla / (1 + Math.pow(av / 15, 1.55)), rMax = mu * G * (c.mano ? 1.9 : 1.2) / Math.max(av, 3.5);
    const rq = lim(vf * Math.tan(d) / L * (c.mano ? 1.9 : 1), -rMax, rMax);
    a.r += (rq - a.r) * (1 - Math.exp(-DT * (res ? 2.2 : tierra || fuera ? 6.5 : 10)));
    const agarre = mu * G * (c.mano ? .42 : 1), dv = lim(vl * 11 * DT, -agarre * DT, agarre * DT); vl -= dv;
    a.patina = Math.abs(vl) > 1.6 || (c.gas > .8 && av < 7) || (c.freno > .7 && av > 9) ? Math.min(1, .35 + Math.abs(vl) / 7) : 0;
  } else a.patina = 0;
  a.vx = vf * cs - vl * sn; a.vz = vf * sn + vl * cs; a.th += a.r * DT; a.x += a.vx * DT; a.z += a.vz * DT;
  a.gas = c.gas; a.freno = c.freno;
  const h = pista.altura(a.x, a.z), antes = a.hs === undefined ? h : a.hs; a.hs = h; const vh = (h - antes) / DT;
  if (a.enAire) { a.vy -= G * DT; a.y += a.vy * DT; if (a.y <= h) { a.y = h; a.golpe = Math.max(a.golpe, lim((vh - a.vy) * .7, 0, 6)); a.enAire = false; a.vy = vh; } }
  else { a.vy -= G * DT; const libre = a.y + a.vy * DT; if (libre > h + .0004 && av > 9) { a.enAire = true; a.y = libre; } else { a.y = h; a.vy = vh; } }
  ubicar(a, pista);
  const t = pista.tan[a.i], tope = (a.off > 0 ? pista.limD : pista.limI)[a.i] - .95, ex = Math.abs(a.off) - tope;
  if (ex > 0) {
    const s = Math.sign(a.off), nx = -t[1] * s, nz = t[0] * s; a.x -= nx * ex; a.z -= nz * ex;
    const vn = a.vx * nx + a.vz * nz;
    if (vn > 0) { a.vx -= nx * vn * 1.25; a.vz -= nz * vn * 1.25; const f = 1 - Math.min(.35, vn * .03); a.vx *= f; a.vz *= f; a.golpe = Math.max(a.golpe, vn); a.r *= .6;
      const rumbo = Math.atan2(t[1], t[0]); let q = Math.atan2(Math.sin(rumbo - a.th), Math.cos(rumbo - a.th)); if (Math.abs(q) < 1.2) a.th += q * Math.min(.12, vn * .02); }
    a.off = s * tope;
  }
  if (!pista.cerrado) { const p0 = pista.eje[0], t0 = pista.tan[0], b = (a.x - p0[0]) * t0[0] + (a.z - p0[1]) * t0[1]; if (a.i < 2 && b < 0) { a.x -= t0[0] * b; a.z -= t0[1] * b; } }
  a.vf = a.vx * Math.cos(a.th) + a.vz * Math.sin(a.th); a.vl = -a.vx * Math.sin(a.th) + a.vz * Math.cos(a.th);
}

function chocar(autos) {
  for (let i = 0; i < autos.length; i++) for (let j = i + 1; j < autos.length; j++) {
    const a = autos[i], b = autos[j]; if (Math.abs(a.x - b.x) > 5 || Math.abs(a.z - b.z) > 5) continue;
    for (const u of [-1.05, 1.05]) for (const w of [-1.05, 1.05]) { // dos círculos por auto
      const dx = b.x + Math.cos(b.th) * w - a.x - Math.cos(a.th) * u, dz = b.z + Math.sin(b.th) * w - a.z - Math.sin(a.th) * u, d = Math.hypot(dx, dz);
      if (d > 1.85 || d < 1e-4) continue; const nx = dx / d, nz = dz / d, e = (1.85 - d) / 2; a.x -= nx * e; a.z -= nz * e; b.x += nx * e; b.z += nz * e;
      const v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (v > 0) { a.vx -= nx * v * .6; a.vz -= nz * v * .6; b.vx += nx * v * .6; b.vz += nz * v * .6; a.golpe = Math.max(a.golpe, v); b.golpe = Math.max(b.golpe, v); }
    }
  }
}

/* Línea de carrera: relaja el eje dentro del ancho y calcula a qué velocidad se puede ir en cada punto */
function lineaIdeal(pista) {
  const { n, en, eje, tan, hw } = pista, o = new Float32Array(n), m = hw - 1.5, pt = i => { i = en(i); return [eje[i][0] - tan[i][1] * o[i], eje[i][1] + tan[i][0] * o[i]]; };
  const lo = new Float32Array(n).fill(-m), hi = new Float32Array(n).fill(m);
  for (const g of pista.guadales) for (let i = g.i0 - 2; i <= g.i1 + 2; i++) if (g.lado > 0) hi[en(i)] = -1.7; else lo[en(i)] = 1.7;
  for (const salto of [12, 6, 3, 2]) for (let v = 0; v < 90; v++) for (let i = 0; i < n; i++) {
    const a = pt(i - salto), b = pt(i + salto), t = tan[i], q = -((a[0] + b[0]) / 2 - eje[i][0]) * t[1] + ((a[1] + b[1]) / 2 - eje[i][1]) * t[0]; o[i] += (lim(q, lo[i], hi[i]) - o[i]) * .5;
  }
  const pts = Array.from({ length: n }, (_, i) => pt(i)), v = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = pts[en(i - 2)], b = pts[i], c = pts[en(i + 2)], A = Math.atan2(b[1] - a[1], b[0] - a[0]), B = Math.atan2(c[1] - b[1], c[0] - b[0]), k = Math.abs(Math.atan2(Math.sin(B - A), Math.cos(B - A))) / Math.max(3, Math.hypot(c[0] - a[0], c[1] - a[1]) / 2); v[i] = Math.min(60, Math.sqrt((pista.sup[i] ? .8 : 1.12) * G * .74 / Math.max(k, 1e-4))); }
  for (const l of pista.lomas) for (let i = l.i - 5; i <= l.i + 4; i++) v[en(i)] = Math.min(v[en(i)], l.a > 0 ? 36 : 40);
  for (let q = 0; q < 2; q++) for (let i = n - 1; i >= 0; i--) { if (!pista.cerrado && i === n - 1) continue; const s = en(i + 1), f = (pista.sup[i] ? .8 : 1.12) * G * .6; v[i] = Math.min(v[i], Math.sqrt(v[s] * v[s] + 2 * f * 3)); }
  return { o, v };
}
/* Tres autos: la cupé corre más, el compacto dobla y frena mejor, la camioneta se agarra en la tierra */
const AUTOS = [
  { id: 'cupe', nombre: 'Cupé', pot: 1, dobla: 1, frena: 1, campo: 1, talle: 1, alto: 1, nota: 'La más veloz en las rectas' },
  { id: 'compacto', nombre: 'Compacto', pot: .9, dobla: 1.15, frena: 1.12, campo: 1, talle: .9, alto: 1, nota: 'Dobla y frena mejor, corre menos' },
  { id: 'camioneta', nombre: 'Camioneta', pot: .95, dobla: .94, frena: .95, campo: 1.17, talle: 1.07, alto: 1.1, nota: 'Se agarra en la tierra y en la banquina' },
];
// Tiempo que tarda un piloto parejo en recorrer el tramo (una vuelta si es cerrado); coincide con el piloto automático con un 2 % de error
function tiempoRef(pista, ideal) {
  const meta = pista.cerrado ? pista.largo : (pista.n - 14) * 3, i0 = pista.cerrado ? 0 : 4; let v = 0, s = 0;
  for (let i = 0; i < Math.round(meta / 3); i++) { const j = pista.en(i0 + i), ac = Math.min(195 / Math.max(v, 4), (pista.sup[j] ? .8 : 1.12) * G * .66) - v * v * .00165; v = Math.min(ideal.v[j], Math.sqrt(v * v + 2 * ac * 3)); s += 3 / Math.max(v, 1); }
  return s;
}
// Ayuda para quien recién empieza: frena sola si se llega pasado a la curva y acompaña la dirección, menos cuando se dobla a propósito para el otro lado
function ayudar(a, c, pista, ideal) {
  if (a.vf > 3) { const q = piloto(a, pista, ideal, 1).giro; c.giro = lim(c.giro + q * (c.giro * q < 0 ? .12 : .4), -1, 1); }
  const va = Math.max(a.vf, 0); let v = 60; for (let k = 0; k < 5; k++) v = Math.min(v, ideal.v[pista.en(a.i + k)]); v *= .93;
  if (va > v + 1) { c.gas = 0; c.freno = Math.max(c.freno, lim((va - v) * .22, 0, 1)); } return c;
}
// Hasta dónde sirve girar a cada velocidad: más allá, las cubiertas no dan más
const tope = v => { const av = Math.max(8, Math.abs(v)); return Math.min(1, 1.45 * G * L / .62 * (1 + Math.pow(av / 15, 1.55)) / (av * av)); };
// Dirección con teclas o con los dedos: llega al tope en 0,12 s y vuelve en la mitad, así un toque corto corrige y no sacude
function volante(g, tecla, v, dt) {
  const m = tope(v), obj = tecla * m, vuelve = obj * g < 0 || Math.abs(obj) < Math.abs(g), q = m * dt / (vuelve ? .06 : .12);
  return g + lim(obj - g, -q, q);
}
function piloto(a, pista, ideal, nivel, autos) {
  const va = Math.max(a.vf, 0), ad = 2 + Math.round((3.2 + va * .33) / 3), i = pista.en(a.i + ad), p = pista.eje[i], t = pista.tan[i];
  let off = ideal.o[i] + (a.desvio || 0);
  if (autos) for (const b of autos) if (b !== a) { const d = b.avance - a.avance; if (d > 0 && d < 7 + va * .5 && b.vf < a.vf + 2 && Math.abs(b.off - a.off) < 2.3) off = b.off + (b.off > 0 ? -2.7 : 2.7); }
  off = lim(off, -pista.hw + 1.1, pista.hw - 1.1);
  const x = p[0] - t[1] * off, z = p[1] + t[0] * off, e = Math.atan2(z - a.z, x - a.x) - a.th, err = Math.atan2(Math.sin(e), Math.cos(e));
  let v = 60; for (let k = 0; k < 4; k++) v = Math.min(v, ideal.v[pista.en(a.i + k)]); v *= nivel;
  return { giro: lim(err * (2.1 + va * .07) - a.r * .08, -1, 1), gas: va < v ? lim((v - va) * .5, .1, 1) : 0, freno: va > v + .8 ? lim((va - v) * .22, 0, 1) : 0, mano: false, fuerza: nivel > 1 ? 1 : .8 + nivel * .2 };
}
window.Manejo = { AUTOS, tiempoRef, ayudar, tope, volante, DT, nuevoAuto, ubicar, paso, chocar, lineaIdeal, piloto, lim };
})();
