"""Arma tramos.js con calles, caminos y circuitos reales de OpenStreetMap y relieve de Terrain Tiles.

Uso: python armar_tramos.py <carpeta_cache> [id de tramo ...]
La carpeta guarda lo descargado; si está vacía se baja todo de nuevo. Con ids se rehacen solo esos tramos.
"""
import heapq
import io
import json
import math
import random
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

CACHE = Path(sys.argv[1])
SALIDA = Path(__file__).resolve().parent.parent / "tramos.js"
AGENTE = {"User-Agent": "rally-map-client/1.0"}

ZONAS = {"srtoay": "-36.74,-64.46,-36.56,-64.20", "pico": "-35.76,-63.86,-35.58,-63.66", "acha": "-37.47,-64.72,-37.30,-64.50",
         "castex": "-35.990,-64.390,-35.840,-64.200", "realico": "-35.112,-64.340,-34.962,-64.150", "mayo": "-37.845,-67.812,-37.695,-67.622",
         "macachin": "-37.212,-63.762,-37.062,-63.572", "victorica": "-36.290,-65.532,-36.140,-65.342", "alvear": "-35.309,-63.687,-35.159,-63.497"}
MONTE = {"srtoay", "acha", "victorica", "mayo"}  # zonas con caldenal o monte, el resto es llanura sembrada
VIAS = "trunk|trunk_link|primary|primary_link|secondary|tertiary|unclassified|residential|track|living_street|raceway"
TIERRA = {"dirt", "unpaved", "compacted", "sand", "ground", "gravel", "earth"}

