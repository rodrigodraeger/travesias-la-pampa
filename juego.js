/* Menú, carrera, cámara, tablero y sonido */
(async () => {
'use strict';
const T = THREE, $ = q => document.querySelector(q), { FIESTAS, trazarPista, construir, hacerAuto, atlasAutos, Malla, hex, nid } = window.Mundo, M = window.Manejo, lim = M.lim;
addEventListener('error', e => { $('#error').hidden = false; $('#error').textContent = 'El juego se frenó: ' + e.message; });
await Promise.all([400, 700, 900].map(p => document.fonts.load(`${p} 20px Overpass`)));
let lapiz; try { lapiz = crearLapiz($('#dibujo')); } catch (e) { $('#error').hidden = false; $('#error').textContent = e.message; throw e; }

const RIVALES = [{ n: 7, color: '#D81F2A', nombre: 'Vos' }, { n: 14, color: '#F2BE1A', nombre: 'El Ñandú' }, { n: 22, color: '#2A5FC4', nombre: 'El Puma' }, { n: 31, color: '#F1F4F6', nombre: 'La Liebre' }, { n: 'M', color: '#9AA3AD', nombre: 'La marca' }]; // el quinto es el fantasma de la mejor marca
const at = atlasAutos(RIVALES.map(r => String(r.n))); lapiz.matObjeto.uniforms.uAtlas.value = at.textura;
const escena = new T.Scene(), vistas = [0, 1].map(() => ({ cam: new T.PerspectiveCamera(62, 1, .3, 2600), camP: new T.Vector3(), camM: new T.Vector3(), temblor: 0, vel: 0, mira: 0, rolido: 0, empuje: 0, vf: 0, tapados: [], rect: [0, 0, 1, 1] }));
const modelos = RIVALES.map((r, i) => { const m = hacerAuto(lapiz.matObjeto, r.color, r.n, at.num[i]); m.grupo.rotation.order = 'YXZ'; escena.add(m.grupo); return m; });

/* polvo: globos de tinta que crecen y se achican */
const NP = 170, polvo = [], gp = new Malla(); for (const [x, y, z, s] of [[0, 0, 0, .8], [.55, .1, .3, .5], [-.5, .05, -.35, .55], [.05, .45, -.2, .5], [-.2, .1, .6, .45]]) gp.bola(x, y, z, s, s * .92, s, [1, 1, 1], 1.4, null, 2); gp.aplanar();
const mp = new T.InstancedMesh(gp.geo(), lapiz.matMundo, NP); mp.frustumCulled = false; for (let i = 0; i < NP; i++) { polvo.push({ v: 0 }); mp.setColorAt(i, new T.Color(1, 1, 1)); } mp.count = 0; escena.add(mp); escena.matrixAutoUpdate = false; // la escena y el mundo no se mueven: sin esto se recalculan todas las matrices en cada pasada
let ip = 0; const cT = new T.Color(...hex('#E2C391')), cH = new T.Color(...hex('#E4E8EC')), cP = new T.Color(...hex('#CBCB7C'));
function soplar(a, tipo) { const p = polvo[ip]; ip = (ip + 1) % NP; const s = Math.random() < .5 ? .75 : -.75, c = Math.cos(a.th), n = Math.sin(a.th); Object.assign(p, { v: 1, color: tipo, giro: Math.random() * 6.3, d: .7 + Math.random() * .5, x: a.x - c * 1.5 - n * s, y: a.y + .2, z: a.z - n * 1.5 + c * s, vx: a.vx * .18 + (Math.random() - .5) * 1.6, vz: a.vz * .18 + (Math.random() - .5) * 1.6, r: .22 + Math.random() * .3, vy: 0 }); }
const FESTEJO = ['#D0202A', '#F7C928', '#1E5FA8', '#2E9B57', '#F6F8F8'].map(q => new T.Color(...hex(q)));
function globo() { const a = autos[ganador], w = Math.random() * 6.3, r = 3 + Math.random() * 4, p = polvo[ip]; ip = (ip + 1) % NP; Object.assign(p, { v: 1, color: FESTEJO[ip % 5], giro: Math.random() * 6.3, d: 3.5, x: a.x + Math.cos(w) * r, y: a.y, z: a.z + Math.sin(w) * r, vx: .3, vz: .2, vy: 1.6, r: .2 + Math.random() * .16 }); }
const m4 = new T.Matrix4(), q0 = new T.Quaternion(), eY = new T.Vector3(0, 1, 0), v3 = new T.Vector3(), e3 = new T.Vector3();
function moverPolvo(dt) {
  let n = 0; // los que están vivos van adelante, así la placa no dibuja los demás
  for (const p of polvo) {
    if (p.v <= 0) continue; p.v -= dt / p.d; p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * (p.vy || .7); const k = 1 - p.v; let e = p.r * (1 + k * (p.vy ? .5 : 2)) * Math.min(1, p.v * 3.5), d = 1e9;
    for (let j = 0; j < nv(); j++) d = Math.min(d, Math.hypot(p.x - vistas[j].cam.position.x, p.z - vistas[j].cam.position.z)); e *= lim((d - 2.4) / 2.4, 0, 1); if (e < .01 || e < .2 && k > .3) continue;
    mp.setMatrixAt(n, m4.compose(v3.set(p.x, p.y, p.z), q0.setFromAxisAngle(eY, p.giro), e3.setScalar(e))); mp.setColorAt(n++, p.color);
  }
  mp.count = n; mp.instanceMatrix.needsUpdate = mp.instanceColor.needsUpdate = true;
}

/* huellas de goma: dos tiras oscuras por auto que quedan en el asfalto; llevan el mismo número de objeto que la calle, así no se les dibuja contorno */
const NH = 900, gh = new T.BufferGeometry(), llena = (n, v) => new T.Float32BufferAttribute(Float32Array.from({ length: NH * 4 * n }, (_, i) => v[i % n]), n); let ih = 0;
for (const [q, v] of [['position', [0, 0, 0]], ['normal', [0, 1, 0]], ['uv', Malla.blanco], ['aColor', hex('#5C606C')], ['aId', [0]]]) gh.setAttribute(q, llena(v.length, v)); gh.setIndex(Array.from({ length: NH * 6 }, (_, i) => (i / 6 | 0) * 4 + [0, 1, 2, 2, 1, 3][i % 6])); gh.setDrawRange(0, 0);
const huellas = new T.Mesh(gh, lapiz.matMundo); huellas.frustumCulled = false; huellas.layers.set(2); for (const V of vistas) V.cam.layers.enable(2); escena.add(huellas); // la capa 2 no hace sombra
function marcar(a) {
  const on = a.patina > .3 && !a.tierra && !a.enAire && Math.abs(a.vf) > 1, c = Math.cos(a.th), s = Math.sin(a.th), h = a.huella ||= [];
  [.8, -.8].forEach((l, q) => {
    const x = a.x - c * 1.24 - s * l, z = a.z - s * 1.24 + c * l, u = h[q]; if (!on || !u) { h[q] = on ? { x, z } : null; return; }
    const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz); if (d < .7) return; const nx = -dz / d * .1, nz = dx / d * .1, b = [[x - nx, z - nz], [x + nx, z + nz]];
    [...(u.b || [[u.x - nx, u.z - nz], [u.x + nx, u.z + nz]]), ...b].forEach(([px, pz], i) => gh.attributes.position.setXYZ(ih % NH * 4 + i, px, pista.altura(px, pz) + .212, pz));
    ih++; gh.setDrawRange(0, Math.min(ih, NH) * 6); gh.attributes.position.needsUpdate = true; h[q] = { x, z, b };
  });
}

/* ---- estado ---- */
let estado = 'menu', tramo, pista, mundo, ideal, autos = [], t = 0, reloj = 0, cuenta = 0, camara = 0, orden = [], jug = 1, marcador = [0, 0], limite = 0, cierre = 0, fiesta = '';
let modo = 'uno', turnos = null, quien = 0, comp = null, ganador = 0, nivel = 1, serie = '', nombres = [], autoTipo = [0, 0], ref = 0, fantasma = null, panelT = 0;
// f: cuánto más que el tiempo de referencia tardan los rivales cuando corren aparte, en los tramos abiertos
const NIVELES = [{ nombre: 'Tranqui: ayuda a frenar y doblar', riv: .9, f: [1.25, 1.33, 1.42] }, { nombre: 'Normal', riv: 1, f: [1.09, 1.15, 1.22] }, { nombre: 'Bravo: rivales a fondo', riv: 1.035, f: [1, 1.045, 1.1] }];
const ORD = ['primer', 'segundo', 'tercer', 'cuarto'], PUNTOS = [10, 7, 5, 3], quieto = () => estado === 'menu' || estado === 'espera' || estado === 'podio', esc = q => String(q).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const nv = () => quieto() ? 1 : jug, nombreDe = k => k >= jug ? RIVALES[k].nombre : turnos ? turnos[quien] : nombres[k] || (jug === 2 ? 'Equipo ' + (k + 1) : 'Vos'); // jug: cuántas personas manejan a la vez; son los primeros autos
let guardado = {}; try { guardado = JSON.parse(localStorage.getItem('travesias2')) || {}; } catch { /* sin almacenamiento, se juega igual */ }
const guardar = () => { try { localStorage.setItem('travesias2', JSON.stringify(guardado)); } catch { /* sin almacenamiento */ } };
const medalla = s => s <= ref * 1.03 ? 'oro' : s <= ref * 1.13 ? 'plata' : s <= ref * 1.27 ? 'bronce' : '';
const clave = id => id + (fiesta ? '|' + fiesta : ''); // cada festividad lleva su propia marca
const cent = s => Math.round(s * 100) / 100; // los tiempos valen en centésimas, así las sumas y las diferencias dan igual que a mano
const fmt = s => { const c = Math.round(s * 100), d = q => String(q).padStart(2, '0'); return `${Math.floor(c / 6000)}:${d(Math.floor(c / 100) % 60)},${d(c % 100)}`; }, dif = s => s.toFixed(2).replace('.', ',');

// Lo que se dibuja queda entre el paso anterior de la física y el actual; sin esto el auto tiembla contra la cámara, porque la pantalla no va a 120 cuadros
const fijar = a => { a.p = { x: a.x, y: a.y, z: a.z, th: a.th }; a.d = { ...a.p }; };
const posar = u => { for (const a of autos) for (const q in a.d) a.d[q] = a.p[q] + (a[q] - a.p[q]) * u; };

function cargar(id) {
  if (mundo) { escena.remove(mundo.grupo); mundo.soltar(); }
  tramo = TRAMOS.find(q => q.id === id); pista = trazarPista(tramo, fiesta); ideal = M.lineaIdeal(pista); ref = M.tiempoRef(pista, ideal) * (pista.cerrado ? tramo.vueltas : 1); fantasma = guardado._traza?.[clave(id)] || null;
  mundo = construir(pista, lapiz.matMundo); lapiz.atlas(mundo.atlas); escena.add(mundo.grupo); mapaChico = null; gh.attributes.aId.array.fill(mundo.idAsf); gh.attributes.aId.needsUpdate = true; formar();
}
function formar(lugares) { // sin lugares, la grilla de largada
  const cuantos = lugares ? lugares.length : pista.cerrado && !turnos ? 4 : jug, i0 = pista.cerrado ? pista.n - 5 : 4;
  autos = Array.from({ length: cuantos }, (_, k) => {
    const puesto = k < jug ? cuantos - 1 - k : k - jug, a = lugares ? M.nuevoAuto(pista, ...lugares[k]) : M.nuevoAuto(pista, i0 - Math.floor(puesto / 2) * 3, cuantos === 1 ? 0 : puesto % 2 ? 2.2 : -2.2); // quienes juegan largan al fondo
    if (pista.cerrado) a.vuelta = -1; a.k = k; a.nivel = k < jug ? 1 : (jug === 2 ? [.97, .93] : [.985, .955, .92])[k - jug] * NIVELES[nivel].riv; a.tipo = M.AUTOS[k < jug ? autoTipo[turnos ? 0 : k] : 0]; a.traza = []; a.desvio = [0, .5, -.6, .3][k];
    M.ubicar(a, pista); a.y = pista.altura(a.x, a.z); a.fin = 0; a.vMax = 0; a.parciales = []; a.aviso = null; a.acel = 0; fijar(a); return a;
  });
  modelos.forEach((m, k) => { m.grupo.visible = k < cuantos; const q = autos[k]?.tipo || M.AUTOS[0]; m.grupo.scale.setScalar(q.talle); m.caja.scale.y = q.alto; }); reloj = 0; orden = [...autos]; limite = 0; cierre = 0; polvo.forEach(p => p.v = 0); ih = 0; gh.setDrawRange(0, 0); vestir(1); for (let j = 0; j < 2; j++) camarita(1, true, j);
}
function largar() { sonido.arrancar(); $('#menu').hidden = $('#fin').hidden = true; document.body.classList.add('jugando'); document.activeElement?.blur(); fantasma = (turnos ? comp.mejor?.traza : guardado._traza?.[clave(tramo.id)]) || null; formar(); estado = 'cuenta'; cuenta = 3.4; medir(); }
function alMenu() { estado = 'menu'; comp = turnos = null; medir(); $('#fin').hidden = true; $('#menu').hidden = false; document.body.classList.remove('jugando'); formar(); listar(); }
function panel(tit, sub, filas, a, verB, c) { $('#fin-t').textContent = tit; $('#fin-s').textContent = sub; $('#fin-s').hidden = !sub; $('#fin-l').innerHTML = filas; $('#fin-a').textContent = a; $('#fin-b').hidden = !verB; $('#fin-c').textContent = c; $('#fin').hidden = false; panelT = t; soltar(); $('#fin').focus(); } // el foco va al panel y no a un botón: Enter y espacio son mandos y pueden venir apretados
function etapasDe() { return (serie === 'loc' ? TRAMOS.filter(z => z.loc === tramo.loc) : serie === 'todo' ? TRAMOS : serie ? TRAMOS.filter(z => z.tipo === serie) : [tramo]).map(z => z.id); }
function empezar() { // desde el menú: carrera suelta, copa por puntos o torneo por turnos
  if (modo === 'turnos' && nombres.length < 2) { $('#f-datos').textContent = 'Para el torneo por turnos hacen falta al menos dos nombres, separados por coma.'; $('#nombres').focus(); return; }
  turnos = modo === 'turnos' ? nombres : null; quien = 0; // van: cuántas personas ya corrieron este tramo; mejor: el tiempo que corre como fantasma
  comp = turnos || serie ? { etapas: etapasDe(), n: 0, van: 0, mejor: null, filas: turnos ? turnos.map(n => ({ nombre: n, total: 0, hechas: 0 })) : [0, 1, 2, 3].map(k => ({ nombre: nombreDe(k), persona: k < jug, total: 0, ganados: 0, ult: 0 })) } : null;
  if (comp && tramo.id !== comp.etapas[0]) cargar(comp.etapas[0]);
  if (!turnos) return largar();
  const n = comp.etapas.length; darTurno(`Cada cual corre ${n > 1 ? 'los ' + n + ' tramos' : 'el tramo'} por turno, a solas contra el reloj, y gana ${n > 1 ? 'la menor suma de tiempos' : 'el menor tiempo'}.${n > 1 ? ' En cada tramo cambia quién larga primero.' : ''} Se empieza en ${tramo.loc}: ${tramo.nombre}.`, turnos.map((q, i) => `<tr><td>Larga ${i + 1}.º</td><td>${esc(q)}</td></tr>`).join(''));
}
function darTurno(sub, filas) { $('#menu').hidden = true; formar(); estado = 'espera'; medir(); panel('Turno de ' + turnos[quien], sub, filas, 'Largar', false, 'Volver al menú'); }
const dejar = () => turnos ? 'Dejar el torneo' : 'Dejar la copa';
// Una copa o un torneo se guarda después de cada carrera y se puede seguir otro día
const guardarComp = final => { if (final) delete guardado._comp; else guardado._comp = { ...comp, turnos, quien, modo, serie, nivel, fiesta, auto: autoTipo, nombres }; guardar(); };
function retomar() {
  const c = guardado._comp, z = tramo.id !== c.etapas[c.n] || fiesta !== c.fiesta; modo = c.modo; jug = modo === 'dos' ? 2 : 1; marcador = [0, 0]; ({ serie, nivel, fiesta, turnos, quien, nombres, auto: autoTipo } = c); comp = c; $('#nombres').value = nombres.join(', '); recordar();
  if (z) cargar(c.etapas[c.n]); if (!turnos) return largar(); darTurno(`Tramos completos: ${c.n} de ${c.etapas.length}. Se sigue en ${tramo.loc}: ${tramo.nombre}.`, tablaTurnos().map(q => `<tr><td>${esc(q[0])}</td><td>${q[1]}</td></tr>`).join(''));
}
function tablaTurnos() { const tb = [...comp.filas].sort((a, b) => b.hechas - a.hechas || a.total - b.total), p = tb[0]; return tb.map((F, i) => [!F.hechas || F.hechas < p.hechas ? F.nombre : `${tb.findIndex(q => q.total === F.total) + 1}.º ${F.nombre}`, !F.hechas ? 'Sin correr' : F.hechas < p.hechas ? 'Le falta correr' : fmt(F.total) + (i ? ` (+${dif(F.total - p.total)})` : ''), F.nombre]); }
function seguir() {
  if (estado === 'pausa') return pausa();
  if (!comp) { elegir(siguiente().id); return largar(); }
  if (comp.n >= comp.etapas.length) return empezar(); // revancha
  if (tramo.id !== comp.etapas[comp.n]) cargar(comp.etapas[comp.n]); largar();
}
// Tiempos de los cuatro de la etapa. En un tramo abierto los rivales corren aparte, como en un rally, y en una carrera se estima lo que le falta a quien no llegó.
function resultado() {
  const meta = pista.cerrado ? tramo.vueltas * pista.largo : (pista.n - 14) * 3, r = azarCon(TRAMOS.indexOf(tramo) * 31 + nivel + 7);
  const res = autos.map(a => ({ k: a.k, x: a.fin ? a.cruce : a.k < jug ? 1e9 : reloj + (meta - a.avance) / Math.max(12, a.avance / reloj) }));
  for (let k = autos.length; k < 4; k++) res.push({ k, x: ref * NIVELES[nivel].f[k - jug] * (1 + (r() - .5) * .03) });
  return res.sort((a, b) => a.x - b.x).map(({ k, x }) => ({ k, t: x === 1e9 ? null : cent(x) })); // dos autos con la misma centésima quedan en el orden en que cruzaron
}
function anotar(a) { // marca del tramo, con su fantasma, su medalla y la tabla con nombres
  const c = clave(tramo.id), ant = guardado[c], mejor = !ant || a.fin < ant, med = medalla(a.fin), n = turnos ? turnos[quien] : nombres[0];
  if (mejor) { guardado[c] = a.fin; (guardado._traza ||= {})[c] = fantasma = a.traza; (guardado._med ||= {})[c] = med; }
  if (n) { const T = (guardado._tabla ||= {})[c] ||= []; T.push({ n, t: a.fin }); T.sort((x, y) => x.t - y.t); guardado._tabla[c] = T.filter((x, i) => T.findIndex(y => y.n === x.n) === i).slice(0, 5); }
  guardar(); return { ant, mejor, med };
}
function terminar() {
  estado = 'fin'; document.body.classList.remove('jugando'); const yo = autos[0], f = [], fila = (a, b, c) => f.push(`<tr${c ? ' class="yo"' : ''}><td>${esc(a)}</td><td>${esc(b)}</td></tr>`), rot = q => f.push(`<tr><th colspan="2">${q}</th></tr>`);
  let titulo, sub = '', final = false, puestos = [0], foto = false; ganador = 0; const an = jug === 1 && yo.fin ? anotar(yo) : null;
  const propias = () => {
    if (!an) return; fila(an.mejor && an.ant ? 'La marca anterior' : 'La mejor marca', fmt(an.mejor ? an.ant || yo.fin : an.ant)); if (an.med) fila('Medalla', 'De ' + an.med);
    if (pista.cerrado && tramo.vueltas > 1) { const v = [...yo.parciales, yo.fin]; fila('Tu mejor vuelta', fmt(Math.min(...v.map((x, i) => x - (v[i - 1] || 0))))); }
    fila('Velocidad máxima', Math.round(yo.vMax * 3.6) + ' km/h');
  };
  if (turnos) {
    const F = comp.filas[quien], nom = turnos[quien], m = comp.mejor; F.total = cent(F.total + yo.fin); F.hechas++; titulo = `${nom}: ${fmt(yo.fin)}`;
    if (m) sub = yo.fin < m.t ? `Le sacó ${dif(m.t - yo.fin)} s a ${m.n}. ` : yo.fin > m.t ? `Quedó a ${dif(yo.fin - m.t)} s de ${m.n}. ` : `Igualó el tiempo de ${m.n}. `; if (an.mejor && an.ant) sub += 'Es la mejor marca del tramo. '; if (!m || yo.fin < m.t) comp.mejor = { n: nom, t: yo.fin, traza: yo.traza };
    if (++comp.van === turnos.length) { comp.van = 0; comp.n++; comp.mejor = null; } quien = (comp.n + comp.van) % turnos.length; final = comp.n >= comp.etapas.length;
    const tb = tablaTurnos(), g = tb.filter(q => q[0].startsWith('1.º')).map(q => q[2]);
    if (final) { titulo = g.length > 1 ? 'Empataron ' + new Intl.ListFormat('es').format(g) : 'Ganó ' + g[0]; sub = `${nom} cerró con ${fmt(yo.fin)}.`; } else { const z = TRAMOS.find(q => q.id === comp.etapas[comp.n]); sub += `Sigue ${turnos[quien]}${z !== tramo ? ` en ${z.loc}: ${z.nombre}` : ''}.`; }
    rot(final ? 'Clasificación final' + (comp.etapas.length > 1 ? ', por suma de tiempos' : '') : comp.etapas.length > 1 ? `Suma de tiempos, tramo ${comp.n + 1} de ${comp.etapas.length}` : 'Tiempos');
    tb.forEach(q => fila(q[0], q[1], final ? g.includes(q[2]) : q[2] === nom)); if (!final) propias();
  } else {
    const res = resultado(), p = res.findIndex(r => r.k === 0);
    if (jug === 1) titulo = p ? `Llegaste en ${ORD[p]} lugar` : pista.cerrado ? 'Ganaste la carrera' : 'Ganaste el tramo';
    else { const [g, q] = res.filter(r => r.k < 2); marcador[g.k]++; titulo = `${nombreDe(g.k)} le ganó a ${nombreDe(q.k)}`; foto = g.t && g.t === q.t; }
    if (!pista.cerrado) sub = jug === 2 ? 'Los otros dos autos corrieron aparte y se comparan los tiempos.' : 'En la tierra cada auto larga solo y se comparan los tiempos.';
    if (foto) sub = 'Cruzaron con menos de una centésima de diferencia. ' + sub;
    res.forEach((r, i) => fila(`${i + 1}.º ${nombreDe(r.k)}`, r.t == null ? 'Sin llegar' : fmt(r.t) + (i ? ` (+${dif(r.t - res[0].t)})` : '') + (comp ? `, ${PUNTOS[i]} puntos` : ''), r.k < jug));
    if (comp) {
      res.forEach((r, i) => { const F = comp.filas[r.k]; F.ult = r.t == null ? 0 : PUNTOS[i]; F.total += F.ult; if (!i) F.ganados++; }); comp.n++; final = comp.n >= comp.etapas.length;
      const tb = [...comp.filas].sort((a, b) => b.total - a.total || b.ganados - a.ganados || b.ult - a.ult); ganador = comp.filas.indexOf(tb[0]); puestos = comp.filas.map(F => tb.indexOf(F)); rot(final ? 'Posiciones finales de la copa' : `Copa, ${comp.n} de ${comp.etapas.length} tramos`); tb.forEach((F, i) => fila(`${i + 1}.º ${F.nombre}`, F.total + ' puntos', F.persona));
      if (final) titulo = tb[0].persona ? (jug === 1 ? 'Ganaste la copa' : tb[0].nombre + ' ganó la copa') : 'La copa fue para ' + tb[0].nombre; if (final && tb[0].total === tb[1].total) sub = 'Hubo empate en puntos: desempatan los tramos ganados y después el último tramo.';
    } else if (jug === 2) autos.slice(0, 2).forEach(a => fila('Carreras ganadas por ' + nombreDe(a.k), marcador[a.k]));
    propias();
  }
  if (comp) guardarComp(final); if (final) { formar(puestos.map(p => [[4, 0], [3, -2.6], [3, 2.6], [1, 0]][p].map((v, i) => i ? v : v + (pista.cerrado ? 0 : 5)))); estado = 'podio'; medir(); } // los autos, por puesto, frente al arco
  const z = comp ? null : siguiente();
  panel(titulo, sub, f.join(''), comp ? (final ? 'Jugar la revancha' : turnos ? 'Largar: ' + turnos[quien] : 'Largar el tramo siguiente') : `Seguir: ${z.loc}, ${ROTULO[z.tipo].toLowerCase()}`, !comp, comp ? (final ? 'Volver al menú' : dejar()) : 'Elegir otro tramo');
}
const siguiente = () => TRAMOS[(TRAMOS.indexOf(tramo) + 1) % TRAMOS.length];
let previo; // a qué se vuelve al salir de la pausa: la cuenta o la carrera
function pausa() { if ((estado === 'corriendo' || estado === 'cuenta') && !cierre) { previo = estado; estado = 'pausa'; panel('Pausa', '', '', 'Seguir corriendo', !comp, comp ? dejar() : 'Elegir otro tramo'); document.body.classList.remove('jugando'); $('#fin-a').focus(); } else if (estado === 'pausa') { estado = previo; $('#fin').hidden = true; document.body.classList.add('jugando'); document.activeElement.blur(); } }

/* ---- mandos ---- */
const tec = [{}, {}], soltar = () => { for (const q of tec) for (const k in q) q[k] = 0; };
const UNO = { ArrowUp: [0, 'gas'], KeyW: [0, 'gas'], ArrowDown: [0, 'freno'], KeyS: [0, 'freno'], ArrowLeft: [0, 'izq'], KeyA: [0, 'izq'], ArrowRight: [0, 'der'], KeyD: [0, 'der'], Space: [0, 'mano'] };
// de a dos no se usan Shift ni Control: Shift cinco veces abre un cartel de Windows y Control con W cierra la pestaña
const DOS = { KeyW: [0, 'gas'], KeyS: [0, 'freno'], KeyA: [0, 'izq'], KeyD: [0, 'der'], Space: [0, 'mano'], ArrowUp: [1, 'gas'], ArrowDown: [1, 'freno'], ArrowLeft: [1, 'izq'], ArrowRight: [1, 'der'], Enter: [1, 'mano'], NumpadEnter: [1, 'mano'], Numpad0: [1, 'mano'] };
addEventListener('keydown', e => {
  if (e.target.matches?.('input, select')) { if (e.code === 'Enter') e.target.blur(); return; }
  const enBoton = document.activeElement?.tagName === 'BUTTON' && estado !== 'corriendo' && estado !== 'cuenta', m = (jug === 2 ? DOS : UNO)[e.code];
  if (m && !enBoton && estado !== 'menu') { tec[m[0]][m[1]] = 1; e.preventDefault(); } if (e.repeat) return;
  if (estado === 'corriendo') { if (e.code === 'KeyR') volver(autos[0]); if (e.code === 'Backspace' && jug === 2) { volver(autos[1]); e.preventDefault(); } }
  if (e.code === 'KeyC') camara = (camara + 1) % 3; if (e.code === 'KeyM') sonido.callar(); if (e.code === 'KeyF') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (e.code === 'Escape' || e.code === 'KeyP') pausa(); if (e.code === 'Enter' && !enBoton) { if (estado === 'menu') empezar(); else if ((estado === 'fin' || quieto()) && t - panelT > 1.2) seguir(); }
});
addEventListener('keyup', e => { const m = (jug === 2 ? DOS : UNO)[e.code]; if (m) tec[m[0]][m[1]] = 0; }); addEventListener('blur', () => { soltar(); if (estado === 'corriendo' || estado === 'cuenta') pausa(); });
// Cada mitad de los botones es una sola zona y vale el más cercano: el pulgar se desliza de uno a otro y no se pierde si se corre para arriba
const dedo = matchMedia('(pointer: coarse)');
document.querySelectorAll('#dedos div').forEach(z => {
  const bs = [...z.children], en = new Map(), marcar = () => { for (const b of bs) { const on = [...en.values()].includes(b); tec[0][b.dataset.k] = on ? 1 : 0; b.classList.toggle('on', on); } };
  const cerca = e => bs.reduce((m, b) => { const r = b.getBoundingClientRect(), d = r.width ? Math.abs(e.clientX - r.left - r.width / 2) : 1e9; return d < m[0] ? [d, b] : m; }, [1e9])[1];
  z.addEventListener('pointerdown', e => { e.preventDefault(); z.setPointerCapture(e.pointerId); en.set(e.pointerId, cerca(e)); marcar(); });
  z.addEventListener('pointermove', e => { if (en.has(e.pointerId)) { en.set(e.pointerId, cerca(e)); marcar(); } });
  z.addEventListener('lostpointercapture', e => { en.delete(e.pointerId); marcar(); });
});
$('#pausar').onclick = pausa; $('#volver').onclick = () => { if (estado === 'corriendo') volver(autos[0]); }; $('#largar').onclick = empezar; $('#retomar').onclick = retomar; $('#fin-b').onclick = largar; $('#fin-c').onclick = alMenu;
$('#fin-a').onclick = seguir;
function volver(a) { const i = pista.en(a.i), b = M.nuevoAuto(pista, i, ideal.o[i]); Object.assign(a, { x: b.x, z: b.z, y: b.y, vy: 0, th: b.th, vx: 0, vz: 0, r: 0, giro: 0, hs: undefined, enAire: false }); a.quieto = 0; a.huella = null; fijar(a); }

/* ---- sonido: motor y piso, nada más ---- */
const sonido = (() => {
  let cx, sal, mudo = false, voces = [];
  const motor = () => {
    const fm = cx.createBiquadFilter(); fm.type = 'lowpass'; const gm = cx.createGain(); gm.gain.value = 0; const onda = cx.createWaveShaper(); onda.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.4)); const pan = cx.createStereoPanner(); fm.connect(onda).connect(gm).connect(pan).connect(sal);
    const o1 = cx.createOscillator(); o1.type = 'sawtooth'; const o2 = cx.createOscillator(); o2.type = 'square'; const g2 = cx.createGain(); g2.gain.value = .5; o1.connect(fm); o2.connect(g2).connect(fm); o1.start(); o2.start();
    return { o1, o2, fm, gm, pan };
  };
  const conPiso = b => { // quien maneja oye además el piso, la goma y el piano de las curvas
    const v = motor(), nodo = () => { const s = cx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
    const fr = cx.createBiquadFilter(); fr.type = 'lowpass'; const gr = cx.createGain(); gr.gain.value = 0; nodo().connect(fr).connect(gr).connect(v.pan);
    const fd = cx.createBiquadFilter(); fd.type = 'bandpass'; fd.frequency.value = 1500; fd.Q.value = 1.4; const gd = cx.createGain(); gd.gain.value = 0; nodo().connect(fd).connect(gd).connect(v.pan);
    const op = cx.createOscillator(), gp = cx.createGain(); gp.gain.value = 0; op.connect(gp).connect(gr.gain); op.start();
    return Object.assign(v, { fr, gr, gd, op, gp });
  };
  document.addEventListener('visibilitychange', () => { if (cx) document.hidden ? cx.suspend() : cx.resume(); }); // con la pestaña tapada no hay cuadros y el motor quedaría sonando
  return {
    arrancar() {
      if (cx) { cx.resume(); return; } cx = new AudioContext(); sal = cx.createGain(); sal.gain.value = mudo ? 0 : .5; sal.connect(cx.destination);
      const b = cx.createBuffer(1, cx.sampleRate * 2, cx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .72 + (Math.random() * 2 - 1) * .28; d[i] = l * 2; }
      voces = [conPiso(b), conPiso(b), motor(), motor()];
    },
    callar() { mudo = !mudo; if (sal) sal.gain.value = mudo ? 0 : .5; decir(mudo ? 'Sonido apagado' : 'Sonido prendido'); },
    mover(on) {
      if (!cx) return; const n = cx.currentTime, p = (x, v) => x.setTargetAtTime(v, n, .05);
      voces.forEach((z, k) => {
        const a = autos[k], maneja = on && k < jug; if (z.gr && !maneja) for (const q of [z.gr, z.gd, z.gp]) p(q.gain, 0); if (!on || !a) return p(z.gm.gain, 0);
        const { rpm, corte } = a.motor, gas = estado === 'cuenta' ? a.acel : a.gas, v = Math.abs(a.vf); let f = 27 + rpm * 88 + gas * 4 + k * 3, vol = (.1 + gas * .1) * (corte > 0 ? .35 : 1), lado = 0;
        if (maneja) {
          const q = jug === 2 ? .7 : 1, piano = pista.circuito && !a.enAire && v > 4 && Math.abs(Math.abs(a.off) - pista.hw - .5) < .9; vol *= q; if (jug === 2) lado = k ? .45 : -.45;
          p(z.gr.gain, Math.min(.5, v * .011) * (a.enAire ? 0 : a.guadal ? 1.3 : a.tierra ? 1 : .3) * q); p(z.fr.frequency, 300 + v * (a.tierra ? 26 : 14)); p(z.gd.gain, a.patina > .4 && !a.tierra ? a.patina * .13 * q : 0); p(z.gp.gain, piano ? .16 * q : 0); p(z.op.frequency, 10 + v * .7);
        } else { // un rival se oye según lo cerca que esté, del lado por el que viene y con el tono corrido por la velocidad
          const o = autos.slice(0, jug).reduce((m, b) => Math.hypot(b.x - a.x, b.z - a.z) < Math.hypot(m.x - a.x, m.z - a.z) ? b : m), dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz) + 1;
          vol *= .9 / (1 + (d / 8) ** 2); f *= 340 / (340 + ((a.vx - o.vx) * dx + (a.vz - o.vz) * dz) / d); lado = lim((dz * Math.cos(o.th) - dx * Math.sin(o.th)) / (d + 3), -.8, .8);
        }
        p(z.o1.frequency, f); p(z.o2.frequency, f * .502); p(z.fm.frequency, 260 + rpm * 900 + gas * 900); p(z.gm.gain, vol); p(z.pan.pan, lado);
      });
    },
  };
})();
// Sube de marcha al pasar el límite y baja recién 2,5 m/s por debajo, así no baila entre dos. En la largada el motor responde al acelerador.
const PASOS = [0, 14, 22, 31, 40, 52]; function marcha(a, dt) {
  const v = Math.abs(a.vf), m = a.motor ||= { n: 1, corte: 0, rpm: .22 }, antes = m.n; while (m.n < 5 && v > PASOS[m.n]) m.n++; while (m.n > 1 && v < PASOS[m.n - 1] - 2.5) m.n--; m.corte = m.n > antes ? .1 : m.corte - dt;
  const q = PASOS[m.n - 1] * .62; m.g = a.vf < -.5 ? 'R' : m.n; m.rpm = estado === 'cuenta' ? m.rpm + (.22 + a.acel * .5 - m.rpm) * Math.min(1, dt * 7) : lim(.22 + .78 * (v - q) / (PASOS[m.n] - q), .2, 1);
}

