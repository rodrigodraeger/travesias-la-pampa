// La dirección con teclas llega al tope en 0,12 s, vuelve al centro en la mitad y nunca se pasa. Uso: node datos/probar_direccion.js
const fs = require('fs'), path = require('path'), assert = require('assert');
globalThis.window = globalThis;
(0, eval)(fs.readFileSync(path.join(__dirname, '..', 'manejo.js'), 'utf8'));
const { volante, tope, DT } = window.Manejo;
const demora = (g, tecla, v, llega) => { let s = 0; while (!llega(g)) { g = volante(g, tecla, v, DT); s += DT; assert(Math.abs(g) <= tope(v) + 1e-9, `se pasa del tope a ${v} m/s`); assert(s < 1, `no llega a ${v} m/s`); } return s; };
for (const v of [0, 5, 15, 30, 55]) for (const lado of [1, -1]) {
  const m = tope(v), cerca = (s, q) => assert(Math.abs(s - q) < 2 * DT, `${s.toFixed(3)} s en vez de ${q} a ${v} m/s`);
  cerca(demora(0, lado, v, g => g * lado > m - 1e-6), .12); cerca(demora(m * lado, 0, v, g => Math.abs(g) < 1e-6), .06);
}
assert(tope(50) < tope(20) && tope(20) < tope(10), 'a más velocidad tiene que girar menos');
console.log('La dirección con teclas responde bien');