# Puntos de paso (lat, lon) leídos sobre el mapa; el camino entre ellos lo resuelve Dijkstra.
TRAMOS = [
    dict(id="sr-calles", zona="srtoay", loc="Santa Rosa", nombre="Centro, Circunvalación y laguna Don Tomás", tipo="calles", vueltas=1,
         paso=[(-36.62102, -64.2944), (-36.62102, -64.2990), (-36.6208, -64.3043), (-36.6170, -64.3062), (-36.6163, -64.3150), (-36.6190, -64.3213),
               (-36.6232, -64.3212), (-36.6268, -64.3195), (-36.6290, -64.3160), (-36.6262, -64.3095), (-36.6252, -64.3060), (-36.62526, -64.2985),
               (-36.62526, -64.28731), (-36.6188, -64.28731), (-36.6188, -64.29117), (-36.62102, -64.29117)]),
    dict(id="sr-travesia", zona="srtoay", loc="Santa Rosa", nombre="Del monte a la laguna Don Tomás", tipo="travesia",
         paso=[(-36.5973, -64.3690), (-36.6006, -64.3534), (-36.6052, -64.3404), (-36.6066, -64.3274), (-36.6219, -64.3231)]),
    dict(id="gp-calles", zona="pico", loc="General Pico", nombre="Avenida San Martín, plaza y las vías", tipo="calles", vueltas=1,
         paso=[(-35.6600, -63.7567), (-35.6632, -63.7528), (-35.6690, -63.7460), (-35.6713, -63.7427), (-35.6747, -63.7467),
               (-35.6658, -63.7568), (-35.6621, -63.7619), (-35.6589, -63.7581)]),
    dict(id="gp-travesia", zona="pico", loc="General Pico", nombre="Camino 501, entre lagunas", tipo="travesia",
         paso=[(-35.6792, -63.7175), (-35.6768, -63.6990), (-35.6792, -63.6898), (-35.7020, -63.6897)]),
    dict(id="to-calles", zona="srtoay", loc="Toay", nombre="Plaza, parque y curva de Circunvalación", tipo="calles", vueltas=1,
         paso=[(-36.6742, -64.3778), (-36.6768, -64.3750), (-36.6722, -64.3695), (-36.6743, -64.3668), (-36.6795, -64.3722), (-36.6842, -64.3777),
               (-36.6815, -64.3808), (-36.68497, -64.38605), (-36.6820, -64.3915), (-36.6762, -64.3838), (-36.6728, -64.3800)]),
    dict(id="to-travesia", zona="srtoay", loc="Toay", nombre="Caminos comunales a Santa Rosa", tipo="travesia",
         paso=[(-36.6680, -64.3856), (-36.6600, -64.3955), (-36.6525, -64.3878), (-36.6330, -64.3633), (-36.6243, -64.3681)]),
    dict(id="ac-calles", zona="acha", loc="General Acha", nombre="Plaza, parque Campos y Circunvalación Este", tipo="calles", vueltas=1,
         paso=[(-37.37765, -64.6025), (-37.37765, -64.6078), (-37.3693, -64.6080), (-37.3688, -64.5997), (-37.3685, -64.5929), (-37.3741, -64.5927),
               (-37.3797, -64.5926), (-37.3797, -64.5949), (-37.3799, -64.6034), (-37.37876, -64.6034), (-37.37876, -64.5996), (-37.37765, -64.5996)]),
    dict(id="ac-travesia", zona="acha", loc="General Acha", nombre="Valle Argentino, camino al sur", tipo="travesia",
         paso=[(-37.3866, -64.6032), (-37.3935, -64.6031), (-37.3982, -64.6100), (-37.4069, -64.6200), (-37.4240, -64.6297)]),
    # Circuitos: las pistas tal como están dibujadas en OpenStreetMap. vias son los ids de way en orden; largada cae sobre la recta y hacia fija el sentido.
    dict(id="sr-circuito", zona="srtoay", loc="Santa Rosa", nombre="Viejo autódromo", tipo="circuito", vueltas=3,
         vias=[188908522], largada=(-36.60427, -64.23056), hacia=(-36.6020, -64.2270)),
    dict(id="gp-circuito", zona="pico", loc="General Pico", nombre="Circuito junto a la ruta 1", tipo="circuito", vueltas=3,
         vias=[130151591], largada=(-35.64777, -63.72958), hacia=(-35.6450, -63.7296)),
    dict(id="to-circuito", zona="srtoay", loc="Toay", nombre="Autódromo Provincia de La Pampa", tipo="circuito", vueltas=2,
         vias=[261477881, 1536357670, 1536357671, 1536357672], largada=(-36.73044, -64.35000), hacia=(-36.7250, -64.3470)),
    dict(id="ac-circuito", zona="acha", loc="General Acha", nombre="Circuito junto a la ruta 152", tipo="circuito", vueltas=3,
         vias=[454769829], largada=(-37.36372, -64.54797), hacia=(-37.3630, -64.5450)),
    # Localidades sumadas después: bajan en zonas chicas, de unos 16 km de lado
    dict(id="ec-calles", zona="castex", loc="Eduardo Castex", nombre="Plaza, avenida de acceso y bulevar", tipo="calles", vueltas=1,
         paso=[(-35.91729, -64.29898), (-35.91418, -64.29065), (-35.91031, -64.28051), (-35.90869, -64.27562), (-35.9106, -64.2737), (-35.9128, -64.27363), (-35.91465, -64.2787), (-35.91817, -64.28848), (-35.92183, -64.29826), (-35.91787, -64.30054)]),
    dict(id="ec-travesia", zona="castex", loc="Eduardo Castex", nombre="Caminos vecinales del sudoeste", tipo="travesia",
         paso=[(-35.936, -64.33574), (-35.9455, -64.33574), (-35.9455, -64.31994), (-35.9715, -64.31994), (-35.9716, -64.30413)]),
    dict(id="ec-circuito", zona="castex", loc="Eduardo Castex", nombre="Circuito del norte de la planta urbana", tipo="circuito", vueltas=5,
         vias=[587356038], largada=(-35.90890, -64.28746), hacia=(-35.90977, -64.28702)),
    dict(id="re-calles", zona="realico", loc="Realicó", nombre="Vuelta larga al centro, con cruce de vías", tipo="calles", vueltas=1,
         paso=[(-35.03905, -64.25353), (-35.03333, -64.25442), (-35.03201, -64.24393), (-35.03612, -64.24321), (-35.03577, -64.24059), (-35.03929, -64.23998), (-35.04272, -64.23945), (-35.0441, -64.25252), (-35.04075, -64.25324)]),
    dict(id="re-travesia", zona="realico", loc="Realicó", nombre="Caminos comunales del norte y el este", tipo="travesia",
         paso=[(-35.01735, -64.25152), (-35.02415, -64.22727), (-35.03759, -64.22727), (-35.05167, -64.22734)]),
    dict(id="vm-calles", zona="mayo", loc="25 de Mayo", nombre="Vuelta por las avenidas", tipo="calles", vueltas=1,
         paso=[(-37.77411, -67.72257), (-37.77226, -67.72479), (-37.76692, -67.72583), (-37.76619, -67.71886), (-37.76589, -67.71514), (-37.76839, -67.71322), (-37.77205, -67.71051), (-37.77469, -67.70772), (-37.77733, -67.70661), (-37.77821, -67.70958), (-37.77997, -67.71384), (-37.77763, -67.71514), (-37.77528, -67.71655), (-37.77683, -67.71997)]),
    dict(id="vm-travesia", zona="mayo", loc="25 de Mayo", nombre="Camino sinuoso del noroeste", tipo="travesia",
         paso=[(-37.7345, -67.75685), (-37.744, -67.75305), (-37.755, -67.74673), (-37.766, -67.73851)]),
    dict(id="vm-circuito", zona="mayo", loc="25 de Mayo", nombre="Circuito junto a la ruta 151", tipo="circuito", vueltas=5,
         vias=[888506768], largada=(-37.84067, -67.78992), hacia=(-37.84115, -67.78993)),
    dict(id="ma-calles", zona="macachin", loc="Macachín", nombre="Centro y avenida Circunvalación", tipo="calles", vueltas=1,
         paso=[(-37.13254, -63.66921), (-37.13254, -63.6723), (-37.1414, -63.6723), (-37.1414, -63.66119), (-37.1414, -63.6557), (-37.13254, -63.6557), (-37.13254, -63.66119)]),
    dict(id="ma-travesia", zona="macachin", loc="Macachín", nombre="Camino del oeste, junto a las lagunas", tipo="travesia",
         paso=[(-37.12497, -63.67749), (-37.1502, -63.67749), (-37.1502, -63.6613), (-37.14228, -63.6613)]),
    dict(id="ma-circuito", zona="macachin", loc="Macachín", nombre="Circuito del norte", tipo="circuito", vueltas=6,
         vias=[584918517], largada=(-37.12904, -63.66261), hacia=(-37.12976, -63.66268)),
    dict(id="vi-calles", zona="victorica", loc="Victorica", nombre="Avenida, acceso y Circunvalación", tipo="calles", vueltas=1,
         paso=[(-36.21749, -65.43518), (-36.22298, -65.42907), (-36.21911, -65.42428), (-36.21653, -65.421), (-36.215, -65.42282), (-36.21054, -65.42846), (-36.20409, -65.43598), (-36.21048, -65.44391), (-36.21456, -65.43947)]),
    dict(id="vi-travesia", zona="victorica", loc="Victorica", nombre="Camino del oeste y borde norte", tipo="travesia",
         paso=[(-36.22453, -65.46398), (-36.21881, -65.45336), (-36.21236, -65.449), (-36.20444, -65.44754), (-36.20473, -65.43718)]),
    dict(id="ia-calles", zona="alvear", loc="Intendente Alvear", nombre="Las cuatro avenidas y la plaza", tipo="calles", vueltas=1,
         paso=[(-35.23863, -63.59595), (-35.23863, -63.58733), (-35.22939, -63.58733), (-35.22939, -63.59301), (-35.234, -63.59301), (-35.234, -63.59857), (-35.23863, -63.59857)]),
    dict(id="ia-travesia", zona="alvear", loc="Intendente Alvear", nombre="Caminos vecinales del sur", tipo="travesia",
         paso=[(-35.25034, -63.61075), (-35.25043, -63.58008), (-35.24638, -63.58008), (-35.24638, -63.59218)]),
    dict(id="ia-circuito", zona="alvear", loc="Intendente Alvear", nombre="Circuito del sur", tipo="circuito", vueltas=4,
         vias=[560548989], largada=(-35.25189, -63.59767), hacia=(-35.25188, -63.59726)),
]