/* ---- simulación ---- */
// Mandos de consola: uno solo maneja el primer auto, o el segundo si se corre de a dos; con dos, uno cada cual
const pads = () => [...(navigator.getGamepads?.() || [])].filter(Boolean), padDe = j => { const P = pads(); return jug === 2 ? (P.length > 1 ? P[j] : j ? P[0] : null) : P[0]; };
function mandos(j) {
  const q = tec[j], p = padDe(j), a = autos[j]; let tecla = (q.der ? 1 : 0) - (q.izq ? 1 : 0), giro = 0, gas = q.gas ? 1 : 0, freno = q.freno ? 1 : 0, mano = !!q.mano;
  if (p) { const b = i => p.buttons[i]?.value || 0, x = p.axes[0] || 0; if (Math.abs(x) > .12) giro = Math.sign(x) * ((Math.abs(x) - .12) / .88) ** 1.4 * M.tope(a.vf); tecla = lim(tecla + b(15) - b(14), -1, 1); gas = Math.max(gas, b(7), b(0)); freno = Math.max(freno, b(6), b(1)); mano = mano || b(2) > .5; }
  a.vol = M.volante(a.vol || 0, tecla, a.vf, M.DT); return { giro: lim(giro + a.vol, -1, 1), gas, freno, mano };
}
const antesPad = {};
function botonesPad() {
  for (const p of pads()) {
    const ya = antesPad[p.index] || [], ap = i => p.buttons[i]?.pressed && !ya[i], j = [0, 1].find(q => padDe(q) === p) ?? 0;
    if (estado === 'corriendo' || estado === 'cuenta') { if (ap(9)) pausa(); if (ap(3) && estado === 'corriendo') volver(autos[j]); if (ap(5)) camara = (camara + 1) % 3; }
    else if (ap(9) || ap(0)) { if (estado === 'menu') empezar(); else if (t - panelT > 1) seguir(); }
    antesPad[p.index] = p.buttons.map(b => b.pressed);
  }
}
let automatico = false;
function simular() {
  const gente = autos.slice(0, jug), punta = Math.max(...gente.map(a => a.avance));
  autos.forEach(a => {
    let c; if (a.k < jug && !a.fin && estado !== 'fin' && !automatico) { c = mandos(a.k); if (nivel === 0) M.ayudar(a, c, pista, ideal); } else { let n = a.nivel; if (a.k >= jug) n *= 1 - lim((a.avance - punta) / 900, -.05, .09); c = M.piloto(a, pista, ideal, a.fin ? .55 : n, autos); }
    if (estado === 'cuenta' || quieto()) { a.acel = a.k < jug ? c.gas : Math.sin(t * 5 + a.k * 2) > .5 ? .7 : 0; c = { giro: 0, gas: 0, freno: 1, mano: true }; a.vx = a.vz = 0; }
    a.rebufo = c.rebufo = a.vf > 25 && autos.some(b => b !== a && b.avance - a.avance > 4 && b.avance - a.avance < 30 && Math.abs(b.off - a.off) < 1.5); // pegado atrás de otro auto el aire frena menos
    if (!pista.cerrado && a.fin) c = { giro: c.giro, gas: 0, freno: a.vf > 1 ? .8 : 0, mano: false };
    M.paso(a, c, pista); a.vMax = Math.max(a.vMax, a.vf);
    if (a.k < jug && estado === 'corriendo' && !a.fin) while (a.traza.length / 2 <= Math.floor(a.avance / 15)) a.traza.push(Math.round(reloj * 100), Math.round(a.off * 10)); // cada 15 m: centésimas y decímetros al eje
    if (a.k >= jug && estado === 'corriendo') { a.quieto = a.vf < 1 ? (a.quieto || 0) + M.DT : 0; if (a.quieto > 3) volver(a); }
  });
  if (autos.length > 1) M.chocar(autos);
  const meta = pista.cerrado ? tramo.vueltas * pista.largo : (pista.n - 14) * 3;
  const cruzar = a => { a.cruce = reloj - Math.min(M.DT, (a.avance - meta) / Math.max(1, a.vf)); a.fin = cent(a.cruce); }; // el instante exacto, entre un paso y otro
  if (estado === 'corriendo') {
    reloj += M.DT;
    if (pista.cerrado) for (const a of gente) { const v = Math.floor(a.avance / pista.largo); if (v > a.parciales.length && v < tramo.vueltas) { a.parciales.push(reloj); decir(`Vuelta ${v} en ${fmt(reloj - (a.parciales[v - 2] || 0))}`, a.k); } }
    for (const a of autos) if (!a.fin && a.avance >= meta) { cruzar(a); if (a.k < jug && gente.some(b => !b.fin)) { limite = reloj + 45; decir(nombreDe(a.k) + ' ya llegó', 1 - a.k); } } // quien queda en carrera tiene 45 segundos
    const todos = gente.every(a => a.fin), vencido = limite && reloj > limite;
    if (!cierre && (todos || vencido)) cierre = reloj + (todos ? .9 : 0); if (cierre && reloj >= cierre) terminar();
  } else if (estado === 'fin') { reloj += M.DT; for (const a of autos) if (!a.fin && a.k >= jug && a.avance >= meta) cruzar(a); }
  orden = [...autos].sort((a, b) => (a.fin && b.fin ? a.cruce - b.cruce : a.fin ? -1 : b.fin ? 1 : b.avance - a.avance));
}
function vestir(dt) {
  autos.forEach((a, k) => {
    const m = modelos[k], D = a.d, c = Math.cos(D.th), s = Math.sin(D.th), h = (f, l) => pista.altura(D.x + c * f - s * l, D.z + s * f + c * l), pi = Math.atan((h(1.3, 0) - h(-1.3, 0)) / 2.6), ro = Math.atan((h(0, .8) - h(0, -.8)) / 1.6), q = 1 - Math.exp(-dt * 12);
    a.pi = a.pi === undefined ? pi : a.pi + ((a.enAire ? lim(a.vy * .03, -.2, .2) : pi) - a.pi) * q; a.ro = a.ro === undefined ? ro : a.ro + ((a.enAire ? a.ro : ro) - a.ro) * q;
    m.grupo.position.set(D.x, D.y + .15, D.z); m.grupo.rotation.set(0, -D.th, 0); m.grupo.rotateZ(a.pi); m.grupo.rotateX(a.ro);
    a.cab += ((a.gas - a.freno * 1.5) * .022 * (Math.abs(a.vf) > 1 ? 1 : .3) - a.cab) * q * .6; a.rol += (lim(a.r * a.vf * .0062, -.085, .085) - a.rol) * q * .7;
    const vib = a.enAire ? 0 : (a.tierra ? .014 : .004) * Math.min(1, Math.abs(a.vf) / 20); if (a.volaba && !a.enAire) a.susV = -Math.min(1.1, a.golpe * .22); a.volaba = a.enAire; a.susV = (a.susV || 0) - ((a.sus || 0) * 230 + (a.susV || 0) * 15) * dt; a.sus = (a.sus || 0) + a.susV * dt;
    m.caja.rotation.set(a.rol, 0, a.cab); m.caja.position.y = Math.sin(t * 47 + k) * vib + (a.enAire ? .05 : lim(a.sus, -.1, .05));
    a.vr = (a.vr || 0) - a.vf * dt / .33; m.ruedas.forEach((r, i) => { r.eje.rotation.y = i < 2 ? -a.giro * .45 : 0; r.rueda.rotation.z = a.vr; r.eje.position.y = .33 + (a.enAire ? -.08 : Math.sin(t * 39 + i * 2) * vib); });
    if (!quieto()) marcar(a); const on = Math.abs(a.vf) > 5 && !a.enAire; if (on && (estado !== 'menu') && Math.random() < dt * (a.tierra ? 20 + Math.abs(a.vf) * .9 : a.patina > .5 ? 30 : 0)) soplar(a, a.tierra ? (Math.abs(a.off) > pista.hw + .3 && pista.cerrado ? cP : cT) : cH);
    if (a.golpe > 1.5) { if (k < jug) vistas[k].temblor = Math.min(1, a.golpe / 9); for (let j = 0; j < 4; j++) soplar(a, a.tierra ? cT : cH); } a.golpe = 0;
  });
}
// La mejor marca corre al lado: su posición sale de la traza guardada, sin choques
function vestirFantasma() {
  const m = modelos[4], f = fantasma, yo = autos[0]; m.grupo.visible = false; if (!f || autos.length > 1 || estado !== 'corriendo') return;
  const cs = (reloj - M.DT + resto) * 100; let q = 0; while (q * 2 + 2 < f.length && f[q * 2 + 2] <= cs) q++; if (cs < f[0] || q * 2 + 2 >= f.length) return;
  const u = (cs - f[q * 2]) / Math.max(1, f[q * 2 + 2] - f[q * 2]), s = (q + u) * 5, i = pista.en(Math.floor(s)), p = pista.eje[i], tg = pista.tan[i], off = (f[q * 2 + 1] + (f[q * 2 + 3] - f[q * 2 + 1]) * u) / 10, r = (s - Math.floor(s)) * 3;
  const x = p[0] + tg[0] * r - tg[1] * off, z = p[1] + tg[1] * r + tg[0] * off; if (Math.hypot(x - yo.x, z - yo.z) < 6) return;
  m.grupo.visible = true; m.grupo.position.set(x, pista.altura(x, z) + .15, z); m.grupo.rotation.set(0, -Math.atan2(tg[1], tg[0]), 0); for (const w of m.ruedas) w.rueda.rotation.z = -s * 3 / .33;
}
const contraMarca = a => { const f = fantasma, q = a.avance / 15, i = Math.floor(q); return !f || jug > 1 || q < 0 || i * 2 + 2 >= f.length ? null : reloj - (f[i * 2] + (f[i * 2 + 2] - f[i * 2]) * (q - i)) / 100; };
const calma = matchMedia('(prefers-reduced-motion: reduce)'), Y = new T.Vector3(0, 1, 0), ang = q => Math.atan2(Math.sin(q), Math.cos(q));
function camarita(dt, ya, j) {
  const V = vistas[j], { cam, camP, camM } = V, a = autos[estado === 'podio' ? ganador : j] || autos[0], D = a.d, asp = cam.aspect, ancha = asp > 2.4;
  if (quieto()) { const pod = estado === 'podio', w = pod ? .35 + Math.sin(t * .25) * .5 : t * .1 + 2.4, R = pod ? 9.5 : 7.4, x = D.x + Math.cos(D.th + w) * R, z = D.z + Math.sin(D.th + w) * R, ancho = innerWidth > 900; camP.set(x, Math.max(D.y + (pod ? 2.5 : 1.75), pista.altura(x, z) + .8), z); cam.position.copy(camP); cam.lookAt(D.x, D.y + 1, D.z); cam.fov = 50; if (ancho) cam.setViewOffset(innerWidth, innerHeight, -374, 0, innerWidth, innerHeight); else cam.clearViewOffset(); cam.updateProjectionMatrix(); return; }
  cam.clearViewOffset(); const v = Math.hypot(a.vx, a.vz), rum = v > 4 && a.vf > 0 ? Math.atan2(a.vz, a.vx) : a.th; const th = D.th + lim(ang(rum - a.th), -.7, .7) * .55, c = Math.cos(th), s = Math.sin(th);
  // la vista se adelanta hacia donde va el camino, se inclina apenas en la curva, y el auto se aleja al acelerar y se acerca al frenar
  const f = pista.tan[pista.en(a.i + 3 + Math.round(v * .3))], da = ang(Math.atan2(f[1], f[0]) - D.th), suave = (q, n, r) => V[q] += (n - V[q]) * (ya ? 1 : 1 - Math.exp(-dt * r)); suave('mira', a.vf > 4 && Math.abs(da) < 1.9 ? lim(da, -.7, .7) * .28 : 0, 3.2); suave('rolido', calma.matches ? 0 : lim(a.r * a.vf * .0017, -.022, .022), 5);
  suave('empuje', ya || a.enAire ? 0 : lim((a.vf - V.vf) / Math.max(dt, .001) * .06, -.6, .45), 3.5); V.vf = a.vf;
  const dist = (camara ? 8.6 : ancha ? 6.6 : 5.9) + V.empuje, alto = camara ? 3.5 : ancha ? 1.8 : 2.25, x = D.x - c * dist, z = D.z - s * dist, k = ya ? 1 : 1 - Math.exp(-dt * 9), y = Math.max(D.y + alto - a.pi * 3, pista.altura(x, z) + 1.1);
  if (ya) { camP.set(x, y, z); camM.set(D.x + c * 5, D.y + 1, D.z + s * 5); }
  camP.x += a.vx * dt * (ya ? 0 : 1); camP.z += a.vz * dt * (ya ? 0 : 1); camP.x += (x - camP.x) * k; camP.z += (z - camP.z) * k; camP.y += (y - camP.y) * k * .7;
  camM.set(D.x + c * 5, camM.y + (D.y + 1 - camM.y) * (ya ? 1 : k), D.z + s * 5);
  // desde el capó también se calcula la de atrás: si no, al volver con C llegaba volando desde la largada
  if (camara === 2) { const b = Math.cos(D.th), e = Math.sin(D.th); cam.position.set(D.x + b * .35, D.y + 1.62, D.z + e * .35); cam.lookAt(D.x + b * 12, D.y + 1.3 + Math.tan(a.pi) * 11, D.z + e * 12); }
  else { cam.position.copy(camP); cam.lookAt(camM); }
  cam.rotateOnWorldAxis(Y, -V.mira); cam.rotateZ(-V.rolido);
  if (a.tierra && !a.enAire && !calma.matches) { const q = (a.guadal ? .03 : .011) * Math.min(1, v / 22); cam.position.y += (Math.sin(t * 53) + Math.sin(t * 34 + 1) * .7) * q; } // la tierra se siente en la vista
  if (V.temblor > 0 && !calma.matches) { cam.position.x += (Math.random() - .5) * V.temblor * .3; cam.position.y += (Math.random() - .5) * V.temblor * .3; V.temblor -= dt * 2.5; }
  // en una vista muy apaisada se conserva el ángulo horizontal y se achica el vertical
  const base = asp < 1 ? 76 : asp > 1.78 ? Math.max(38, 2 * Math.atan(Math.tan(29 * Math.PI / 180) * 1.78 / asp) * 180 / Math.PI) : 58; cam.fov = base + Math.min(16, v * .3) * (ancha ? .55 : 1); cam.updateProjectionMatrix();
}

