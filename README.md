# Travesías La Pampa

Juego de carreras en 3D dibujado a lápiz de color, sobre calles, caminos de tierra y circuitos reales de Santa Rosa, General Pico, Toay y General Acha.

Se juega en el navegador. No necesita instalación ni conexión: alcanza con abrir `index.html`.

## Tramos

Cada localidad tiene tres: un recorrido por las calles con rivales, una travesía de tierra contra reloj y el circuito de la localidad con rivales. Los circuitos son los que figuran en OpenStreetMap, entre ellos el Autódromo Provincia de La Pampa, en Toay.

## Teclas

Una persona: flechas o W A S D para manejar, espacio para el freno de mano y R para volver al camino.

Dos personas en el mismo teclado, con la pantalla partida:

| | Manejar | Freno de mano | Volver al camino |
|---|---|---|---|
| Jugador 1 | W A S D | Espacio | R |
| Jugador 2 | Flechas | Enter | Retroceso |

C cambia la cámara, M apaga el sonido y Esc pausa. En teléfono aparecen botones en pantalla para una persona.

## Datos

Calles, caminos y circuitos: colaboradores de OpenStreetMap, licencia ODbL. Relieve: Terrain Tiles. Las casas sin plano en el mapa, las tribunas, los boxes y los carteles están inventados. Las travesías usan caminos vecinales y no copian un recorrido oficial de rally.

`datos/armar_tramos.py` baja los datos y genera `tramos.js`. `node datos/probar_tramos.js` corre todos los tramos con el piloto automático.

Usa three.js (licencia MIT) y la tipografía Overpass (licencia OFL); las dos van dentro de `lib/`.
