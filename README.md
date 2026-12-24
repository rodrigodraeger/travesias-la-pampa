# Travesías La Pampa

Juego de carreras en 3D dibujado a lápiz de color, sobre calles, caminos de tierra y circuitos reales de diez localidades: Santa Rosa, General Pico, Toay, General Acha, Realicó, Victorica, Intendente Alvear, Eduardo Castex, 25 de Mayo y Macachín.

Se juega en el navegador. No necesita instalación ni conexión: alcanza con abrir `index.html`.

## Tramos

Son 28. Cada localidad tiene un recorrido por las calles con rivales y una travesía de tierra contra reloj; ocho tienen además su circuito, con rivales. Realicó y Victorica no tienen circuito en el mapa. Los circuitos son los que figuran en OpenStreetMap, entre ellos el Autódromo Provincia de La Pampa, en Toay.

Los recorridos por las calles son de una vuelta larga. El de Santa Rosa sale del centro por la avenida San Martín Oeste, cruza la Circunvalación, rodea la laguna Don Tomás por la costanera y vuelve por la avenida Uruguay entre los edificios.

## Modos

Una persona corre contra tres rivales (El Ñandú, El Puma y La Liebre) o, en la tierra, contra el reloj. Cada tramo tiene tiempos de medalla de oro, plata y bronce, guarda la mejor marca y la muestra en carrera como un auto gris con una M.

Dos personas corren a la vez con la pantalla partida. El torneo por turnos admite hasta ocho nombres: cada cual corre el mismo tramo y gana la menor suma de tiempos.

Se puede correr un tramo suelto, la copa de una localidad, la copa de un tipo de tramo o todos los tramos seguidos. En las copas con rivales se suman 10, 7, 5 y 3 puntos por carrera.

Hay tres autos (cupé, compacto y camioneta) y tres dificultades. En Tranqui el auto frena solo antes de las curvas.

## Festividades

En el menú se elige Navidad, Feria de artesanos, Día de las colectividades o Carnaval. Cada una cuelga lo suyo sobre la calle y deja cosas tiradas que hacen resbalar: sidra, papel de regalo, cuentas de collar, viruta, aceite, arroz, espuma o agua. Ocupan media calzada, el copiloto las avisa y cada festividad guarda su propia marca.

## Teclas

Una persona: flechas o W A S D para manejar, espacio para el freno de mano y R para volver al camino.

Dos personas en el mismo teclado, con la pantalla partida:

| | Manejar | Freno de mano | Volver al camino |
|---|---|---|---|
| Jugador 1 | W A S D | Espacio | R |
| Jugador 2 | Flechas | Enter | Retroceso |

C cambia la cámara, M apaga el sonido, F pone la pantalla completa y Esc pausa.

Con mando: palanca para doblar, gatillos para acelerar y frenar, X freno de mano, Y volver al camino y Start pausa. Con dos mandos, uno por persona; con uno solo de a dos, lo usa el jugador 2.

En teléfono aparecen botones en pantalla para una persona.

## Datos

Calles, caminos y circuitos: colaboradores de OpenStreetMap, licencia ODbL. Relieve: Terrain Tiles. Las casas sin plano en el mapa, parte de los edificios del centro, las tribunas, los boxes, los carteles y lo que deja cada festividad están inventados. Las travesías usan caminos vecinales y no copian un recorrido oficial de rally.

`datos/armar_tramos.py` baja los datos y genera `tramos.js`; con ids de tramo rehace solo esos. `node datos/probar_tramos.js` corre todos los tramos con el piloto automático; acepta el id de una festividad.

Usa three.js (licencia MIT) y la tipografía Overpass (licencia OFL); las dos van dentro de `lib/`.