// Un rival pegado atrás taparía la pantalla: en esa vista queda solo su sombra y el tablero avisa quién viene y por qué lado
function despejar(j) {
  const V = vistas[j], c = V.cam.position; V.tapados = autos.filter(b => b.k !== j && !quieto() && Math.hypot(b.d.x - c.x, b.d.y + .8 - c.y, b.d.z - c.z) < (V.tapados.includes(b) ? 4.4 : 3.8));
  modelos.forEach((m, k) => m.grupo.traverse(o => o.layers.set(V.tapados.includes(autos[k]) ? 1 : 0)));
}

/* ---- tablero dibujado ---- */
const tab = $('#tablero'), g = tab.getContext('2d'); let W = 0, H = 0, E = 1, mapaChico = null, esfera = null;
const TINTA = '#20262F'; function decir(q, k) { for (const a of autos.slice(0, jug)) if (k === undefined || k === a.k) a.aviso = { q, t: 2.6 }; }
const temb = azarCon(12), raya = Array.from({ length: 41 }, (_, i) => [i / 40, (azarCon(5 + i)() - .5) * 4]);
function lineaMano(c, pts, gr, col, veces = 2, amp = 1) { c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; for (let v = 0; v < veces; v++) { c.lineWidth = gr * (v ? .6 : 1); c.beginPath(); pts.forEach((p, i) => { const x = p[0] + (temb() - .5) * amp, y = p[1] + (temb() - .5) * amp; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); } }
function rayar(c, x, y, w, h, col, paso = 5) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.strokeStyle = col; c.lineWidth = paso * .62; c.lineCap = 'round'; for (let i = -h; i < w; i += paso) { c.globalAlpha = .55 + temb() * .4; c.beginPath(); c.moveTo(x + i, y + h + 2); c.lineTo(x + i + h * .7 + temb() * 3, y - 2); c.stroke(); } c.restore(); }
function papel(w, h, f) { const c = lienzoNuevo(Math.ceil(w * E), Math.ceil(h * E)), k = c.getContext('2d'); k.scale(E, E); f(k, w, h); return c; }
function tarjeta(k, w, h) { k.fillStyle = '#fff'; k.fillRect(4, 4, w - 8, h - 8); const p = []; for (const [a, b, c, d] of [[4, 4, w - 4, 4], [w - 4, 4, w - 4, h - 4], [w - 4, h - 4, 4, h - 4], [4, h - 4, 4, 4]]) for (let i = 0; i < 8; i++) p.push([a + (c - a) * i / 8, b + (d - b) * i / 8]); p.push(p[0]); lineaMano(k, p, 1.8, TINTA, 2, 1.3); }
function dibujarMapa(k, w, h, m, grueso) { // norte arriba
  const e = pista.eje; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of e) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const s = Math.min((w - 2 * m) / (x1 - x0), (h - 2 * m) / (y1 - y0)), ox = w / 2 - (x0 + x1) / 2 * s, oy = h / 2 - (y0 + y1) / 2 * s, f = (x, y) => [x * s + ox, y * s + oy];
  k.save(); k.beginPath(); k.rect(7, 7, w - 14, h - 14); k.clip();
  for (const q of tramo.agua) { k.fillStyle = '#A9D8EE'; k.beginPath(); for (let i = 0; i < q.length; i += 2) k.lineTo(...f(q[i] * .1, q[i + 1] * .1)); k.fill(); }
  for (const q of tramo.parques) { k.fillStyle = '#CFE5A5'; k.beginPath(); for (let i = 0; i < q.length; i += 2) k.lineTo(...f(q[i] * .1, q[i + 1] * .1)); k.fill(); }
  k.strokeStyle = '#A3AFBB'; k.lineWidth = .8; for (const [, , q] of tramo.calles) { k.beginPath(); for (let i = 0; i < q.length; i += 2) k.lineTo(...f(q[i] * .1, q[i + 1] * .1)); k.stroke(); }
  const r = e.filter((_, i) => i % 5 === 0).map(p => f(...p)); if (pista.cerrado) r.push(r[0]); lineaMano(k, r, grueso, TINTA, 1, .5); lineaMano(k, r, grueso * .45, '#fff', 1, .3); k.restore(); return f;
}
function medir() {
  W = innerWidth; H = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2), dos = nv() === 2, apilar = W >= H; // de a dos: una vista arriba y otra abajo, o lado a lado con la pantalla parada
  const vw = dos && !apilar ? Math.ceil(W / 2) : W, vh = dos && apilar ? Math.ceil(H / 2) : H;
  vistas.forEach((V, j) => { V.rect = [j && dos && !apilar ? W - vw : 0, j && dos && apilar ? H - vh : 0, vw, vh]; V.cam.aspect = vw / vh; V.cam.updateProjectionMatrix(); });
  tab.width = W * dpr; tab.height = H * dpr; E = dpr * lim(Math.min(vh / 800, vw / 900), .62, 1.5);
  $('#arriba').style.top = Math.round((yCartel(0) + 42) * E / dpr) + 'px';
  lapiz.medir(W, H, Math.min(devicePixelRatio || 1, 1.5) * calidad, vw, vh); mapaChico = esfera = null; paginaPlanilla = null; for (const q of pista.notas) q.hoja = null;
}
let calidad = 1, paginaPlanilla = null;
const RD = 88, AI = Math.PI * .78, AF = Math.PI * 2.22, VM = 200;
function armarEsfera() {
  esfera = papel(200, 200, k => {
    k.translate(100, 100); const cir = (r, a = 0, b = Math.PI * 2, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const q = a + (b - a) * i / n; return [Math.cos(q) * r, Math.sin(q) * r]; });
    k.fillStyle = '#fff'; k.beginPath(); k.arc(0, 0, RD, 0, 7); k.fill(); lineaMano(k, cir(RD), 2.4, TINTA, 2, 1.6);
    for (const [a, b, c] of [[0, .62, '#4FA36B'], [.62, .83, '#F2C21B'], [.83, 1, '#D0202A']]) for (let q = a; q < b; q += .006) { const an = AI + (AF - AI) * q; lineaMano(k, [[Math.cos(an) * 66, Math.sin(an) * 66], [Math.cos(an + .035) * 78, Math.sin(an + .035) * 78]], 1.8, c, 1, 1.2); }
    lineaMano(k, cir(65, AI, AF), 1.2, TINTA, 1, .8); lineaMano(k, cir(79, AI, AF), 1.2, TINTA, 1, .8);
    k.fillStyle = TINTA; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = '700 11.5px Overpass'; for (let v = 0; v <= VM; v += 40) { const an = AI + (AF - AI) * v / VM; lineaMano(k, [[Math.cos(an) * 62, Math.sin(an) * 62], [Math.cos(an) * 79, Math.sin(an) * 79]], 1.8, TINTA, 1, .4); k.fillText(v, Math.cos(an) * 51, Math.sin(an) * 51 + 1); }
  });
}
function tableroDibujar(dt) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, tab.width, tab.height); if (quieto() || estado === 'fin' || estado === 'pausa') return;
  const d = tab.width / W;
  for (let j = 0; j < jug; j++) { const R = vistas[j].rect; g.save(); g.setTransform(E, 0, 0, E, R[0] * d, R[1] * d); g.beginPath(); g.rect(0, 0, R[2] * d / E, R[3] * d / E); g.clip(); tableroDe(autos[j], R[2] * d / E, R[3] * d / E, dt); g.restore(); }
  if (jug === 2) { const R = vistas[1].rect; g.setTransform(d, 0, 0, d, 0, 0); g.lineCap = g.lineJoin = 'round'; for (const [gr, col] of [[8, '#fff'], [2.8, TINTA]]) { g.strokeStyle = col; g.lineWidth = gr; g.beginPath(); raya.forEach(([u, v], i) => { const x = R[0] ? R[0] + v : u * W, y = R[0] ? u * H : R[1] + v; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); } }
}
// cartel de la calle: abajo a la izquierda, o debajo del velocímetro si los dedos o el ancho no dejan lugar
const yCartel = h => innerWidth < 700 || dedo.matches ? 214 + (turnos ? 30 : 0) : h - 50;
function tableroDe(a, w, h, dt) {
  g.textBaseline = 'alphabetic';
  if (!esfera) armarEsfera(); const pon = (c, x, y) => g.drawImage(c, x, y, c.width / E, c.height / E);
  pon(esfera, 14, 12); g.save(); g.translate(114, 112); const v = Math.abs(a.vf) * 3.6, an = AI + (AF - AI) * Math.min(1.02, v / VM); g.strokeStyle = '#D0202A'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(an) * 34, Math.sin(an) * 34); g.lineTo(Math.cos(an) * 74, Math.sin(an) * 74); g.stroke();
  g.fillStyle = TINTA; g.textAlign = 'center'; g.font = '900 40px Overpass'; g.fillText(Math.round(v), 0, 14); g.font = '700 13px Overpass'; g.fillText('km/h', 0, 30); g.font = '900 21px Overpass'; g.fillText(a.motor.g, 0, 62); g.font = '700 11px Overpass'; g.fillText('marcha', 0, 74); if (a.rebufo) { g.font = '900 13px Overpass'; g.fillText('Rebufo', 0, -21); } g.restore();
  if (jug === 2 || turnos) { const q = `${nombreDe(a.k)}, auto ${RIVALES[a.k].n}`; g.font = '900 19px Overpass'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#fff'; g.strokeText(q, 114, 233); g.fillStyle = TINTA; g.fillText(q, 114, 233); }
  // planilla
  if (!paginaPlanilla) paginaPlanilla = papel(236, 116, tarjeta); const px = w - 250; pon(paginaPlanilla, px, 12); g.fillStyle = TINTA; const fila = (q, r, y, gr = 17) => { g.font = '700 14px Overpass'; g.textAlign = 'left'; g.fillText(q, px + 18, y, 122); g.font = `900 ${gr}px Overpass`; g.textAlign = 'right'; g.fillText(r, px + 218, y); };
  fila('Tiempo', fmt(a.fin || reloj), 45, 25);
  const faltan = `${Math.max(0, ((pista.n - 14) * 3 - a.avance) / 1000).toFixed(1).replace('.', ',')} km`, puesto = `${orden.indexOf(a) + 1} de ${autos.length}`;
  const filas = [], dm = contraMarca(a), marca = guardado[clave(tramo.id)]; if (autos.length > 1 || jug === 2) filas.push(['Puesto', autos.length > 1 ? puesto : '1 de 1']);
  filas.push(pista.cerrado ? ['Vuelta', `${lim(Math.floor(a.avance / pista.largo) + 1, 1, tramo.vueltas)} de ${tramo.vueltas}`] : ['Faltan', faltan]);
  if (filas.length < 2) filas.push(dm !== null ? [turnos ? 'Contra ' + comp.mejor.n : 'Contra la marca', (dm >= 0 ? '+' : '−') + Math.abs(dm).toFixed(2).replace('.', ',') + ' s'] : turnos ? ['Mejor tiempo', comp.mejor ? fmt(comp.mejor.t) : 'Sin correr'] : ['La marca', marca ? fmt(marca) : 'Sin marca']);
  filas.forEach(([q, r], i) => fila(q, r, 74 + i * 27));
  // mapa: quien mira es el triángulo, el resto va con número
  if (!mapaChico) { let f; const c = papel(236, 190, (k, A, B) => { tarjeta(k, A, B); f = dibujarMapa(k, A, B, 22, 6); k.fillStyle = TINTA; k.font = '900 13px Overpass'; k.textAlign = 'center'; k.fillText('N', A - 20, 32); k.beginPath(); k.moveTo(A - 20, 11); k.lineTo(A - 16, 19); k.lineTo(A - 24, 19); k.fill(); }); mapaChico = { c, f }; }
  const my = 132; pon(mapaChico.c, px, my); for (const b of [...autos].sort((x, y) => (x === a) - (y === a) || y.k - x.k)) { const [x, y] = mapaChico.f(b.x, b.z); g.save(); g.translate(px + x, my + y); g.lineWidth = 1.6; g.strokeStyle = TINTA; g.fillStyle = RIVALES[b.k].color; g.beginPath(); if (b !== a) g.arc(0, 0, 8, 0, 7); else { g.rotate(b.th); g.moveTo(11, 0); g.lineTo(-7, 7.5); g.lineTo(-3.5, 0); g.lineTo(-7, -7.5); g.closePath(); } g.fill(); g.stroke(); if (b !== a) { g.fillStyle = b.k === 2 || b.k === 0 ? '#fff' : TINTA; g.font = '900 9.5px Overpass'; g.textAlign = 'center'; g.fillText(RIVALES[b.k].n, 0, 3.8); } g.restore(); }
  for (const b of vistas[a.k].tapados) { // quién viene pegado
    const x = w / 2 + lim((-(b.d.x - a.d.x) * Math.sin(a.d.th) + (b.d.z - a.d.z) * Math.cos(a.d.th)) * .08, -.16, .16) * w, y = h - (dedo.matches && w < h ? 200 : 34); g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = TINTA; g.fillStyle = RIVALES[b.k].color;
    g.beginPath(); g.moveTo(x - 9, y - 16); g.lineTo(x, y - 30); g.lineTo(x + 9, y - 16); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.stroke(); g.fillStyle = b.k === 2 || b.k === 0 ? '#fff' : TINTA; g.font = '900 18px Overpass'; g.textAlign = 'center'; g.fillText(RIVALES[b.k].n, x, y + 7);
  }
  // copiloto
  const nota = pista.notas.find(q => { let d = q.i - a.i; if (pista.cerrado && d < -pista.n / 2) d += pista.n; q.d = d * 3 - (a.s - a.i * 3); return q.fin + (q.fin < a.i && pista.cerrado && d > 0 ? pista.n : 0) >= a.i && q.d < 60 + Math.max(0, a.vf) * 3.2 && q.d > -80; });
  const cx = w / 2;
  if (nota && estado === 'corriendo') {
    const an2 = 330, x = cx - an2 / 2, y = w < 860 ? 342 : 14; if (!nota.hoja) nota.hoja = papel(an2, 92, tarjeta); pon(nota.hoja, x, y);
    g.save(); g.translate(x + 50, y + 47); g.strokeStyle = TINTA; g.fillStyle = TINTA; g.lineWidth = 9; g.lineCap = 'butt'; g.lineJoin = 'round';
    if (nota.aviso) { g.beginPath(); if (nota.aviso === 'Guadal' || nota.mancha) { for (let i = -24; i <= 20; i += 11) for (let j = -12; j <= 14; j += 12) { g.moveTo(i + 4 + j / 3, j); g.arc(i + j / 3, j, 3.4, 0, 7); } g.fill(); } else { const s = nota.aviso === 'Loma' ? -1 : 1; g.moveTo(-32, 12 * -s); g.quadraticCurveTo(-14, 12 * -s, 0, 14 * s); g.quadraticCurveTo(14, 12 * -s, 32, 12 * -s); g.stroke(); } }
    else { const q = Math.min(2.4, nota.ang), s = nota.lado; g.beginPath(); g.moveTo(-s * 9, 32); g.lineTo(-s * 9, 6); const ex = -s * 9 + s * Math.sin(q) * 27, ey = 6 - 6 - Math.cos(q) * 20; g.quadraticCurveTo(-s * 9, -8, ex, ey); g.stroke(); g.translate(ex, ey); g.rotate(s * q); g.beginPath(); g.moveTo(-13, 2); g.lineTo(13, 2); g.lineTo(0, -17); g.fill(); }
    g.restore(); g.fillStyle = TINTA; g.textAlign = 'left'; g.font = '900 25px Overpass'; g.fillText(nota.aviso ? nota.aviso + (nota.lado ? (nota.lado > 0 ? ' a la derecha' : ' a la izquierda') : '') : `${nota.lado > 0 ? 'Derecha' : 'Izquierda'} ${nota.cat}`, x + 100, y + 43, an2 - 116);
    g.font = '400 16px Overpass'; g.fillText(`${nota.d > 6 ? 'En ' + Math.round(nota.d / 10) * 10 + ' m' : 'Ahora'}${nota.calle ? ', por ' + nota.calle : ''}`, x + 100, y + 68, an2 - 116);
  }
  // cartel de la calle por la que vas
  const calle = pista.nombreEn(a.i); if (calle) { g.font = '700 17px Overpass'; const l = g.measureText(calle).width + 28, y = yCartel(h) - (jug === 2 && a.k === 0 && vistas[1].rect[1] ? 6 : 0); g.fillStyle = '#1E5FA8'; g.beginPath(); g.roundRect(18, y, l, 34, 4); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(21, y + 3, l - 6, 28, 2.5); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(calle, 32, y + 23.5); }
  const grande = (q, tam, y) => { g.textAlign = 'center'; g.font = `900 ${tam}px Overpass`; g.lineJoin = 'round'; g.lineWidth = tam * .16; g.strokeStyle = '#fff'; g.strokeText(q, cx, y, w - 40); g.fillStyle = TINTA; g.fillText(q, cx, y, w - 40); };
  if (estado === 'cuenta') { grande(cuenta > 3 ? tramo.loc : Math.ceil(cuenta), cuenta > 3 ? 84 : 170, h * .5); if (cuenta > 3) grande(tramo.nombre + (fiesta ? ', en ' + pista.fiesta.nombre : ''), 34, h * .5 + 48); if (jug === 2) grande(a.k ? 'Equipo 2: flechas y Enter' : 'Equipo 1: W A S D y espacio', 30, h * .88); else if (fantasma && autos.length === 1) grande(turnos ? `El auto gris con la M repite el mejor tiempo, de ${comp.mejor.n}` : 'El auto gris con la M es la mejor marca', 26, h * .88); }
  else if (reloj < .9) grande('Dale', 130, h * .5);
  const c = pista.tan[a.i], contra = a.vx * c[0] + a.vz * c[1] < -4;
  if (a.fin && estado === 'corriendo') grande('Llegaste en ' + fmt(a.fin), 46, h * .36);
  else if (contra) grande('Vas al revés', 54, h * .42); else if (a.quietoYo > 2.5) grande(dedo.matches ? 'Tocá Volver para seguir por el camino' : `Apretá ${jug === 2 && a.k ? 'Retroceso' : 'R'} para volver al camino`, 34, h * .42);
  else if (a.aviso) { grande(a.aviso.q, 38, h * .3); if ((a.aviso.t -= dt) < 0) a.aviso = null; }
  if (limite && !a.fin) grande(`Te quedan ${Math.max(0, Math.ceil(limite - reloj))} segundos`, 30, h * .2);
}