def bajar(url, archivo, cuerpo=None):
    ruta = CACHE / archivo
    if not ruta.exists():
        datos = urllib.parse.urlencode({"data": cuerpo}).encode() if cuerpo else None
        ruta.write_bytes(urllib.request.urlopen(urllib.request.Request(url, datos, AGENTE), timeout=120).read())
        time.sleep(1)
    return ruta.read_bytes()


def osm(zona):
    bb = f"({ZONAS[zona]})"
    q = f'[out:json][timeout:90];(way["highway"~"^({VIAS})$"]{bb};' + "".join(
        f"{e}{bb};" for e in ('way["building"]', 'way["landuse"]', 'way["leisure"~"park|pitch|stadium"]', 'way["natural"]',
                              'way["railway"="rail"]', 'node["amenity"]', 'way["amenity"]', 'node["man_made"]', 'way["man_made"]',
                              'node["natural"="tree"]', 'way["waterway"]')) + ");out tags geom;"
    api = "https://overpass-api.de/api/interpreter"
    els = json.loads(bajar(api, zona + ".json", q))["elements"]
    if zona == "srtoay":
        for w in json.loads(bajar(api, "lagunas.json", "[out:json][timeout:50];relation(id:1616948,20300999);way(r);out tags geom;"))["elements"]:
            els.append({"type": "relacion", "tags": {"natural": "agua_rel"}, "geometry": w["geometry"]})
    return els


def cerrar_anillos(lineas):
    """Une las líneas sueltas de una relación en anillos cerrados."""
    lineas = [list(l) for l in lineas]
    out = []
    while lineas:
        a = lineas.pop()
        while a[0] != a[-1]:
            for i, b in enumerate(lineas):
                if a[-1] in (b[0], b[-1]):
                    a += (b if b[0] == a[-1] else b[::-1])[1:]
                    del lineas[i]
                    break
            else:
                break
        if a[0] == a[-1]:
            out.append(a)
    return out


ZOOM = 12


