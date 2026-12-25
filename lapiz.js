/* Dibujo a lápiz de color: trazo anclado a cada objeto, sombra rayada, contorno de tinta y grano de papel. */
(() => {
'use strict';
const T = THREE;

function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function texturaTrazo() {
  const N = 512, capas = [];
  const rnd = mulberry(7);
  const linea = (g, x, y, a, l) => {
    const dx = Math.cos(a) * l, dy = Math.sin(a) * l, cx = (rnd() - .5) * 5, cy = (rnd() - .5) * 5;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + dx / 2 + cx, y + oy + dy / 2 + cy, x + ox + dx, y + oy + dy); g.stroke();
    }
  };
  // pigmento
  let c = lienzo(N, N), g = c.getContext('2d');
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
  for (let i = 0; i < 1900; i++) {
    const v = rnd() < .5 ? 255 : 0;
    g.strokeStyle = `rgba(${v},${v},${v},${.07 + rnd() * .2})`; g.lineWidth = .8 + rnd() * 2.6;
    linea(g, rnd() * N, rnd() * N, -1.02 + (rnd() - .5) * .22, 40 + rnd() * 110);
  }
  capas.push(g.getImageData(0, 0, N, N).data);
  // rayado de sombra
  c = lienzo(N, N); g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
  for (let i = 0; i < 52; i++) for (let j = 0; j < 3; j++) {
    g.strokeStyle = `rgba(255,255,255,${.45 + rnd() * .5})`; g.lineWidth = 1.6 + rnd() * 2;
    linea(g, i * N / 52 + (rnd() - .5) * 5, j * N / 3 + rnd() * 60, -.86 + (rnd() - .5) * .07, 110 + rnd() * 120);
  }
  capas.push(g.getImageData(0, 0, N, N).data);
  // ondulado suave, para temblar el contorno
  c = lienzo(N, N); g = c.getContext('2d'); g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 700; i++) {
    const v = rnd() < .5 ? 255 : 0, r = 8 + rnd() * 26, x = rnd() * N, y = rnd() * N;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      q.addColorStop(0, `rgba(${v},${v},${v},.3)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
    }
  }
  capas.push(g.getImageData(0, 0, N, N).data);
  // poro del papel
  const poro = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) poro[i] = rnd();
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, v = (a, b) => poro[((y + b + N) % N) * N + (x + a + N) % N];
    d[i * 4] = capas[0][i * 4]; d[i * 4 + 1] = capas[1][i * 4]; d[i * 4 + 2] = capas[2][i * 4];
    d[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (v(0, 0) * 2 + v(1, 0) + v(0, 1) + v(-1, 0) + v(0, -1)) / 6 * 1.9 - .45));
  }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const LUZ = new T.Vector3(-.5, .78, -.42).normalize(); // sol del norte
const LADO = 150;

const VERT = `
attribute vec3 aColor; attribute float aId;
varying vec3 vW; varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying vec3 vC; varying float vId;
uniform float uLocal; uniform float uTiempo;
void main(){
  mat4 m = modelMatrix; vC = aColor; vId = aId;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
    // el matiz sale del lugar; en lo que se mueve (aId pasa de 1) sale de su giro, que no cambia: si no, titila en cada cuadro
    float h = aId > 1. ? fract(atan(instanceMatrix[0].z, instanceMatrix[0].x) * 5.) : fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898,78.233))) * 43758.5453);
    vC *= .86 + .28 * h; vC.r *= .92 + .16 * fract(h * 7.); vId = fract(aId + h);
  #endif
  #ifdef USE_INSTANCING_COLOR
    vC *= instanceColor;
  #endif
  vec4 w = m * vec4(position, 1.);
  vW = w.xyz; vP = mix(w.xyz, position, uLocal); vN = mat3(m) * normal; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = `
layout(location=0) out vec4 sColor; layout(location=1) out vec4 sGeo;
varying vec3 vW; varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying vec3 vC; varying float vId;
uniform sampler2D uAtlas, uTrazo; uniform highp sampler2D uSombra; uniform mat4 uSolVP; uniform vec3 uLuz, uCam; uniform float uEscala; uniform vec3 uBruma;
float sombra(vec3 p, vec2 desvio){
  vec4 q = uSolVP * vec4(p, 1.); vec3 s = q.xyz * .5 + .5; s.xy += desvio;
  vec2 b = abs(q.xy); if (max(b.x, b.y) > .98) return 1.;
  float r = 0.;
  for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1) - .5, float(i >> 1) - .5) / 1400.; r += step(s.z - .0012, texture2D(uSombra, s.xy + o).r); }
  return mix(r * .25, 1., smoothstep(.8, .98, max(b.x, b.y)));
}
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 a = abs(N);
  vec2 q = (a.y > max(a.x, a.z) ? vP.xz : a.x > a.z ? vP.zy : vP.xy) * uEscala;
  float d = distance(uCam, vW);
  float lod = max(0., log2(max(d, 1.) / 7.)), e = exp2(-floor(lod)), f = smoothstep(.2, .8, fract(lod));
  vec2 gx = dFdx(q), gy = dFdy(q);
  vec4 t1 = textureGrad(uTrazo, q * e, gx * e, gy * e), t2 = textureGrad(uTrazo, q * e * .5, gx * e * .5, gy * e * .5);
  float pig = mix(t1.r, t2.r, f), ray = mix(t1.g, t2.g, f);
  vec3 c = vC * texture2D(uAtlas, vUv).rgb;
  float luz = smoothstep(-.15, .55, dot(N, uLuz)) * sombra(vW + N * .06, (vec2(pig, t1.b) - .5) * .004);
  vec3 osc = c * vec3(.66, .69, .82);
  osc = mix(osc, osc * vec3(.56, .58, .68), ray * .8);
  c = mix(osc, c * 1.04, luz);
  c += (pig - .5) * .42 * (.35 + c * .65);
  c = mix(c, uBruma, 1. - exp(-d * d * 4.2e-7));
  sColor = vec4(c, 1.);
  sGeo = vec4(N.xz * .5 + .5, vId, d);
}`;