/* ---- menú ---- */
const TIPOS = ['calles', 'travesia', 'circuito'], ROTULO = { calles: 'Calles', travesia: 'Tierra', circuito: 'Circuito' };
function listar() {
  $('#locs').innerHTML = [...new Set(TRAMOS.map(q => q.loc))].map(l => `<button data-loc="${l}" aria-pressed="${l === tramo.loc}">${l}</button>`).join('');
  $('#lista').innerHTML = TRAMOS.filter(q => q.loc === tramo.loc).sort((a, b) => TIPOS.indexOf(a.tipo) - TIPOS.indexOf(b.tipo)).map(q => { const m = guardado[clave(q.id)], md = guardado._med?.[clave(q.id)]; return `<button data-id="${q.id}" aria-pressed="${q === tramo}"><small>${ROTULO[q.tipo]}</small><b>${q.nombre}</b>${m ? 'Marca: ' + fmt(m) + (md ? ', medalla de ' + md : '') : 'Sin correr'}</button>`; }).join('');
  $('#fiesta').value = fiesta; $('#nivel').value = nivel; $('#serie').value = serie; $('#auto').value = autoTipo[0]; $('#auto2').value = autoTipo[1]; $('#l-auto2').hidden = modo !== 'dos';
  document.querySelectorAll('#modo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === modo));
  $('#l-nombres').firstChild.textContent = modo === 'turnos' ? 'Quiénes corren, con coma entre nombres ' : modo === 'dos' ? 'Nombres, con coma (opcional) ' : 'Tu nombre para la tabla (opcional) ';
  $('#f-nombre').textContent = `${tramo.loc}. ${tramo.nombre}`; const giros = pista.notas.filter(q => !q.aviso).length, km = (pista.largo / 1000).toFixed(1).replace('.', ','), solo = modo === 'turnos';
  let d = pista.cerrado ? `${km} km por vuelta, ${tramo.vueltas === 1 ? 'una vuelta' : tramo.vueltas + ' vueltas'}, ${giros} curvas, asfalto${solo ? '' : ` y ${jug === 2 ? 'dos' : 'tres'} rivales`}.` : `${km} km de tierra, ${giros} curvas, ${pista.lomas.length} lomas y badenes, ${pista.guadales.filter(q => !q.mu).length} guadales.`;
  if (fiesta) d += ' Por ' + pista.fiesta.nombre + ' hay ' + pista.guadales.filter(q => q.mu).length + ' lugares resbalosos: ' + pista.fiesta.cosas.map(c => c.nombre.toLowerCase()).join(' y ') + '.';
  d += ` Medallas: oro en ${fmt(ref * 1.03)}, plata en ${fmt(ref * 1.13)} y bronce en ${fmt(ref * 1.27)}.`;
  const T = guardado._tabla?.[clave(tramo.id)]; if (T?.length) d += ' Mejores tiempos acá: ' + T.map((x, i) => `${i + 1}.º ${x.n} ${fmt(x.t)}`).join(', ') + '.';
  const n = etapasDe().length; if (modo === 'turnos') d += ` Torneo por turnos: ${n > 1 ? n + ' tramos' : 'este tramo'}, gana la menor suma de tiempos.`; else if (serie) d += ` Copa de ${n} tramos, con 10, 7, 5 y 3 puntos por tramo.`;
  $('#f-datos').textContent = d; const c0 = guardado._comp, sirve = c0?.etapas.every(q => TRAMOS.some(z => z.id === q)) && !(c0.modo === 'dos' && dedo.matches); $('#retomar').hidden = !sirve; if (sirve) $('#retomar').textContent = `Seguir ${c0.turnos ? 'el torneo' : 'la copa'}: tramo ${c0.n + 1} de ${c0.etapas.length}`;
  $('#teclas').textContent = (jug === 2 ? 'Equipo 1, con el auto 7: W A S D, espacio para el freno de mano y R para volver al camino. Equipo 2, con el auto 14: flechas, Enter para el freno de mano y Retroceso para volver al camino.' : 'Flechas o WASD para manejar, espacio para el freno de mano y R para volver al camino.') + ' C cambia la cámara, M el sonido, F la pantalla completa y Esc pausa. Con mando: palanca, gatillos para acelerar y frenar, X freno de mano, Y volver al camino y Start pausa.';
  const c = $('#mapa'), b = c.getBoundingClientRect(), e = Math.min(devicePixelRatio || 1, 2); c.width = b.width * e; c.height = b.height * e; const k = c.getContext('2d'); k.scale(e, e); const f = dibujarMapa(k, b.width, b.height, 12, 5), p = f(...pista.eje[0]); k.fillStyle = '#D0202A'; k.strokeStyle = TINTA; k.lineWidth = 1.4; k.fillRect(p[0] - 5, p[1] - 5, 10, 10); k.strokeRect(p[0] - 5, p[1] - 5, 10, 10); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Mapa del tramo; el cuadrado marca la largada');
}
function elegir(id) { if (tramo?.id !== id) cargar(id); listar(); }
function ponerModo(m) { modo = m; jug = m === 'dos' ? 2 : 1; marcador = [0, 0]; calidad = 1; fijo = false; previa = lentos = 0; soltar(); formar(); listar(); recordar(); } // dos vistas cuestan el doble: la resolución se vuelve a medir
const recordar = () => { guardado._cfg = { modo, nivel, serie, auto: autoTipo, nombres: $('#nombres').value }; guardar(); };
$('#lista').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.id === tramo.id) return; elegir(b.dataset.id); $(`#lista [data-id=${b.dataset.id}]`).focus(); });
$('#locs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.loc === tramo.loc) return; elegir(TRAMOS.find(q => q.loc === b.dataset.loc).id); $(`#locs [aria-pressed=true]`).focus(); });
const opciones = (q, l) => $(q).innerHTML = l.map((x, i) => `<option value="${x.id ?? i}">${x.nombre}</option>`).join('');
opciones('#fiesta', FIESTAS); opciones('#nivel', NIVELES); for (const q of ['#auto', '#auto2']) opciones(q, M.AUTOS.map(x => ({ nombre: `${x.nombre}: ${x.nota.toLowerCase()}` })));
opciones('#serie', [{ id: '', nombre: 'Solo este tramo' }, { id: 'loc', nombre: 'Los tramos de la localidad' }, { id: 'calles', nombre: 'Calles de todas las localidades' }, { id: 'travesia', nombre: 'Tierra de todas las localidades' }, { id: 'circuito', nombre: 'Todos los circuitos' }, { id: 'todo', nombre: `Vuelta a La Pampa: ${TRAMOS.length} tramos` }]);
$('#fiesta').addEventListener('change', e => { fiesta = e.target.value; cargar(tramo.id); listar(); });
$('#nivel').addEventListener('change', e => { nivel = +e.target.value; formar(); listar(); recordar(); }); $('#serie').addEventListener('change', e => { serie = e.target.value; listar(); recordar(); });
for (const [q, k] of [['#auto', 0], ['#auto2', 1]]) $(q).addEventListener('change', e => { autoTipo[k] = +e.target.value; formar(); listar(); recordar(); });
const leerNombres = () => { nombres = $('#nombres').value.split(/[,;]/).map(q => q.trim().slice(0, 14)).filter(Boolean).slice(0, 8); };
$('#nombres').addEventListener('change', () => { leerNombres(); listar(); recordar(); });
$('#modo').addEventListener('click', e => { const b = e.target.closest('button'); if (b) ponerModo(b.dataset.m); });
{ const c = guardado._cfg; if (c) { nivel = c.nivel in NIVELES ? c.nivel : 1; serie = c.serie || ''; autoTipo = [0, 1].map(k => c.auto?.[k] in M.AUTOS ? c.auto[k] : 0); $('#nombres').value = c.nombres || ''; leerNombres(); modo = ['uno', 'dos', 'turnos'].includes(c.modo) && !dedo.matches ? c.modo : 'uno'; jug = modo === 'dos' ? 2 : 1; } }

/* ---- bucle ---- */
let antes = 0, resto = 0, lentos = 0, media = .016, previa = 0, fijo = false;
function cuadro(dt) {
  t += dt;
  botonesPad();
  if (estado !== 'pausa') {
    if (estado === 'cuenta' && (cuenta -= dt) <= 0) estado = 'corriendo';
    if (estado !== 'menu') { resto += dt; while (resto >= M.DT) { for (const a of autos) for (const q in a.p) a.p[q] = a[q]; simular(); resto -= M.DT; } posar(resto / M.DT); }
    for (const a of autos.slice(0, jug)) a.quietoYo = estado === 'corriendo' && !a.fin && Math.abs(a.vf) < 1.2 && reloj > 4 ? (a.quietoYo || 0) + dt : 0;
    vestir(dt); vestirFantasma(); if (estado === 'podio' && Math.random() < dt * 9) globo(); moverPolvo(dt); for (const r of mundo.ruedas) r.rotation.x += dt * 1.6; for (let j = 0; j < nv(); j++) camarita(dt, false, j);
  }
  const anda = estado === 'corriendo' || estado === 'cuenta', lejos = quieto() ? 0 : 45;
  for (const a of autos) marcha(a, estado === 'pausa' ? 0 : dt); sonido.mover(anda);
  for (let j = 0; j < nv(); j++) {
    const V = vistas[j], a = autos[j], D = a.d; V.vel += (lim(Math.abs(a.vf) / 48, 0, 1) - V.vel) * Math.min(1, dt * 4);
    mundo.recortar(V.cam.position);
    despejar(j); lapiz.dibujar(escena, V.cam, v3.set(D.x + Math.cos(D.th) * lejos, D.y, D.z + Math.sin(D.th) * lejos), t, estado === 'corriendo' ? V.vel : 0, V.rect);
  }
  tableroDibujar(dt);
}
function bucle(ms) {
  requestAnimationFrame(bucle); const real = (ms - antes) / 1000; antes = ms; const dt = Math.min(.05, Math.max(0, real)); cuadro(dt);
  if (estado !== 'corriendo' || real > .3 || fijo) return;
  media += (real - media) * .06; lentos = lentos * .98 + (real > .024 ? .02 : 0);
  if (lentos > .7) { // no llega a 40 cuadros: baja la resolución, y la repone si bajarla no sirvió
    if (previa && media > previa * .92) { calidad /= .82; fijo = true; } else if (calidad > .55) { previa = media; calidad *= .82; } else fijo = true;
    lentos = 0; medir();
  }
}
cargar(TRAMOS[0].id); medir(); addEventListener('resize', () => { medir(); if (estado === 'menu') listar(); }); $('#menu').hidden = false; listar(); requestAnimationFrame(bucle);
window.Travesias = { cuadro, largar, empezar, seguir, elegir, alMenu, jugadores: n => ponerModo(n === 2 ? 'dos' : 'uno'), modo: ponerModo, opcion(q, v) { $(q).value = v; $(q).dispatchEvent(new Event('change')); }, festejar(f) { fiesta = f; cargar(tramo.id); listar(); }, tec, info: () => ({ comp, turnos, quien, ref, fantasma, estado, reloj, cuenta, calidad, autos, pista, orden, jug, marcador, limite, vistas, dib: lapiz.renderer.info }), auto(v) { automatico = v; }, camara(v) { camara = v; } };
})();
