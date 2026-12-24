// Corre todos los tramos con la física real y falla si alguno no se puede terminar. Uso: node datos/probar_tramos.js
const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '..');
globalThis.window = globalThis;
for (const f of ['lib/three.js', 'lapiz.js', 'mundo.js', 'manejo.js', 'tramos.js']) (0, eval)(fs.readFileSync(path.join(raiz, f), 'utf8'));
const { trazarPista } = window.Mundo, M = window.Manejo, assert = require('assert');
// argumento opcional: id de la festividad
for (const t of window.TRAMOS) {
  const p = trazarPista(t, process.argv[2] || ''), ideal = M.lineaIdeal(p), a = M.nuevoAuto(p, p.cerrado ? 0 : 4, 0), meta = p.cerrado ? p.largo : (p.n - 14) * 3;
  let s = 0, golpes = 0, fuera = 0, vmax = 0, aire = 0, quieto = 0;
  while (s < 600 && (a.avance || 0) < meta) {
    for (let k = 0; k < 2; k++) M.paso(a, M.piloto(a, p, ideal, 1), p);
    s += 2 * M.DT; if (a.golpe > 2) golpes++; a.golpe = 0; if (Math.abs(a.off) > p.hw) fuera++; vmax = Math.max(vmax, a.vf); if (a.enAire) aire++; if (a.vf < 1 && s > 3) quieto++;
  }
  console.log(t.id.padEnd(12), `${s.toFixed(1)} s`, `media ${(meta / s * 3.6).toFixed(0)} km/h`, `máx ${(vmax * 3.6).toFixed(0)}`, `golpes ${golpes}`, `fuera ${(fuera / 60).toFixed(1)} s`, `aire ${(aire / 60).toFixed(1)} s`, `notas ${p.notas.length}`, `radio ${Math.min(...Array.from(p.k, k => 1 / Math.max(1e-6, Math.abs(k)))).toFixed(1)}`);
  assert(a.avance >= meta, `${t.id}: no llega, quedó en ${Math.round(a.avance)} m`); assert(quieto < 60, `${t.id}: se queda trabado`); assert(Number.isFinite(a.x + a.y + a.z));
  // el norte va hacia -Z y una curva a la derecha en el mapa tiene que serlo en el juego
  const c = p.notas.find(q => !q.aviso && q.ang > .8 && q.ang < 2.5); if (c) { const A = p.tan[p.en(c.i - 3)], B = p.tan[p.en(c.fin + 3)]; assert.strictEqual(Math.sign(A[0] * B[1] - A[1] * B[0]), c.lado); }
}