const POST_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const POST_F = `
varying vec2 vUv;
uniform sampler2D tColor, tGeo, uTrazo; uniform vec2 uRes; uniform mat4 uInv; uniform vec3 uCam, uBruma; uniform float uFase, uGros, uVel;
float ruido(vec2 p){ return texture2D(uTrazo, p).b; }
float nube(vec2 p){ return ruido(p) * .55 + ruido(p * 2.3 + .31) * .3 + ruido(p * 5.1 + .77) * .15; }
vec4 geo(vec2 p){ vec4 g = texture2D(tGeo, p); if (g.a < .001) g = vec4(.5, .5, -1., 3000.); return g; }
float borde(vec2 p, float w){
  vec2 u = w / uRes;
  vec4 c = geo(p), l = geo(p - vec2(u.x, 0.)), r = geo(p + vec2(u.x, 0.)), a = geo(p + vec2(0., u.y)), b = geo(p - vec2(0., u.y));
  float d = min(c.a, min(min(l.a, r.a), min(a.a, b.a)));
  float curva = max(abs(l.a + r.a - 2. * c.a), abs(a.a + b.a - 2. * c.a)) / d;
  float e = smoothstep(.10, .22, curva);
  vec2 n = abs(l.xy - r.xy) + abs(a.xy - b.xy);
  e = max(e, smoothstep(.22, .5, n.x + n.y) * (1. - smoothstep(60., 220., d)));
  float id = max(max(abs(l.b - c.b), abs(r.b - c.b)), max(abs(a.b - c.b), abs(b.b - c.b)));
  e = max(e, step(.003, id) * (1. - smoothstep(90., 420., d) * .8));
  return e * mix(1., .38, smoothstep(30., 500., d)) * step(d, 2900.);
}
void main(){
  vec2 px = vUv * uRes;
  vec2 pt = px / 512. * (900. / uRes.y);
  vec4 g = texture2D(tGeo, vUv);
  vec3 c = texture2D(tColor, vUv).rgb;
  vec4 trama = texture2D(uTrazo, pt * 1.35);
  float tinta = 0.;
  if (g.a < .001) {
    vec4 h = uInv * vec4(vUv * 2. - 1., 1., 1.);
    vec3 r = normalize(h.xyz / h.w - uCam);
    float y = max(r.y, 0.);
    c = mix(uBruma, vec3(.42, .67, .87), smoothstep(.0, .5, y));
    c += (texture2D(uTrazo, vec2(atan(r.z, r.x) * 1.9, y * 2.2)).r - .5) * .34;
    vec2 q = r.xz / (y + .16) * .085;
    float n = nube(q), th = .545;
    float m = smoothstep(th, th + .012, n) * smoothstep(.015, .07, y);
    vec3 blanca = mix(vec3(1.), vec3(.70, .76, .84), smoothstep(th + .035, th + .1, nube(q + vec2(.012, .016))) * .9);
    blanca -= trama.g * .08;
    c = mix(c, blanca, m * .94);
    tinta = (1. - smoothstep(0., 1.6, abs(n - th) / max(fwidth(n), 1e-5))) * smoothstep(.03, .09, y) * .5;
  }
  vec2 w1 = (texture2D(uTrazo, pt * .55 + uFase * .37).rb - .5), w2 = (texture2D(uTrazo, pt * .7 + .5 - uFase * .21).br - .5);
  float e1 = borde(vUv + w1 * vec2(5., 7.) * uGros / uRes, uGros), e2 = borde(vUv + (w2 * 9. + 1.2) * uGros / uRes, uGros * .7);
  float graf = .62 + .55 * (trama.r - .2);
  tinta = max(tinta, max(e1 * graf, e2 * .5 * graf));
  c = mix(c, vec3(.13, .15, .21), clamp(tinta, 0., .93));
  // el pigmento no llega al fondo del poro
  float lum = dot(c, vec3(.3, .59, .11));
  float poro = texture2D(uTrazo, px / 512. * max(.55, 760. / uRes.y)).a;
  c = mix(c, vec3(.965, .98, 1.), smoothstep(.62, .95, poro) * mix(.46, .14, smoothstep(.25, .95, lum)));
  c -= smoothstep(.62, 0., poro) * .05;
  // rayas de las esquinas de la hoja, más apretadas con la velocidad
  vec2 k = abs(vUv - .5) * 2.; float esq = smoothstep(1.28 - uVel * .16, 1.95, k.x * k.x + k.y * k.y);
  float raya = texture2D(uTrazo, vec2(px.x * sign(.5 - vUv.x) * sign(vUv.y - .5), px.y) / 512. * (900. / uRes.y) * .8).g;
  c = mix(c, vec3(.27, .31, .38), raya * esq * .6);
  gl_FragColor = vec4(c, 1.);
}`;