def altura_lonlat(lon, lat):
    n = 2 ** ZOOM * 256
    px = (lon + 180) / 360 * n
    r = np.radians(lat)
    py = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(px.min() // 256), int(px.max() // 256), int(py.min() // 256), int(py.max() // 256)
    mapa = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
    for ty in range(y0, y1 + 1):
        for tx in range(x0, x1 + 1):
            b = bajar(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{tx}/{ty}.png", f"alt_{tx}_{ty}.png")
            a = np.asarray(Image.open(io.BytesIO(b)).convert("RGB")).astype(float)
            mapa[(ty - y0) * 256:(ty - y0 + 1) * 256, (tx - x0) * 256:(tx - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return map_coordinates(gaussian_filter(mapa, 2.2), [py - y0 * 256, px - x0 * 256], order=1, mode="nearest")


def dentro(x, y, p):
    c = False
    for i in range(len(p)):
        (x1, y1), (x2, y2) = p[i], p[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def simplificar(p, tol):
    if len(p) < 3:
        return p
    a, b = np.array(p[0]), np.array(p[-1])
    d = b - a
    q = np.array(p) - a
    L = np.hypot(*d)
    dist = np.abs(d[0] * q[:, 1] - d[1] * q[:, 0]) / L if L > 1e-6 else np.hypot(q[:, 0], q[:, 1])
    i = int(dist.argmax())
    return simplificar(p[:i + 1], tol)[:-1] + simplificar(p[i:], tol) if dist[i] > tol else [p[0], p[-1]]


class Segmentos:
    """Índice espacial de segmentos para preguntar la distancia a la calle más cercana."""

    def __init__(self, paso=40):
        self.paso, self.c = paso, {}

    def linea(self, p, dato):
        for a, b in zip(p, p[1:]):
            n = max(1, int(math.dist(a, b) // (self.paso / 2)))
            celdas = set()
            for k in range(n + 1):
                x, y = a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n
                celdas.add((int(x // self.paso), int(y // self.paso)))
            for c in celdas:
                self.c.setdefault(c, []).append((a, b, dato))

    def cerca(self, x, y, radio):
        r = int(radio // self.paso) + 1
        cx, cy = int(x // self.paso), int(y // self.paso)
        mejor = (1e9, None)
        for i in range(cx - r, cx + r + 1):
            for j in range(cy - r, cy + r + 1):
                for a, b, dato in self.c.get((i, j), ()):
                    dx, dy = b[0] - a[0], b[1] - a[1]
                    t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
                    d = math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) - dato[0]
                    if d < mejor[0]:
                        mejor = (d, dato)
        return mejor


def metros(a, b):
    return math.hypot((a[0] - b[0]) * 110574, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))


def ruta_circuito(els, tr):
    """Encadena las vías del circuito en un anillo que arranca en la largada y gira hacia el punto dado."""
    vias = {e["id"]: e for e in els if e["type"] == "way" and e.get("id") in tr["vias"]}
    tramos = [[(p["lat"], p["lon"]) for p in vias[k]["geometry"]] for k in tr["vias"]]
    if len(tramos) > 1 and tramos[0][-1] not in (tramos[1][0], tramos[1][-1]):
        tramos[0].reverse()
    anillo, info = [tramos[0][0]], []
    for k, g in zip(tr["vias"], tramos):
        if g[0] != anillo[-1]:
            g = g[::-1]
        assert g[0] == anillo[-1], f"{tr['id']}: la vía {k} no sigue a la anterior"
        t = vias[k]["tags"]
        anillo += g[1:]
        info += [(t.get("name", ""), int(t.get("surface") in TIERRA))] * (len(g) - 1)
    assert anillo[0] == anillo[-1], f"{tr['id']}: el circuito no cierra"
    anillo.pop()
    # la largada es un nodo nuevo, sobre el segmento más cercano al punto pedido
    n, L = len(anillo), tr["largada"]
    kx = math.cos(math.radians(L[0]))
    mejor = (1e9, 0, 0)
    for j in range(n):
        a, b = anillo[j], anillo[(j + 1) % n]
        dx, dy = (b[1] - a[1]) * kx, b[0] - a[0]
        u = max(0.02, min(0.98, (((L[1] - a[1]) * kx) * dx + (L[0] - a[0]) * dy) / (dx * dx + dy * dy)))
        q = (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
        mejor = min(mejor, (metros(q, L), j, q))
    d, j, q = mejor
    assert d < 30, f"{tr['id']}: la largada quedó a {d:.0f} m de la pista"
    anillo = [q] + anillo[j + 1:] + anillo[:j + 1]
    info = info[j:] + info[:j + 1]
    if metros(anillo[1], tr["hacia"]) > metros(anillo[-1], tr["hacia"]):
        anillo, info = [anillo[0]] + anillo[:0:-1], info[::-1]
    return anillo + [anillo[0]], info


def ruta(els, tr):
    """Camino más corto por la red real entre los puntos de paso; devuelve nodos y nombre de calle por segmento."""
    if tr["tipo"] == "circuito":
        return ruta_circuito(els, tr)
    red, pos = {}, {}
    for e in els:
        t = e.get("tags", {})
        h = t.get("highway")
        if not h or h == "raceway":
            continue
        tierra = t.get("surface") in TIERRA or h == "track" or (tr["tipo"] == "travesia" and h == "unclassified" and "surface" not in t)
        f = 4 if h.startswith("trunk") else 1.5 if h.startswith("primary") else 1
        if tr["tipo"] == "travesia" and not tierra:
            f *= 2
        if tr["tipo"] == "calles":  # por las avenidas antes que por la cuadra de al lado
            f = 3 if tierra else 0.8 if h.split("_")[0] in ("primary", "secondary", "tertiary") else f
        g = [(p["lat"], p["lon"]) for p in e["geometry"]]
        for a, b in zip(g, g[1:]):
            pos[a] = pos[b] = 1
            L = math.hypot((a[0] - b[0]) * 110574, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))
            for u, v in ((a, b), (b, a)):
                red.setdefault(u, []).append((v, L * f, t.get("name", ""), int(tierra)))
    kx = math.cos(math.radians(tr["paso"][0][0]))
    hitos = [min(pos, key=lambda q: math.hypot(q[0] - la, (q[1] - lo) * kx)) for la, lo in tr["paso"]]
    if tr["tipo"] == "calles":
        hitos.append(hitos[0])
    nodos, info = [hitos[0]], []
    for a, b in zip(hitos, hitos[1:]):
        if a == b:
            continue
        usados = set(nodos[:-1])
        dist, prev, cola = {a: 0}, {}, [(0, a)]
        while cola:
            d, u = heapq.heappop(cola)
            if u == b:
                break
            if d > dist[u]:
                continue
            for v, w, nom, ti in red[u]:
                w = w * (30 if v in usados and v != b else 1)
                if d + w < dist.get(v, 1e18):
                    dist[v] = d + w
                    prev[v] = (u, nom, ti)
                    heapq.heappush(cola, (d + w, v))
        assert b in prev, f"{tr['id']}: no hay camino entre {a} y {b}"
        tramo = []
        while b != a:
            u, nom, ti = prev[b]
            tramo.append((b, nom, ti))
            b = u
        for q, nom, ti in reversed(tramo):
            nodos.append(q)
            info.append((nom, ti))
    # un punto de paso apenas fuera de la vuelta deja un ida y vuelta: se recorta
    i = 1
    while i < len(nodos) - 1:
        if nodos[i - 1] == nodos[i + 1]:
            del nodos[i:i + 2], info[i - 1:i + 1]
            i = max(1, i - 1)
        else:
            i += 1
    if tr["tipo"] == "calles":
        while nodos[1] == nodos[-2]:
            nodos, info = nodos[1:-1], info[1:-1]
    return nodos, info


def suavizar(p, cerrado, tr):
    """Redondea cada esquina con un arco y vuelve a muestrear cada 3 m."""
    esquina = {"calles": 15, "circuito": 14}.get(tr["tipo"], 24)
    tol = 0.4 if tr["tipo"] == "circuito" else 1.2  # la pista ya viene dibujada con sus curvas
    p = simplificar(p, 2.0) if not cerrado else simplificar(p[:len(p) // 2 + 1], tol)[:-1] + simplificar(p[len(p) // 2:], tol)
    if cerrado:
        p = p[:-1]
    if tr["tipo"] == "calles":
        # Dijkstra a veces salta de una calzada a la otra de la misma avenida: esa ese corta se estira en un cambio de carril de 90 m
        i = 0
        while i < len(p):
            n = len(p)
            a, b, c, d = (np.array(p[(i + k) % n]) for k in range(-1, 3))
            gira = lambda x, y, z: math.atan2((y - x)[0] * (z - y)[1] - (y - x)[1] * (z - y)[0], float((y - x) @ (z - y)))
            g1, g2 = gira(a, b, c), gira(b, c, d)
            if np.linalg.norm(c - b) < 32 and g1 * g2 < 0 and min(abs(g1), abs(g2)) > 0.4 and abs(g1 + g2) < 0.3 and np.linalg.norm(b - a) > 100 and np.linalg.norm(d - c) > 100:
                p[i], p[(i + 1) % n] = tuple(b + (a - b) / np.linalg.norm(a - b) * 45), tuple(c + (d - c) / np.linalg.norm(d - c) * 45)
            i += 1
    n = len(p)
    out = []
    for i in range(n):
        b = np.array(p[i])
        if not cerrado and i in (0, n - 1):
            out.append(b)
            continue
        a, c = np.array(p[i - 1]), np.array(p[(i + 1) % n])
        la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b)
        u, v = (a - b) / la, (c - b) / lc
        ang = math.pi - math.acos(max(-1, min(1, float(u @ v))))
        if ang < 0.01:
            out.append(b)
            continue
        R = esquina if ang > 0.6 else esquina / ang * 0.9
        t = min(R * math.tan(ang / 2), la * 0.48, lc * 0.48)
        p0, p1 = b + u * t, b + v * t
        for k in range(9):
            s = k / 8
            out.append((1 - s) ** 2 * p0 + 2 * s * (1 - s) * (b * 0.94 + (p0 + p1) * 0.03) + s * s * p1)
    q = np.array(out + ([out[0]] if cerrado else []))
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    m = int(d[-1] // 3)
    s = np.linspace(0, d[-1], m + 1)
    r = np.c_[np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1])]
    modo = "wrap" if cerrado else "nearest"
    if cerrado:
        r = r[:-1]
    g = np.c_[gaussian_filter(r[:, 0], 1.3, mode=modo), gaussian_filter(r[:, 1], 1.3, mode=modo)]
    if not cerrado:
        g[:4], g[-4:] = r[:4], r[-4:]
    return g


def dm(p):
    return [int(round(v * 10)) for q in p for v in q]


def armar(tr):
    els = osm(tr["zona"])
    azar = random.Random(tr["id"])
    calles_t, circ = tr["tipo"] == "calles", tr["tipo"] == "circuito"
    cerrado = calles_t or circ
    nodos, info = ruta(els, tr)
    la0, lo0 = np.mean([q[0] for q in nodos]), np.mean([q[1] for q in nodos])
    mx, mz = 111320 * math.cos(math.radians(la0)), 110574

    def loc(g):
        return [((p["lon"] - lo0) * mx, (la0 - p["lat"]) * mz) for p in g]

    crudo = [((lo - lo0) * mx, (la0 - la) * mz) for la, lo in nodos]
    eje = suavizar(crudo, cerrado, tr)
    largo = float(np.hypot(*np.diff(eje, axis=0).T).sum())
    ancho = 13 if circ else 11 if calles_t else 8.5
    alcance = 700 if circ else 260 if calles_t else 900

    guia = Segmentos()
    guia.linea([tuple(q) for q in eje] + ([tuple(eje[0])] if cerrado else []), (0,))
    lejos = Segmentos(200)
    lejos.linea([tuple(q) for q in eje[::10]], (0,))

    def dist_ruta(x, y):
        return guia.cerca(x, y, 80)[0]

    # nombre y superficie de cada muestra: el segmento crudo más cercano
    seg = Segmentos()
    for k, (a, b) in enumerate(zip(crudo, crudo[1:])):
        seg.linea([a, b], (0, k))
    pega = [info[seg.cerca(x, y, 80)[1][1]] for x, y in eje]
    nombres, sup = [], []
    for i, (nom, ti) in enumerate(pega):
        # menos de 60 m seguidos es el cruce de una esquina, no la calle por la que se va
        if nom and (not nombres or nombres[-1][1] != nom) and all(q[0] == nom for q in pega[i:i + 20]):
            nombres.append([i, nom])
        if not sup or sup[-1][1] != ti:
            sup.append([i, ti])

    calles, red = [], Segmentos()
    ANCHO = {"residential": 9, "tertiary": 10, "secondary": 9, "primary": 9, "trunk": 9, "living_street": 8, "unclassified": 8, "track": 5, "raceway": 11}
    agua, parques, edif, arboles, bosques, vias = [], [], [], [], [], []
    rel_agua = [[(p["lat"], p["lon"]) for p in e["geometry"]] for e in els if e.get("tags", {}).get("natural") == "agua_rel"]
    for a in cerrar_anillos(rel_agua):
        els = els + [{"type": "way", "tags": {"natural": "water"}, "geometry": [{"lat": q[0], "lon": q[1]} for q in a]}]

    for e in els:
        t = e.get("tags", {})
        if e["type"] == "node":
            if t.get("natural") == "tree":
                (x, y), = loc([e])
                if ancho / 2 + 3 < dist_ruta(x, y) < 75:
                    arboles.append((x, y, 0))
            continue
        g = e.get("geometry")
        if not g or e["type"] == "relacion":
            continue
        p = loc(g)
        cerca = min(lejos.cerca(x, y, alcance)[0] for x, y in p[::max(1, len(p) // 12)] + [p[-1]])
        if t.get("natural") == "water" and len(p) > 3 and cerca < alcance + 500:
            agua.append(simplificar(p[:len(p) // 2 + 1], 2)[:-1] + simplificar(p[len(p) // 2:], 2)[:-1])
        if cerca > alcance:
            continue
        if t.get("highway") == "raceway" and (not circ or t.get("sport") != "motor"):
            continue
        if t.get("highway"):
            w = ANCHO.get(t["highway"], 8)
            ti = int(t.get("surface") in TIERRA or t["highway"] == "track" or (not calles_t and "surface" not in t and t["highway"] != "raceway"))
            red.linea(p, (w / 2, t.get("name", "")))
            calles.append((simplificar(p, 0.6), w, ti, t.get("name", "")))
        elif t.get("building") and len(p) > 3 and cerca < 170:
            if min(dist_ruta(x, y) for x, y in p) > ancho / 2 + (16 if circ else 3.4 if calles_t else 9):
                n = t.get("building:levels")
                alto = float(n) * 3.1 + 0.8 if n and n.replace(".", "").isdigit() else 3.6 + azar.random() * 1.4
                edif.append((p[:-1], alto, int(t.get("amenity") == "place_of_worship" or t["building"] in ("church", "cathedral", "chapel"))))
        elif t.get("leisure") == "park" and len(p) > 3:
            parques.append(p[:-1])
        elif (t.get("natural") == "wood" or t.get("landuse") == "forest") and len(p) > 3:
            bosques.append(p[:-1])
        elif t.get("railway") == "rail":
            vias.append(simplificar(p, 0.6))
        elif t.get("natural") == "tree_row":
            for a, b in zip(p, p[1:]):
                for k in range(int(math.dist(a, b) // 9) + 1):
                    f = k * 9 / (math.dist(a, b) or 1)
                    x, y = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
                    if ancho / 2 + 4 < dist_ruta(x, y) < 300:
                        arboles.append((x, y, 2))

    def libre(x, y):
        return not any(dentro(x, y, a) for a in agua)

    # casas al frente de cada calle cercana, en los lotes donde OSM no trae el edificio
    casas, ocupado = [], {}

    def celdas(q):
        xs, ys = [v[0] for v in q], [v[1] for v in q]
        return [(i, j) for i in range(int(min(xs) // 25), int(max(xs) // 25) + 1) for j in range(int(min(ys) // 25), int(max(ys) // 25) + 1)]

    def ocupar(q):
        for c in celdas(q):
            ocupado.setdefault(c, []).append(q)

    def muestras(q):
        (ax, ay), (bx, by), (cx, cy), (dx, dy) = q
        return [((ax * (1 - u) + bx * u) * (1 - v) + (dx * (1 - u) + cx * u) * v, (ay * (1 - u) + by * u) * (1 - v) + (dy * (1 - u) + cy * u) * v)
                for u in (0.02, 0.35, 0.65, 0.98) for v in (0.02, 0.35, 0.65, 0.98)]

    for q, _, _ in edif:
        ocupar(q)
    # donde el mapa trae edificios de varios pisos, parte de los lotes sin plano también lo son
    altos = [(sum(v[0] for v in q) / len(q), sum(v[1] for v in q) / len(q)) for q, h, _ in edif if h > 9]
    franja = 70 if calles_t else 130
    for p, w, ti, nom in ([] if circ else calles):  # en un autódromo no se inventan casas
        for a, b in zip(p, p[1:]):
            L = math.dist(a, b)
            if L < 14 or min(dist_ruta(*a), dist_ruta(*b), dist_ruta((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) > 140:
                continue
            ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            for lado in (1, -1):
                vx, vy = -uy * lado, ux * lado
                s = 2.0
                while s < L - 8:
                    fr, fo = azar.uniform(8, 13), azar.uniform(9, 15)
                    s0, s = s, s + fr + (0.05 if azar.random() < 0.7 else azar.uniform(2, 6))
                    if azar.random() > (0.95 if calles_t else 0.3):
                        continue
                    r = w / 2 + 5.4 + (azar.uniform(0, 3) if azar.random() < 0.3 else 0)
                    ox, oy = a[0] + ux * s0 + vx * r, a[1] + uy * s0 + vy * r
                    q = [(ox, oy), (ox + ux * fr, oy + uy * fr), (ox + ux * fr + vx * fo, oy + uy * fr + vy * fo), (ox + vx * fo, oy + vy * fo)]
                    m = muestras(q)
                    if not dist_ruta(*m[0]) < franja:
                        continue
                    if any(dist_ruta(x, y) < ancho / 2 + 4 or red.cerca(x, y, 20)[0] < 3.2 for x, y in m):
                        continue
                    if any(dentro(x, y, z) for x, y in m[::5] for z in parques + agua + bosques):
                        continue
                    if any(dentro(x, y, o) for c in celdas(q) for o in ocupado.get(c, ()) for x, y in m) or any(
                            dentro(x, y, q) for c in celdas(q) for o in ocupado.get(c, ()) for x, y in (muestras(o) if len(o) == 4 else o)):
                        continue
                    ocupar(q)
                    cx, cy = ox + ux * fr / 2 + vx * fo / 2, oy + uy * fr / 2 + vy * fo / 2
                    torres = sum(1 for a2 in altos if math.hypot(a2[0] - cx, a2[1] - cy) < 150)
                    if calles_t and azar.random() < min(0.5, torres * 0.07):
                        edif.append((q, azar.choice([9.9, 13, 16.1, 19.2, 25.4, 31.6]), 0))
                        continue
                    alto = azar.choice([3.3, 3.5, 3.8, 4.2, 6.6] if calles_t else [3.2, 3.5])
                    # frente: centro, giro cuyo -Z local mira a la calle
                    casas.append((ox + ux * fr / 2 + vx * fo / 2, oy + uy * fr / 2 + vy * fo / 2, fr, fo, math.atan2(vx, vy), alto, azar.randrange(1000)))

    def suelto(x, y, r):
        if red.cerca(x, y, 20)[0] < r or not libre(x, y):
            return False
        c = (int(x // 25), int(y // 25))
        return not any(dentro(x, y, o) for o in ocupado.get(c, ()))

    if calles_t:
        for p, w, ti, nom in calles:
            for a, b in zip(p, p[1:]):
                L = math.dist(a, b)
                for lado in (1, -1):
                    s = azar.uniform(4, 10)
                    while s < L - 4:
                        r = lado * (w / 2 + 3.7)
                        x, y = a[0] + (b[0] - a[0]) * s / L - (b[1] - a[1]) / L * r, a[1] + (b[1] - a[1]) * s / L + (b[0] - a[0]) / L * r
                        if azar.random() < 0.55 and ancho / 2 + 3.4 < dist_ruta(x, y) < 60 and suelto(x, y, 2.6):
                            arboles.append((x, y, 0))
                        s += azar.uniform(8, 15)
        for q in parques:
            xs, ys = [v[0] for v in q], [v[1] for v in q]
            for _ in range(int((max(xs) - min(xs)) * (max(ys) - min(ys)) / 130)):
                x, y = azar.uniform(min(xs), max(xs)), azar.uniform(min(ys), max(ys))
                if dentro(x, y, q) and ancho / 2 + 4 < dist_ruta(x, y) < 120 and suelto(x, y, 3):
                    arboles.append((x, y, azar.choice([0, 0, 2])))
        for i in range(0, len(eje) - 1, 3):  # fondos de manzana, costanera y bordes del ejido: árboles sueltos
            dx, dy = eje[i + 1] - eje[i]
            L = math.hypot(dx, dy)
            for lado in (1, -1):
                r = lado * (ancho / 2 + 6 + azar.random() ** 1.5 * 70)
                x, y = eje[i][0] - dy / L * r, eje[i][1] + dx / L * r
                if azar.random() < 0.5 and dist_ruta(x, y) > ancho / 2 + 5 and red.cerca(x, y, 40)[0] > 14 and suelto(x, y, 4):
                    arboles.append((x, y, azar.choice([0, 2, 2, 1])))
    else:
        monte = tr["zona"] != "pico"
        for i in range(0, len(eje) - 1, 1):
            dx, dy = eje[i + 1] - eje[i]
            L = math.hypot(dx, dy)
            # manchones: el monte va y viene a lo largo del camino
            denso = 0.5 + 0.5 * math.sin(i * 0.013 + 1.7) * math.sin(i * 0.0047 + (tr["paso"][0][1] if "paso" in tr else lo0))
            for _ in range(2):
                r = azar.choice((1, -1)) * (ancho / 2 + 11 + azar.random() ** 1.7 * 330)
                x, y = eje[i][0] - dy / L * r, eje[i][1] + dx / L * r
                if azar.random() > (denso * 0.8 if monte else 0.06) * (0.3 if circ else 1) or dist_ruta(x, y) < ancho / 2 + (20 if circ else 10) or not suelto(x, y, 6 if circ else 4):
                    continue
                arboles.append((x, y, 1 if monte else 2))

    esquinas, vistas = [], set()
    if calles_t:
        for i in range(0, len(eje), 2):
            x, y = eje[i]
            d, dato = min(((s.cerca(x, y, 14)) for s in (red,)), key=lambda v: v[0])
            propia = pega[i][0]
            for c in red.c.get((int(x // 40), int(y // 40)), ()):
                a, b, (hw, nom) = c
                if not nom or nom == propia or (nom, i // 25) in vistas:
                    continue
                for ex in (a, b):
                    if math.dist(ex, (x, y)) < 3:
                        vistas.update({(nom, i // 25), (nom, i // 25 + 1), (nom, i // 25 - 1)})
                        esquinas.append([i, nom])
                        break

    # relieve
    m = 700
    paso = 40
    x0, z0 = math.floor((eje[:, 0].min() - m) / paso) * paso, math.floor((eje[:, 1].min() - m) / paso) * paso
    nx, nz = int((eje[:, 0].max() + m - x0) // paso) + 2, int((eje[:, 1].max() + m - z0) // paso) + 2
    X, Z = np.meshgrid(x0 + np.arange(nx) * paso, z0 + np.arange(nz) * paso)
    alt = altura_lonlat(lo0 + X / mx, la0 - Z / mz)
    alt = gaussian_filter(alt, 2.0 if cerrado else 1.0)
    base = float(alt.min())

    lazo = np.r_[eje, eje[:1]] if cerrado else eje
    saltos = np.hypot(*np.diff(lazo, axis=0).T)
    dirs = np.unwrap(np.arctan2(*np.diff(lazo, axis=0).T))
    curva = np.abs(np.diff(dirs)) / 3
    radio = 1 / max(float(np.percentile(curva, 99.9)), 1e-6)
    assert np.isfinite(eje).all() and saltos.max() < 6, f"{tr['id']}: hueco de {saltos.max():.1f} m"
    assert (600 if circ else 1500 if calles_t else 3500) < largo < (9000 if not cerrado else 11500), f"{tr['id']}: largo {largo:.0f}"
    assert radio > 5.5, f"{tr['id']}: radio mínimo {radio:.1f}"
    print(f"{tr['id']:12} {largo:6.0f} m  radio {radio:5.1f}  giros {int((np.abs(dirs[8:] - dirs[:-8]) > 0.9).sum() / 8):3}  casas {len(casas)}  edif {len(edif)}  "
          f"árboles {len(arboles)}  calles {len(calles)}  desnivel {alt.max() - base:.0f} m  tierra {sum(p[1] for p in pega) / len(pega):.0%}", flush=True)
    print("   ", ", ".join(n for _, n in nombres)[:300])
    return dict(id=tr["id"], loc=tr["loc"], nombre=tr["nombre"], tipo=tr["tipo"], vueltas=tr.get("vueltas", 1), ancho=ancho, monte=int(tr["zona"] in MONTE),
                eje=dm(eje), nombres=nombres, sup=sup, esquinas=esquinas,
                calles=[[w, ti, dm(p)] for p, w, ti, _ in calles], edif=[[round(h, 1), k, dm(p)] for p, h, k in edif],
                casas=[[round(v, 2) if i == 4 else round(v, 1) if i < 6 else v for i, v in enumerate(c)] for c in casas],
                arboles=[v for x, y, k in arboles for v in (round(x), round(y), k)], agua=[dm(p) for p in agua], parques=[dm(p) for p in parques], vias=[dm(p) for p in vias],
                alt=dict(x0=x0, z0=z0, paso=paso, nx=nx, nz=nz, base=round(base), v=[int(round((v - base) * 10)) for v in alt.ravel()]))


if __name__ == "__main__":
    datos = [armar(t) for t in TRAMOS if len(sys.argv) < 3 or t["id"] in sys.argv[2:]]
    if len(sys.argv) >= 3:  # con ids: se rehacen solo esos y el resto queda como estaba
        nuevos = {d["id"]: d for d in datos}
        datos = [nuevos.pop(d["id"], d) for d in json.loads(SALIDA.read_text(encoding="utf-8").split("window.TRAMOS=", 1)[1].rstrip().rstrip(";"))] + list(nuevos.values())
    if datos:
        SALIDA.write_text("/* Calles: colaboradores de OpenStreetMap (ODbL). Relieve: Terrain Tiles (Mapzen/AWS). Generado por datos/armar_tramos.py */\nwindow.TRAMOS="
                          + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
        print(SALIDA.stat().st_size // 1024, "KB")