window.crearLapiz = function (lienzoDestino) {
  const renderer = new T.WebGLRenderer({ canvas: lienzoDestino, antialias: false, powerPreference: 'high-performance' });
  if (!renderer.getContext().getExtension('EXT_color_buffer_float') && !renderer.getContext().getExtension('EXT_color_buffer_half_float')) throw new Error('La placa de video no permite dibujar el juego (falta EXT_color_buffer_float).');
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const trazo = texturaTrazo();
  const comunes = {
    uAtlas: { value: null }, uTrazo: { value: trazo }, uSombra: { value: null }, uSolVP: { value: new T.Matrix4() },
    uLuz: { value: LUZ }, uCam: { value: new T.Vector3() }, uBruma: { value: new T.Vector3(.86, .91, .945) }, uTiempo: { value: 0 },
  };
  const material = (local, escala) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide,
    uniforms: { ...comunes, uLocal: { value: local }, uEscala: { value: escala } } });
  const matMundo = material(0, .3), matObjeto = material(1, .55); matMundo.objeto = matObjeto;
  matObjeto.uniforms.uAtlas = { value: null }; // los autos llevan su propio atlas de números

  const S = 2048, rtSol = new T.WebGLRenderTarget(S, S, { depthTexture: new T.DepthTexture(S, S, T.UnsignedIntType) });
  comunes.uSombra.value = rtSol.depthTexture;
  const sol = new T.OrthographicCamera(-LADO / 2, LADO / 2, LADO / 2, -LADO / 2, 1, 400); sol.layers.enable(1); // la capa 1 solo hace sombra
  const matSol = new T.ShaderMaterial({ side: T.DoubleSide, colorWrite: false, vertexShader: `void main(){ mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
    m = m * instanceMatrix;
    #endif
    gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' });

  let rt = null;
  const post = new T.ShaderMaterial({ vertexShader: POST_V, fragmentShader: POST_F, depthTest: false, depthWrite: false,
    uniforms: { tColor: { value: null }, tGeo: { value: null }, uTrazo: { value: trazo }, uRes: { value: new T.Vector2() }, uInv: { value: new T.Matrix4() }, uCam: comunes.uCam, uBruma: comunes.uBruma, uFase: { value: 0 }, uGros: { value: 1 }, uVel: { value: 0 } } });
  const escPost = new T.Scene(), camPost = new T.Camera();
  const cuadro = new T.Mesh(new T.PlaneGeometry(2, 2), post); cuadro.frustumCulled = false; escPost.add(cuadro);

  function medir(w, h, dpr, vw = w, vh = h) { // vw, vh: tamaño de cada vista cuando la pantalla va partida
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    const W = Math.round(vw * dpr), H = Math.round(vh * dpr);
    if (rt) rt.dispose();
    rt = new T.WebGLRenderTarget(W, H, { count: 2, type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    rt.textures[0].minFilter = rt.textures[0].magFilter = T.LinearFilter;
    post.uniforms.tColor.value = rt.textures[0]; post.uniforms.tGeo.value = rt.textures[1];
    post.uniforms.uRes.value.set(W, H); post.uniforms.uGros.value = Math.max(.8, H / 860);
  }

  const v = new T.Vector3(), base = new T.Matrix4().lookAt(LUZ, new T.Vector3(), new T.Vector3(0, 1, 0)), inv = base.clone().invert();
  function dibujar(escena, cam, foco, tiempo, vel, rect) {
    // la grilla de la sombra se mueve de a un texel para que no titile
    v.copy(foco).applyMatrix4(inv); const paso = LADO / S; v.x = Math.round(v.x / paso) * paso; v.y = Math.round(v.y / paso) * paso; v.applyMatrix4(base);
    sol.position.copy(v).addScaledVector(LUZ, 200); sol.quaternion.setFromRotationMatrix(base); sol.updateMatrixWorld();
    comunes.uSolVP.value.multiplyMatrices(sol.projectionMatrix, sol.matrixWorldInverse);
    cam.updateMatrixWorld(); comunes.uCam.value.copy(cam.position); comunes.uTiempo.value = tiempo;
    escena.overrideMaterial = matSol; renderer.setRenderTarget(rtSol); renderer.clear(); renderer.render(escena, sol); escena.overrideMaterial = null;
    renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(escena, cam);
    post.uniforms.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    post.uniforms.uFase.value = Math.floor(tiempo * 7) % 3; post.uniforms.uVel.value = vel;
    renderer.setRenderTarget(null); { const y = renderer.domElement.height / renderer.getPixelRatio() - rect[1] - rect[3]; renderer.setViewport(rect[0], y, rect[2], rect[3]); renderer.setScissor(rect[0], y, rect[2], rect[3]); renderer.setScissorTest(true); } renderer.render(escPost, camPost);
  }
  return { renderer, matMundo, matObjeto, medir, dibujar, atlas(t) { if (comunes.uAtlas.value) comunes.uAtlas.value.dispose(); comunes.uAtlas.value = t; } };
};
window.lienzoNuevo = lienzo; window.azarCon = mulberry;
})();
