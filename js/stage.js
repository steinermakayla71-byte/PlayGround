import * as THREE from '../vendor/three.module.min.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gradData = new Uint8Array([75, 125, 190, 255]);
const gradMap = new THREE.DataTexture(gradData, 4, 1, THREE.RedFormat);
gradMap.minFilter = THREE.NearestFilter; gradMap.magFilter = THREE.NearestFilter; gradMap.needsUpdate = true;

function toon(color, extra = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: gradMap, ...extra });
}
function basic(color, extra = {}) { return new THREE.MeshBasicMaterial({ color, ...extra }); }
function std(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra }); }

function addMesh(parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  if (opts.rx) m.rotation.x = opts.rx; if (opts.ry) m.rotation.y = opts.ry; if (opts.rz) m.rotation.z = opts.rz;
  m.castShadow = opts.cast ?? true; m.receiveShadow = opts.receive ?? true;
  parent.add(m); return m;
}
const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  ico: new THREE.IcosahedronGeometry(1, 1),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 36),
  cylSmooth: new THREE.CylinderGeometry(1, 1, 1, 48, 1),
  cone: new THREE.ConeGeometry(1, 1, 24),
  cone6: new THREE.ConeGeometry(1, 1, 6),
  torus: new THREE.TorusGeometry(1, 0.25, 10, 36),
  circle: new THREE.CircleGeometry(1, 36),
  octa: new THREE.OctahedronGeometry(1, 0),
  plane: new THREE.PlaneGeometry(1, 1),
};

// ---------- sky & ambient ----------
function addSky(scene, top, mid, bottom, sunDir = null) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(top) }, midColor: { value: new THREE.Color(mid) }, bottomColor: { value: new THREE.Color(bottom) },
      sunDir: { value: sunDir ? sunDir.clone().normalize() : new THREE.Vector3(0.3, 0.5, -0.8) }, sunColor: { value: new THREE.Color('#fff4c8') },
      sunStrength: { value: sunDir ? 0.55 : 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 midColor; uniform vec3 bottomColor; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunStrength; varying vec3 vDir;
      void main(){
        float h = normalize(vDir).y;
        vec3 c = mix(bottomColor, midColor, smoothstep(-0.12, 0.16, h));
        c = mix(c, topColor, smoothstep(0.08, 0.72, h));
        float sd = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        c += sunColor * (pow(sd, 40.0) * 0.9 + pow(sd, 6.0) * 0.18) * sunStrength;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 24, 16), mat);
  sky.renderOrder = -100; sky.frustumCulled = false; scene.add(sky);
  return sky;
}

function addLights(scene, { sky = '#dff3ff', ground = '#a77450', hemi = 1.25, keyColor = '#fff4da', key = 2.4, keyPos = [9, 18, 11], rimColor = '#ffb3d9', rim = 0.9, extent = 19 } = {}) {
  const hemiLight = new THREE.HemisphereLight(sky, ground, hemi);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight(keyColor, key);
  keyLight.position.set(...keyPos); keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -extent; keyLight.shadow.camera.right = extent;
  keyLight.shadow.camera.top = extent; keyLight.shadow.camera.bottom = -extent;
  keyLight.shadow.camera.near = 1; keyLight.shadow.camera.far = 60;
  keyLight.shadow.bias = -0.0005; keyLight.shadow.normalBias = 0.035; keyLight.shadow.radius = 4;
  scene.add(keyLight); scene.add(keyLight.target);
  const rimLight = new THREE.DirectionalLight(rimColor, rim);
  rimLight.position.set(-10, 8, -10); scene.add(rimLight);
  const fillLight = new THREE.DirectionalLight('#b8dcff', 0.55);
  fillLight.position.set(-9, 5, 12); scene.add(fillLight);
  return { hemiLight, keyLight, rimLight, fillLight };
}

function addCloud(parent, x, y, z, s, color, drift = 0.3, shadows = false) {
  const g = new THREE.Group();
  const mat = basic(color);
  const blobs = [[0, 0, 0, 1.4, 0.85, 1.0], [-1.3, -0.15, 0.1, 1.05, 0.65, 0.85], [1.35, -0.1, 0, 1.1, 0.7, 0.9], [-0.45, 0.42, 0.05, 0.95, 0.72, 0.8], [0.6, 0.35, -0.05, 1.0, 0.7, 0.8], [2.2, -0.28, 0.1, 0.65, 0.42, 0.6], [-2.15, -0.3, 0.05, 0.65, 0.4, 0.55]];
  for (const [bx, by, bz, sx, sy, sz] of blobs) {
    const m = new THREE.Mesh(G.sphere, mat); m.position.set(bx, by, bz); m.scale.set(sx, sy, sz); m.castShadow = shadows; g.add(m);
  }
  g.position.set(x, y, z); g.scale.setScalar(s);
  parent.add(g);
  return { g, drift, baseX: x };
}

function miniIsland(parent, x, y, z, s, grass, rock, tree = true) {
  const g = new THREE.Group();
  addMesh(g, G.cylSmooth, toon(grass), 0, 0, 0, 2.2 * s, 0.35 * s, 1.7 * s, { cast: false });
  const c = addMesh(g, G.cone6, toon(rock), 0, -1.25 * s, 0, 1.9 * s, 2.2 * s, 1.5 * s, { rx: Math.PI, cast: false });
  c.receiveShadow = false;
  if (tree) {
    addMesh(g, G.cyl, toon('#7b4a26'), 0.3 * s, 0.85 * s, 0, 0.16 * s, 1.3 * s, 0.16 * s, { cast: false });
    addMesh(g, G.cone, toon('#3fa34a'), 0.3 * s, 1.75 * s, 0, 0.75 * s, 1.1 * s, 0.75 * s, { cast: false });
    addMesh(g, G.cone, toon('#57c25b'), 0.3 * s, 2.45 * s, 0, 0.55 * s, 0.9 * s, 0.55 * s, { cast: false });
    addMesh(g, G.sphere, toon('#5fcf63'), -1.1 * s, 0.35 * s, 0.2 * s, 0.65 * s, 0.5 * s, 0.55 * s, { cast: false });
    addMesh(g, G.sphere, toon('#48b653'), 1.15 * s, 0.3 * s, -0.25 * s, 0.5 * s, 0.4 * s, 0.45 * s, { cast: false });
  }
  g.position.set(x, y, z); parent.add(g); return g;
}

// ---------- surface helpers ----------
export function surfaceContains(surf, x, z, inset = 0) {
  const dx = x - surf.x, dz = z - surf.z;
  if (surf.shape === 'ellipse') {
    const rx = Math.max(0.01, surf.rx - inset), rz = Math.max(0.01, surf.rz - inset);
    return (dx * dx) / (rx * rx) + (dz * dz) / (rz * rz) <= 1;
  }
  const r = Math.max(0.01, surf.r - inset);
  return dx * dx + dz * dz <= r * r;
}

export function supportAt(stage, x, z, maxTop = Infinity, minTop = -Infinity, inset = 0) {
  let best = null;
  for (const s of stage.surfaces) {
    if (s.top > maxTop || s.top < minTop) continue;
    if (!surfaceContains(s, x, z, inset)) continue;
    if (!best || s.top > best.top) best = s;
  }
  return best;
}

export function mainInside(stage, x, z, inset = 0) {
  const m = stage.surfaces[0];
  return surfaceContains(m, x, z, inset);
}

// texture helpers
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let _qTex = null, _brickTex = null;
function qBlockTexture() {
  if (_qTex) return _qTex;
  _qTex = canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffe15a'); g.addColorStop(0.55, '#ffbd2e'); g.addColorStop(1, '#f08a1c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8a4a12'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 4; ctx.strokeRect(17, 17, w - 34, h - 34);
    ctx.fillStyle = '#8a4a12';
    for (const [x, y] of [[19, 19], [w - 19, 19], [19, h - 19], [w - 19, h - 19]]) { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
    ctx.font = '900 92px "Lilita One", "Arial Black", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 12; ctx.strokeStyle = '#7c3d0c'; ctx.strokeText('?', w / 2, h / 2 + 5);
    ctx.fillStyle = '#fffbe8'; ctx.fillText('?', w / 2, h / 2 + 5);
  });
  return _qTex;
}
function brickTexture(base = '#c4682d', mortar = '#7a3a18') {
  if (_brickTex) return _brickTex;
  _brickTex = canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = mortar; ctx.fillRect(0, 0, w, h);
    const rows = 4, bh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? -w / 4 : 0;
      for (let c = -1; c < 3; c++) {
        ctx.fillStyle = base; ctx.fillRect(off + c * (w / 2) + 4, r * bh + 4, w / 2 - 8, bh - 8);
        ctx.fillStyle = 'rgba(255,220,170,.24)'; ctx.fillRect(off + c * (w / 2) + 6, r * bh + 6, w / 2 - 12, 6);
      }
    }
  });
  return _brickTex;
}
function makeBlock(parent, type, x, y, z, size = 1.0) {
  const tex = type === '?' ? qBlockTexture() : brickTexture();
  const side = type === '?' ? basic('#e79720') : basic('#a85425');
  const front = basic('#ffffff', { map: tex });
  const m = new THREE.Mesh(G.box, [side, side, side, side, front, side]);
  m.position.set(x, y, z); m.scale.setScalar(size); m.castShadow = true; parent.add(m);
  return m;
}
function makeCoin(parent, x, y, z, s = 1) {
  const mat = std('#ffd23f', { metalness: 0.65, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.35 });
  const g = new THREE.Group();
  const c = addMesh(g, G.cyl, mat, 0, 0, 0, 0.34 * s, 0.09 * s, 0.34 * s, { rx: Math.PI / 2, cast: true });
  addMesh(g, G.torus, std('#ffe680', { metalness: 0.5, roughness: 0.3 }), 0, 0, 0, 0.27 * s, 0.27 * s, 0.14 * s, { rx: 0, cast: false });
  addMesh(g, G.box, basic('#fff3a8'), 0, 0, 0.05 * s, 0.055 * s, 0.26 * s, 0.03 * s, { cast: false });
  g.position.set(x, y, z); parent.add(g); return g;
}
function addFlower(parent, x, y, z, color, s = 1) {
  addMesh(parent, G.cyl, toon('#3a9a3f'), x, y + 0.13 * s, z, 0.022 * s, 0.26 * s, 0.022 * s, { cast: false, receive: false });
  const petal = toon(color);
  const center = toon('#ffd23f');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addMesh(parent, G.sphere, petal, x + Math.cos(a) * 0.085 * s, y + 0.28 * s, z + Math.sin(a) * 0.085 * s, 0.07 * s, 0.035 * s, 0.07 * s, { cast: false, receive: false });
  }
  addMesh(parent, G.sphere, center, x, y + 0.295 * s, z, 0.055 * s, 0.04 * s, 0.055 * s, { cast: false, receive: false });
}
function grassTuft(parent, x, y, z, s = 1, color = '#4cc64d') {
  const mat = toon(color);
  for (let i = -1; i <= 1; i++) addMesh(parent, G.cone, mat, x + i * 0.07 * s, y + 0.13 * s, z + (i % 2) * 0.03 * s, 0.055 * s, 0.28 * s, 0.055 * s, { rz: i * 0.25, cast: false, receive: false });
}

// =====================================================================
// STAGE 1 : MUSHROOM MEADOW
// =====================================================================
function buildMeadow() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#bdeaff', 52, 165);
  addSky(scene, '#1477e8', '#56b8ff', '#ffe9c4', new THREE.Vector3(-0.35, 0.35, -0.85));
  const lights = addLights(scene, { sky: '#cfeaff', ground: '#b98c65', hemi: 1.3, key: 2.55, keyPos: [10, 19, 12], rimColor: '#ffc29a', rim: 0.75 });
  const root = new THREE.Group(); scene.add(root);
  const animated = [];
  // sun
  addMesh(scene, G.sphere, basic('#fff5c9'), -48, 42, -95, 9, 9, 9, { cast: false, receive: false });
  addMesh(scene, G.sphere, basic('#fff5c9', { transparent: true, opacity: 0.22 }), -48, 42, -95, 16, 16, 16, { cast: false, receive: false });

  // distant clouds & islands
  const clouds = [
    [-38, 18, -52, 6.2], [-15, 23, -68, 7.5], [13, 17, -60, 5.6], [37, 23, -72, 8.2], [52, 10, -46, 5.2], [-58, 9, -42, 5.5],
    [24, 10, -44, 4.6], [-7, 11, -49, 4.2], [63, 28, -85, 9], [-66, 27, -80, 8.5], [5, 30, -92, 8.5], [-27, 8, -38, 3.8],
  ];
  for (const [x, y, z, s] of clouds) animated.push(addCloud(scene, x, y, z, s, '#ffffff', 0.35 + (x % 3) * 0.12));
  miniIsland(scene, -24, 1.5, -30, 1.25, '#5fce58', '#9a6a45');
  miniIsland(scene, 20, 5, -35, 1.5, '#62cf5c', '#a5764e');
  miniIsland(scene, 34, -1, -24, 1.0, '#58c253', '#8f6140');
  miniIsland(scene, -37, -2, -22, 0.95, '#58c253', '#8f6140');
  // far rolling hills ring
  for (const [x, z, s, c] of [[-46, -70, 18, '#73c98c'], [35, -75, 22, '#63bd82'], [72, -60, 15, '#84d49c'], [-82, -55, 13, '#67c087'], [5, -85, 24, '#7ed29b']]) {
    addMesh(scene, G.sphere, toon(c), x, -12, z, s, s * 0.62, s, { cast: false, receive: false });
  }

  // ---- main island ----
  const RX = 8.7, RZ = 6.2;
  addMesh(root, G.cylSmooth, toon('#9d5b32'), 0, -0.55, 0, RX * 1.0, 1.05, RZ * 1.0);
  addMesh(root, G.cylSmooth, toon('#c97540'), 0, -0.2, 0, RX * 1.015, 0.42, RZ * 1.015);
  addMesh(root, G.cylSmooth, toon('#60ce52'), 0, -0.085, 0, RX * 1.025, 0.22, RZ * 1.025);
  addMesh(root, G.cylSmooth, basic('#7fe16a'), 0, 0.006, 0, RX * 0.97, 0.03, RZ * 0.97, { cast: false });
  addMesh(root, G.cone6, toon('#7f4a2a'), 0, -2.95, 0, RX * 0.87, 4.7, RZ * 0.87, { rx: Math.PI });
  addMesh(root, G.cone6, toon('#955c38'), -4.7, -2.2, 1.3, 2.3, 3.2, 2.2, { rx: Math.PI });
  addMesh(root, G.cone6, toon('#764528'), 5.1, -2.6, -0.8, 2.7, 3.8, 2.5, { rx: Math.PI });
  // grass colour patches
  const patchCols = ['#79dd62', '#4fc04e', '#8ce676', '#48b44b', '#6fd85b'];
  const patches = [[0, 0, 3.4, 2.4, 0], [-4.6, 1.4, 2.2, 1.3, 1], [4.4, -1.2, 2.6, 1.5, 3], [1.8, 2.9, 2.0, 1.05, 0], [-2.0, -3.0, 2.4, 1.1, 2], [5.6, 2.1, 1.3, 0.8, 4], [-5.9, -2.0, 1.3, 0.8, 1]];
  for (const [x, z, sx, sz, ci] of patches) addMesh(root, G.circle, basic(patchCols[ci], { transparent: true, opacity: 0.55 }), x, 0.026, z, sx, sz, 1, { rx: -Math.PI / 2, cast: false, receive: false });
  // tiny flowers & tufts near the rim
  const rimPoints = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.13;
    rimPoints.push([Math.cos(a) * RX * (0.84 + (i % 3) * 0.025), Math.sin(a) * RZ * (0.84 + ((i + 1) % 3) * 0.025)]);
  }
  rimPoints.forEach(([x, z], i) => {
    if (i % 2 === 0) addFlower(root, x, 0.02, z, ['#ffffff', '#ffe066', '#ff9ccc', '#ffffff', '#b7a4ff'][i % 5], 0.95);
    else grassTuft(root, x, 0.02, z, 0.9, i % 3 ? '#46b94b' : '#7ce36a');
  });
  // a little dirt path
  addMesh(root, G.circle, basic('#e8c98c', { transparent: true, opacity: 0.5 }), 0, 0.03, -0.2, 2.1, 1.35, 1, { rx: -Math.PI / 2, cast: false, receive: false });
  addMesh(root, G.circle, basic('#f1d8a5', { transparent: true, opacity: 0.45 }), 0.4, 0.034, -0.5, 1.2, 0.75, 1, { rx: -Math.PI / 2, cast: false, receive: false });

  // ---- floating grass platforms ----
  const platformDefs = [[-6.3, 2.15, -1.3, 2.05], [6.3, 2.15, -1.3, 2.05]];
  for (const [px, py, pz, r] of platformDefs) {
    addMesh(root, G.cylSmooth, toon('#9a5a31'), px, py - 0.34, pz, r, 0.52, r * 0.94);
    addMesh(root, G.cylSmooth, toon('#5dcb50'), px, py - 0.07, pz, r * 1.025, 0.2, r * 0.965);
    addMesh(root, G.cylSmooth, basic('#7fe16a'), px, py + 0.012, pz, r * 0.97, 0.025, r * 0.915, { cast: false });
    addMesh(root, G.cone6, toon('#744526'), px, py - 1.32, pz, r * 0.8, 1.65, r * 0.74, { rx: Math.PI });
    addMesh(root, G.cylSmooth, basic('#ffd8e8', { transparent: true, opacity: 0.34 }), px, py - 0.12, pz, r * 1.12, 0.24, r * 1.06, { cast: false });
    addFlower(root, px - r * 0.55, py + 0.02, pz + r * 0.3, '#ffffff', 0.85);
    addFlower(root, px + r * 0.4, py + 0.02, pz - r * 0.55, '#ff9ccc', 0.8);
    grassTuft(root, px + r * 0.6, py + 0.02, pz + r * 0.35, 0.9);
  }

  // ---- warp pipe on a far ledge ----
  const pipeG = new THREE.Group();
  const pipeMat = toon('#2bb24a'), pipeDark = toon('#1d8a3b'), pipeLight = toon('#69dc72');
  addMesh(pipeG, G.cylSmooth, pipeMat, 0, 1.3, 0, 0.95, 2.5, 0.95);
  addMesh(pipeG, G.cylSmooth, pipeMat, 0, 2.62, 0, 1.18, 0.52, 1.18);
  addMesh(pipeG, G.torus, pipeLight, 0, 2.9, 0, 1.12, 1.12, 0.8, { rx: Math.PI / 2, cast: false });
  addMesh(pipeG, G.cylSmooth, pipeDark, 0, 2.9, 0, 1.02, 0.04, 1.02, { cast: false });
  addMesh(pipeG, G.sphere, basic('#0d2f1c'), 0, 2.905, 0, 0.94, 0.03, 0.94, { cast: false, receive: false });
  addMesh(pipeG, G.cyl, toon('#9d5b32'), 0, 0.02, 0, 2.25, 0.7, 2.05);
  addMesh(pipeG, G.cylSmooth, toon('#5dcb50'), 0, 0.38, 0, 2.38, 0.22, 2.15);
  addMesh(pipeG, G.cylSmooth, basic('#7fe16a'), 0, 0.5, 0, 2.3, 0.025, 2.08, { cast: false });
  addMesh(pipeG, G.cone6, toon('#7f4a2a'), 0, -1.5, 0, 2.3, 3.4, 2.0, { rx: Math.PI });
  // little piranha bud
  addMesh(pipeG, G.sphere, toon('#ff5b6e'), 0.12, 2.98, 0.15, 0.34, 0.4, 0.34);
  addMesh(pipeG, G.sphere, basic('#ffffff'), 0.2, 3.12, 0.38, 0.1, 0.1, 0.05, { cast: false });
  addMesh(pipeG, G.cone, toon('#3fa34a'), -0.3, 2.92, 0.15, 0.24, 0.6, 0.24, { rz: 0.9 });
  pipeG.position.set(-11.4, 0.3, -6.6); pipeG.scale.setScalar(0.88); root.add(pipeG);

  // ---- floating ? blocks, bricks & coins ----
  const blocks = [];
  const blockDefs = [
    ['brick', -4.9, 5.35, -7.6, 1.08], ['?', -3.55, 5.35, -7.6, 1.08], ['brick', -2.2, 5.35, -7.6, 1.08],
    ['?', -3.55, 6.75, -7.9, 1.08], ['?', 4.9, 5.6, -8.1, 1.0], ['brick', 3.75, 5.6, -8.1, 1.0],
  ];
  blockDefs.forEach(([type, x, y, z, s], i) => {
    makeBlock(root, type, x, y, z, s);
    blocks.push({ obj: root.children[root.children.length - 1], baseY: y, phase: i * 1.3, amp: 0.14 });
  });
  const coins = [];
  [[-1.4, 6.5, -7.7, 1.2], [1.7, 6.2, -7.9, 1.15], [0.2, 7.6, -8.3, 1.1]].forEach(([x, y, z, s], i) => {
    coins.push({ obj: makeCoin(root, x, y, z, s), baseY: y, phase: i * 2.1 });
  });

  const stage = {
    id: 'meadow', name: 'Mushroom Meadow', subtitle: 'Sunny skies, friendly flowers and zero mercy.',
    scene, root, lights, surfaces: [
      { shape: 'ellipse', x: 0, z: 0, rx: RX, rz: RZ, top: 0, kind: 'main' },
      { shape: 'circle', x: -6.3, z: -1.3, r: 2.05, top: 2.15, kind: 'platform' },
      { shape: 'circle', x: 6.3, z: -1.3, r: 2.05, top: 2.15, kind: 'platform' },
    ],
    blast: { x: 16.5, zBack: -13.5, zFront: 13.5, bottom: -6.2, top: 20 },
    spawns: { 2: [[-3.5, 1.1], [3.5, 1.1]], 3: [[-4.3, 1.0], [4.3, 1.0], [0, -1.2]], 4: [[-4.9, 1.2], [4.9, 1.2], [-2.4, -1.0], [2.4, -1.0]] },
    ambient: { colors: ['#ffffff', '#ffe27a', '#ff9fce', '#a5e8ff'], type: 'petal' },
    update(dt, time) {
      for (const c of animated) { c.g.position.x = c.baseX + Math.sin(time * 0.07 + c.baseX * 0.1) * 2.2; }
      for (const b of blocks) b.obj.position.y = b.baseY + Math.sin(time * 1.5 + b.phase) * b.amp;
      for (const c of coins) { c.obj.position.y = c.baseY + Math.sin(time * 1.9 + c.phase) * 0.16; c.obj.rotation.y = time * 2.2 + c.phase; }
      pipeG.rotation.z = Math.sin(time * 1.2) * 0.006;
    },
  };
  return stage;
}

// =====================================================================
// STAGE 2 : BOWSER'S CASTLE
// =====================================================================
function buildCastle() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#33132f', 46, 150);
  addSky(scene, '#10072b', '#551b5e', '#e1533f', new THREE.Vector3(0.15, -0.02, -0.95));
  const lights = addLights(scene, { sky: '#8d7ac9', ground: '#7c2d26', hemi: 1.25, key: '#ffd4a4', key: 2.45, keyPos: [9, 19, 13], rimColor: '#ff6b3a', rim: 1.15, extent: 21 });
  const root = new THREE.Group(); scene.add(root);
  const animated = [], flames = [], embers = [];
  const RX = 8.8, RZ = 6.2;
  const stone = '#514766', stoneDark = '#352c4b', stoneLight = '#6b5e85', rim = '#8f7cab', orange = '#ff8a2a', lava = '#ff5c1e';
  // lava sea
  const lavaMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y); }
      void main(){
        vec2 p = vUv * 9.0; p.x += uTime * 0.13;
        float n = noise(p + vec2(0.0, uTime * 0.05)) * 0.6 + noise(p * 2.1 - vec2(uTime * 0.11, 0.0)) * 0.3 + noise(p * 4.7 + uTime * 0.07) * 0.1;
        vec3 c = mix(vec3(0.78, 0.12, 0.03), vec3(1.0, 0.42, 0.05), smoothstep(0.25, 0.6, n));
        c = mix(c, vec3(1.0, 0.86, 0.32), smoothstep(0.62, 0.85, n));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const lavaSea = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), lavaMat);
  lavaSea.rotation.x = -Math.PI / 2; lavaSea.position.y = -3.9; scene.add(lavaSea);
  addMesh(scene, G.sphere, basic('#ff6b2a', { transparent: true, opacity: 0.16 }), 0, -3.2, 0, 22, 1.2, 16, { cast: false, receive: false });

  // darker clouds
  for (const [x, y, z, s, c] of [[-42, 24, -62, 8, '#4b2454'], [-10, 29, -82, 9, '#5a2c62'], [29, 26, -70, 8.5, '#4f2357'], [52, 18, -55, 6, '#5d2d63'], [-64, 17, -48, 7, '#482052']]) {
    animated.push(addCloud(scene, x, y, z, s, c, 0.2 + (Math.abs(x) % 5) * 0.03));
  }
  // distant jagged mountains / spires
  for (const [x, z, w, h, c] of [[-44, -72, 15, 28, '#2a163e'], [38, -80, 18, 34, '#30173f'], [68, -58, 12, 20, '#261338'], [-70, -55, 13, 22, '#2d163f'], [2, -88, 22, 26, '#241237']]) {
    addMesh(scene, G.cone6, toon(c), x, h / 2 - 8, z, w, h, w, { cast: false, receive: false });
  }
  // floating rocks with lava glow underneath
  for (const [x, y, z, s] of [[-23, 2, -27, 1.3], [24, 5, -31, 1.7], [37, -1, -20, 1.0], [-38, -2, -20, 1.0]]) {
    addMesh(scene, G.cyl, toon(stoneDark), x, y, z, 2.4 * s, 0.7 * s, 1.9 * s, { cast: false, receive: false });
    addMesh(scene, G.cyl, toon(stone), x, y + 0.36 * s, z, 2.45 * s, 0.12 * s, 1.95 * s, { cast: false, receive: false });
    addMesh(scene, G.cone6, toon('#2a1a35'), x, y - 1.9 * s, z, 2.1 * s, 2.9 * s, 1.7 * s, { rx: Math.PI, cast: false, receive: false });
    addMesh(scene, G.sphere, basic('#ff6a2a', { transparent: true, opacity: 0.5 }), x, y - 2.25 * s, z, 1.3 * s, 0.4 * s, 1.0 * s, { cast: false, receive: false });
    addMesh(scene, G.cone, toon('#3b2a4d'), x - 0.9 * s, y + 0.9 * s, z, 0.18 * s, 1.1 * s, 0.18 * s, { cast: false, receive: false });
    addMesh(scene, G.cone, toon('#453257'), x + 0.7 * s, y + 0.75 * s, z, 0.14 * s, 0.8 * s, 0.14 * s, { cast: false, receive: false });
  }

  // ---- main platform ----
  const topMats = [toon('#3d3352'), toon('#57496e'), toon('#241c33')];
  addMesh(root, G.cylSmooth, topMats, 0, -0.16, 0, RX, 0.44, RZ);
  addMesh(root, G.cylSmooth, toon(stoneLight), 0, 0.055, 0, RX * 1.0, 0.06, RZ * 1.0, { cast: false });
  const rimRing = addMesh(root, G.torus, toon(rim), 0, 0.085, 0, RX * 0.992, RZ * 0.992, 0.34, { rx: -Math.PI / 2, cast: false });
  addMesh(root, G.cylSmooth, toon(stoneDark), 0, -0.72, 0, RX * 0.995, 0.62, RZ * 0.995);
  addMesh(root, G.cylSmooth, toon('#2a213b'), 0, -1.1, 0, RX * 0.95, 0.2, RZ * 0.95);
  addMesh(root, G.cone6, toon('#2e233d'), 0, -3.3, 0, RX * 0.88, 4.5, RZ * 0.88, { rx: Math.PI });
  addMesh(root, G.cone6, toon('#3d2c50'), -4.9, -2.4, 1.2, 2.5, 3.5, 2.2, { rx: Math.PI });
  addMesh(root, G.cone6, toon('#2c213b'), 5.1, -2.7, -0.9, 2.7, 3.9, 2.3, { rx: Math.PI });
  // glowing underside cracks
  for (const [x, y, z, sx, sy, rz] of [[-5.6, -1.05, 2.4, 1.4, 0.07, 0.2], [5.2, -1.03, 2.2, 1.1, 0.06, -0.15], [-2.6, -0.95, -4.3, 1.3, 0.06, 0.1], [3.3, -1.02, -4.0, 1.2, 0.06, -0.1]]) {
    addMesh(root, G.box, basic(orange), x, y, z, sx, sy, 0.14, { ry: rz, rz: 0.6, cast: false });
  }
  // stone slabs on top
  const slabs = [[-3.4, 1.9, 2.7, 1.8, 0.12, '#4a3e61'], [3.5, 1.7, 2.6, 1.9, -0.1, '#4c4064'], [-3.2, -1.8, 3.0, 1.9, -0.06, '#493d5f'], [3.2, -1.9, 2.8, 1.8, 0.15, '#463a5c'], [0, 3.6, 3.4, 1.3, 0, '#4f4368'], [0, -3.7, 3.8, 1.15, 0, '#463a5d'], [-6.6, 0, 1.5, 2.5, 0.05, '#403456'], [6.6, 0, 1.5, 2.5, -0.05, '#403456']];
  for (const [x, z, sx, sz, ry, c] of slabs) addMesh(root, G.box, basic(c), x, 0.092, z, sx, 0.03, sz, { ry, cast: false, receive: false });
  // central battle emblem
  const emb = new THREE.Group();
  addMesh(emb, G.torus, toon('#8e79ad'), 0, 0, 0, 2.55, 2.55, 0.55, { rx: Math.PI / 2, cast: false });
  addMesh(emb, G.circle, basic('#332a47', { transparent: true, opacity: 0.78 }), 0, 0.002, 0, 2.3, 2.3, 1, { rx: -Math.PI / 2, cast: false, receive: false });
  addMesh(emb, G.torus, toon('#6f5b8f'), 0, 0.004, 0, 1.7, 1.7, 0.4, { rx: Math.PI / 2, cast: false });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(emb, G.cone, toon('#c7b5e2'), Math.cos(a) * 1.5, 0.012, Math.sin(a) * 1.5, 0.26, 0.8, 0.26, { rz: Math.cos(a) * 1.57, rx: -Math.sin(a) * 1.57, cast: false, receive: false });
  }
  emb.position.y = 0.105; root.add(emb);
  // corner torch pillars (cosmetic, outside fighting lanes)
  for (const [x, z] of [[-7.3, -2.1], [7.3, -2.1]]) {
    addMesh(root, G.cyl, toon(stoneDark), x, 0.55, z, 0.3, 1.0, 0.3);
    addMesh(root, G.box, toon(rim), x, 1.08, z, 0.55, 0.14, 0.55);
    addMesh(root, G.cone, toon('#3a2d4b'), x, 1.35, z, 0.32, 0.5, 0.32);
    const f = makeFlame(root, x, 1.5, z, 0.55);
    flames.push(f);
  }

  // ---- side platforms ----
  const platDefs = [[-6.3, 2.2, -1.3, 2.0], [6.3, 2.2, -1.3, 2.0]];
  for (const [px, py, pz, r] of platDefs) {
    addMesh(root, G.cylSmooth, [toon(stoneDark), toon(stone), toon('#231b31')], px, py - 0.22, pz, r, 0.44, r);
    addMesh(root, G.cylSmooth, toon(stoneLight), px, py + 0.02, pz, r * 0.99, 0.045, r * 0.99, { cast: false });
    addMesh(root, G.torus, toon(rim), px, py + 0.045, pz, r * 0.985, r * 0.985, 0.34, { rx: -Math.PI / 2, cast: false });
    addMesh(root, G.cylSmooth, toon(stoneDark), px, py - 0.56, pz, r * 0.93, 0.28, r * 0.93);
    addMesh(root, G.cone6, toon('#2c213b'), px, py - 1.95, pz, r * 0.86, 2.6, r * 0.86, { rx: Math.PI });
    addMesh(root, G.box, basic(orange), px + 0.25, py - 0.43, pz + r * 0.5, 1.1, 0.065, 0.14, { rx: 0.2, cast: false });
    addMesh(root, G.box, basic('#ffd05a'), px + 0.25, py - 0.46, pz + r * 0.54, 0.6, 0.035, 0.12, { rx: 0.2, cast: false });
  }

  // ---- background castle ----
  const castle = new THREE.Group(); castle.position.set(0, 0, -15.4); scene.add(castle);
  const cMat = toon('#2a2240'), cMat2 = toon('#352b4f'), cMat3 = toon('#41345e'), roofMat = toon('#642650'), roofMat2 = toon('#7c2f55'), warm = basic('#ffb23e'), warmDim = basic('#d77a26'), frameM = toon('#1c152c');
  // walls left/right
  for (const s of [-1, 1]) {
    addMesh(castle, G.box, cMat, s * 10.2, 4.2, 0.8, 7.6, 8.4, 2.6);
    addMesh(castle, G.box, cMat2, s * 10.2, 8.5, 0.8, 7.8, 0.35, 2.9);
    for (let i = 0; i < 6; i++) addMesh(castle, G.box, cMat, s * (6.9 + i * 1.35), 9.05, 0.8, 0.8, 0.9, 2.6);
    // wall windows
    for (let i = 0; i < 2; i++) {
      const wx = s * (8.6 + i * 3.0), wy = 5.0;
      addMesh(castle, G.box, frameM, wx, wy, 2.16, 0.9, 1.7, 0.12, { cast: false });
      addMesh(castle, G.box, i % 2 ? warm : warmDim, wx, wy, 2.2, 0.58, 1.25, 0.08, { cast: false });
      addMesh(castle, G.cone, frameM, wx, wy + 0.92, 2.17, 0.56, 0.4, 0.08, { cast: false });
    }
  }
  // main keep
  addMesh(castle, G.box, cMat, 0, 5.4, 0.4, 7.2, 10.8, 3.4);
  addMesh(castle, G.box, cMat2, 0, 10.95, 0.4, 7.5, 0.4, 3.7);
  for (let i = 0; i < 6; i++) addMesh(castle, G.box, cMat, -3.0 + i * 1.2, 11.6, 0.4, 0.75, 1.0, 3.6);
  // gate
  addMesh(castle, G.box, frameM, 0, 2.9, 2.13, 3.5, 5.8, 0.32, { cast: false });
  addMesh(castle, G.box, basic('#140e22'), 0, 2.65, 2.3, 2.65, 5.1, 0.12, { cast: false });
  addMesh(castle, G.sphere, basic('#140e22'), 0, 5.25, 2.25, 1.34, 1.2, 0.08, { cast: false });
  addMesh(castle, G.box, toon('#5c4b7a'), 0, 5.0, 2.0, 3.2, 0.35, 0.5);
  for (const s of [-1, 1]) {
    addMesh(castle, G.box, cMat3, s * 1.95, 2.95, 2.25, 0.75, 6.0, 0.85);
    addMesh(castle, G.box, cMat2, s * 1.95, 6.05, 2.25, 0.95, 0.3, 1.0);
    // glowing slit windows above
    addMesh(castle, G.box, frameM, s * 2.3, 8.4, 2.15, 0.95, 2.2, 0.12, { cast: false });
    addMesh(castle, G.box, warm, s * 2.3, 8.35, 2.2, 0.58, 1.65, 0.08, { cast: false });
    addMesh(castle, G.cone, frameM, s * 2.3, 9.6, 2.15, 0.56, 0.45, 0.08, { cast: false });
  }
  // Bowser shell emblem above the gate
  const emblem = new THREE.Group(); emblem.position.set(0, 7.65, 2.36); castle.add(emblem);
  addMesh(emblem, G.cyl, toon('#2e8d3d'), 0, 0, 0, 1.05, 0.26, 1.05, { rx: Math.PI / 2 });
  addMesh(emblem, G.torus, toon('#f4e6c5'), 0, 0, 0.14, 1.02, 1.02, 0.55, {});
  addMesh(emblem, G.cyl, toon('#1c6a2f'), 0, 0, 0.17, 0.64, 0.16, 0.64, { rx: Math.PI / 2, cast: false });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    addMesh(emblem, G.cone, toon('#fff0c9'), Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0.12, 0.23, 0.55, 0.23, { rz: -a + Math.PI / 2, cast: false });
  }
  // central tall tower
  addMesh(castle, G.box, cMat2, 0, 14.2, -0.4, 4.5, 6.2, 3.6);
  addMesh(castle, G.box, cMat3, 0, 17.35, -0.4, 4.9, 0.38, 4.0);
  for (let i = 0; i < 4; i++) addMesh(castle, G.box, cMat2, -1.8 + i * 1.2, 17.95, -0.4, 0.7, 0.95, 3.9);
  addMesh(castle, G.cone6, roofMat, 0, 21.4, -0.4, 3.15, 6.2, 3.15);
  addMesh(castle, G.cone6, roofMat2, 0, 25.2, -0.4, 0.9, 1.8, 0.9);
  for (const s of [-1, 1]) addMesh(castle, G.cyl, toon('#d8c7a2'), s * 2.1, 19.7, 1.3, 0.12, 2.2, 0.12, { rz: s * 0.1 });
  addMesh(castle, G.box, frameM, 0, 15.0, 1.45, 1.15, 2.4, 0.12, { cast: false });
  addMesh(castle, G.box, warm, 0, 14.9, 1.5, 0.72, 1.8, 0.08, { cast: false });
  addMesh(castle, G.cone, frameM, 0, 16.38, 1.45, 0.7, 0.55, 0.1, { cast: false });
  // side towers
  for (const s of [-1, 1]) {
    const tx = s * 5.4, tz = 0.1;
    addMesh(castle, G.cylSmooth, cMat2, tx, 9.2, tz, 1.85, 12.0, 1.85);
    addMesh(castle, G.cylSmooth, cMat3, tx, 15.25, tz, 2.15, 0.42, 2.15);
    addMesh(castle, G.cone6, roofMat, tx, 18.4, tz, 2.5, 6.0, 2.5);
    addMesh(castle, G.box, frameM, tx, 12.4, tz + 1.82, 0.82, 1.85, 0.1, { cast: false });
    addMesh(castle, G.box, warm, tx, 12.35, tz + 1.86, 0.5, 1.35, 0.07, { cast: false });
    addMesh(castle, G.box, frameM, tx, 8.2, tz + 1.82, 0.8, 1.4, 0.1, { cast: false });
    addMesh(castle, G.box, warmDim, tx, 8.2, tz + 1.86, 0.5, 1.0, 0.07, { cast: false });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI;
      addMesh(castle, G.cyl, toon('#d8c7a2'), tx - 1.7, 19.2 + i * 0.55, tz + 0.3, 0.08, 1.5, 0.08, { rz: 0.9 + Math.cos(a) * 0.15 });
    }
  }
  // hanging chains from upper corners
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const yy = 16.0 - i * 0.78;
      addMesh(castle, G.torus, toon('#7d7591'), s * (8.8 - i * 0.16), yy, -7.6 + i * 0.42, 0.35, 0.56, 1.7, { rx: Math.PI / 2, ry: i % 2 ? Math.PI / 2 : 0, cast: false, receive: false });
    }
  }
  // gate torches
  for (const s of [-1, 1]) {
    addMesh(castle, G.cyl, toon('#1a1428'), s * 3.4, 4.1, 2.25, 0.14, 2.9, 0.14);
    addMesh(castle, G.cone, toon('#2a2039'), s * 3.4, 5.75, 2.25, 0.42, 0.45, 0.42);
    flames.push(makeFlame(castle, s * 3.4, 5.95, 2.25, 0.95));
    const pl = new THREE.PointLight('#ff7a2a', 55, 22, 2.0); pl.position.set(s * 3.4, 6.2, 3.2); castle.add(pl);
  }
  const lavaLight = new THREE.PointLight('#ff5a22', 40, 30, 1.8); lavaLight.position.set(0, -1.8, 5); scene.add(lavaLight);
  // floating ember sparks motion data
  for (let i = 0; i < 26; i++) embers.push({ phase: Math.random() * 10, x: (Math.random() - 0.5) * 26, y: Math.random() * 12, z: (Math.random() - 0.5) * 12 - 2, speed: 0.4 + Math.random() * 0.6, size: 0.05 + Math.random() * 0.06 });

  const stage = {
    id: 'castle', name: "Bowser's Castle", subtitle: 'Lava below, spikes above, no place to hide.',
    scene, root, lights, surfaces: [
      { shape: 'ellipse', x: 0, z: 0, rx: RX, rz: RZ, top: 0.14, kind: 'main' },
      { shape: 'circle', x: -6.3, z: -1.3, r: 2.0, top: 2.2, kind: 'platform' },
      { shape: 'circle', x: 6.3, z: -1.3, r: 2.0, top: 2.2, kind: 'platform' },
    ],
    blast: { x: 16.5, zBack: -13.5, zFront: 13.5, bottom: -6.2, top: 22 },
    spawns: { 2: [[-3.5, 1.1], [3.5, 1.1]], 3: [[-4.3, 1.0], [4.3, 1.0], [0, -1.2]], 4: [[-4.9, 1.2], [4.9, 1.2], [-2.4, -1.0], [2.4, -1.0]] },
    ambient: { colors: ['#ffb347', '#ff6a2a', '#ffe27a'], type: 'ember' },
    update(dt, time) {
      lavaMat.uniforms.uTime.value = time;
      for (const c of animated) c.g.position.x = c.baseX + Math.sin(time * 0.08 + c.baseX * 0.07) * 2.0;
      flames.forEach((f, i) => {
        f.scale.set(1 + Math.sin(time * 17 + i * 2) * 0.12, 1 + Math.sin(time * 23 + i) * 0.22, 1 + Math.cos(time * 19 + i) * 0.12);
        f.rotation.y = time * 2 + i;
      });
      emb.rotation.z = Math.sin(time * 0.7) * 0.03;
    },
  };
  return stage;
}

function makeFlame(parent, x, y, z, s = 1) {
  const g = new THREE.Group();
  addMesh(g, G.cone, basic('#ff7a28'), 0, 0.18 * s, 0, 0.28 * s, 0.65 * s, 0.28 * s, { cast: false, receive: false });
  addMesh(g, G.cone, basic('#ffb347'), 0.06 * s, 0.25 * s, 0.05, 0.19 * s, 0.52 * s, 0.19 * s, { rx: 0.15, rz: -0.25, cast: false, receive: false });
  addMesh(g, G.sphere, basic('#fff0a8'), 0, 0.03 * s, 0, 0.25 * s, 0.3 * s, 0.25 * s, { cast: false, receive: false });
  g.position.set(x, y, z); parent.add(g); return g;
}

// =====================================================================
// STAGE 3 : RAINBOW SKY
// =====================================================================
function starGeo(points = 5, inner = 0.45) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 1 : inner, a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}
const STAR_GEO = starGeo();

function buildSky() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#dbb7ff', 55, 170);
  addSky(scene, '#2f5cff', '#b686ff', '#ffd3ec', new THREE.Vector3(0.45, 0.32, -0.82));
  const lights = addLights(scene, { sky: '#eef2ff', ground: '#ffc1e8', hemi: 1.45, key: '#fff6e4', key: 2.15, keyPos: [7, 20, 13], rimColor: '#ffb4ed', rim: 1.05, extent: 20 });
  const root = new THREE.Group(); scene.add(root);
  const RX = 8.7, RZ = 6.2;
  const animated = [], twinkles = [];
  const cloudMat = toon('#ffffff', { emissive: '#756aa8', emissiveIntensity: 0.28 });
  const cloudMat2 = toon('#ffe7fa', { emissive: '#7d64a8', emissiveIntensity: 0.25 });
  const cloudMat3 = toon('#dff3ff', { emissive: '#6a6fae', emissiveIntensity: 0.25 });

  // glowing sun & soft rays
  addMesh(scene, G.sphere, basic('#fff2b8'), 34, 33, -88, 7.5, 7.5, 7.5, { cast: false, receive: false });
  addMesh(scene, G.sphere, basic('#fff2b8', { transparent: true, opacity: 0.22 }), 34, 33, -88, 14, 14, 14, { cast: false, receive: false });
  // rainbow arcs
  const rbCols = ['#ff5c6c', '#ff9b42', '#ffe15a', '#6ee06f', '#55b7ff', '#9b7bff'];
  rbCols.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(24.5 - i * 1.25, 0.68, 10, 80, Math.PI), basic(c, { transparent: true, opacity: 0.86 }));
    m.position.set(0, -4.5, -36 - i * 0.15); m.scale.y = 0.92; m.castShadow = false; scene.add(m);
  });
  // stars field
  const starCols = ['#ffffff', '#fff3a8', '#ffc7ef', '#b8e8ff', '#d8c6ff'];
  for (let i = 0; i < 54; i++) {
    const x = (Math.random() - 0.5) * 130, y = 5 + Math.random() * 38, z = -28 - Math.random() * 75;
    const s = 0.22 + Math.random() * 0.44;
    const m = addMesh(scene, G.octa, basic(starCols[i % 5], { transparent: true, opacity: 0.95 }), x, y, z, s, s, s, { cast: false, receive: false });
    twinkles.push({ m, base: s, phase: Math.random() * 8, speed: 1.2 + Math.random() * 2 });
  }
  // drifting clouds, some pink and lavender
  const cloudDefs = [[-42, 15, -49, 6.6, '#ffffff'], [-17, 25, -66, 8.0, '#ffe9fb'], [17, 20, -57, 6.5, '#ffffff'], [40, 27, -70, 8.8, '#fff0fc'], [57, 11, -45, 5.8, '#e8dcff'], [-62, 9, -43, 6.2, '#ffffff'], [27, 9, -39, 4.0, '#ffe4f8'], [-29, 11, -41, 4.4, '#e4f4ff'], [-4, 32, -86, 9, '#ffffff'], [68, 35, -88, 10, '#ffe8fb']];
  for (const [x, y, z, s, c] of cloudDefs) animated.push(addCloud(scene, x, y, z, s, c, 0.38 + (Math.abs(x) % 4) * 0.09));
  // floating cloud islands
  for (const [x, y, z, s, c] of [[-24, 3, -27, 1.15, cloudMat], [23, 7, -30, 1.45, cloudMat2], [38, 0, -21, 1.0, cloudMat3], [-39, -1, -21, 1.0, cloudMat2]]) {
    const g = new THREE.Group();
    addMesh(g, G.sphere, c, 0, 0, 0, 3.2 * s, 0.8 * s, 2.4 * s, { cast: false, receive: false });
    addMesh(g, G.sphere, c, -1.8 * s, -0.4 * s, 0, 2.0 * s, 0.8 * s, 1.8 * s, { cast: false, receive: false });
    addMesh(g, G.sphere, c, 1.9 * s, -0.45 * s, 0, 2.2 * s, 0.85 * s, 1.7 * s, { cast: false, receive: false });
    addMesh(g, G.sphere, c, 0.4 * s, -0.85 * s, 0.2 * s, 2.3 * s, 0.75 * s, 1.7 * s, { cast: false, receive: false });
    addMesh(g, G.cone, basic('#ffe36b'), 0.3 * s, 1.2 * s, 0, 0.6 * s, 1.2 * s, 0.6 * s, { cast: false, receive: false });
    addMesh(g, G.sphere, basic('#fff4b8'), 0.3 * s, 1.85 * s, 0, 0.4 * s, 0.4 * s, 0.4 * s, { cast: false, receive: false });
    g.position.set(x, y, z); scene.add(g);
  }

  // ---- cloud main platform ----
  addMesh(root, G.cylSmooth, [toon('#e6c9ff'), basic('#c9efff'), toon('#bba6e8')], 0, -0.14, 0, RX, 0.34, RZ);
  addMesh(root, G.cylSmooth, basic('#d5f2ff'), 0, 0.05, 0, RX * 0.99, 0.07, RZ * 0.99, { cast: false });
  const ring = addMesh(root, G.torus, basic('#ffffff'), 0, 0.06, 0, RX * 0.99, RZ * 0.99, 0.5, { rx: -Math.PI / 2, cast: false, receive: false });
  // pastel top patches
  const patches = [[-3.8, 1.6, 2.5, 1.5, '#c3b2ff', .45], [3.6, 1.8, 2.5, 1.5, '#ffd1ee', .5], [-2.8, -2.6, 2.4, 1.4, '#ffd8f0', .4], [3.4, -2.4, 2.6, 1.5, '#b9ebff', .45], [0.2, 0.4, 3.0, 2.0, '#fff1c4', .32], [-6.0, -0.6, 1.4, 1.0, '#ffc7ee', .38], [6.0, -0.4, 1.4, 1.0, '#c7b2ff', .38]];
  for (const [x, z, sx, sz, c, o] of patches) addMesh(root, G.circle, basic(c, { transparent: true, opacity: o }), x, 0.095, z, sx, sz, 1, { rx: -Math.PI / 2, cast: false, receive: false });
  // cloud puffs around the rim and beneath
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.1;
    const x = Math.cos(a) * RX * 1.025, z = Math.sin(a) * RZ * 1.025;
    const mat = i % 3 === 0 ? cloudMat2 : i % 3 === 1 ? cloudMat : cloudMat3;
    const s = 1.15 + (i % 4) * 0.14;
    addMesh(root, G.sphere, mat, x, -0.2 - (i % 2) * 0.22, z, 0.95 * s, 0.62 * s, 0.82 * s);
  }
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + 0.25, r = i % 2 ? 0.35 : 0.62;
    addMesh(root, G.sphere, i % 3 === 0 ? cloudMat2 : cloudMat, Math.cos(a) * RX * r, -1.05 - (i % 3) * 0.32, Math.sin(a) * RZ * r, 1.9 + (i % 3) * 0.35, 1.15, 1.55);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.5, r = i % 2 ? 0.3 : 0.52;
    addMesh(root, G.sphere, i % 2 ? cloudMat3 : cloudMat2, Math.cos(a) * RX * r, -1.95 - (i % 2) * 0.25, Math.sin(a) * RZ * r, 1.65, 1.1, 1.4);
  }
  addMesh(root, G.cone6, basic('#d8b9ff'), 0, -3.7, 0, 3.1, 2.6, 2.6, { rx: Math.PI, cast: false });
  // star decals on top
  const starDecals = [[-5.2, 2.2, 0.48, '#ffe36b', 0.3, .85], [5.3, 2.0, 0.42, '#ff9fd4', -0.2, .8], [-4.5, -2.6, 0.4, '#9fe8ff', 0.4, .8], [4.6, -2.7, 0.46, '#ffe36b', -0.35, .85], [0.6, -0.1, 0.36, '#ffffff', 0.15, .75], [-1.6, 3.0, 0.3, '#ffd1ee', 0.2, .8], [2.0, 2.9, 0.34, '#c9b3ff', -0.25, .8], [-6.5, -0.7, 0.3, '#ffe36b', 0.5, .8], [6.4, -0.8, 0.32, '#ffffff', -0.4, .8]];
  for (const [x, z, s, c, ry, o] of starDecals) addMesh(root, STAR_GEO, basic(c, { transparent: true, opacity: o }), x, 0.1, z, s, s, s, { rx: -Math.PI / 2, rz: ry, cast: false, receive: false });

  // ---- cloud platforms ----
  const platDefs = [[-6.3, 2.2, -1.3, 2.0], [6.3, 2.2, -1.3, 2.0], [0, 4.25, -3.85, 1.8]];
  for (const [px, py, pz, r] of platDefs) {
    addMesh(root, G.cylSmooth, [toon('#e4c6ff'), basic(py > 3 ? '#ffe9f8' : '#d2f1ff'), toon('#bca7e8')], px, py - 0.18, pz, r, 0.36, r);
    addMesh(root, G.cylSmooth, basic('#ffffff'), px, py + 0.035, pz, r * 0.985, 0.055, r * 0.985, { cast: false });
    addMesh(root, G.torus, basic('#ffffff'), px, py + 0.04, pz, r * 1.0, r * 1.0, 0.5, { rx: -Math.PI / 2, cast: false, receive: false });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      addMesh(root, G.sphere, i % 2 ? cloudMat2 : cloudMat, px + Math.cos(a) * r * 1.0, py - 0.24, pz + Math.sin(a) * r * 1.0, 0.82, 0.58, 0.78);
    }
    addMesh(root, G.sphere, cloudMat, px, py - 0.86, pz, r * 0.8, 0.65, r * 0.76);
    addMesh(root, G.sphere, cloudMat2, px - r * 0.32, py - 1.26, pz + 0.1, r * 0.52, 0.52, r * 0.5);
    addMesh(root, G.sphere, cloudMat3, px + r * 0.34, py - 1.36, pz - 0.1, r * 0.56, 0.5, r * 0.5);
    addMesh(root, STAR_GEO, basic('#ffe36b'), px - r * 0.45, py + 0.075, pz + r * 0.2, 0.32, 0.32, 0.32, { rx: -Math.PI / 2, rz: 0.3, cast: false, receive: false });
    // hanging little golden star
    addMesh(root, G.cyl, basic('#ffe9a8'), px + r * 0.2, py - 1.9, pz, 0.025, 0.9, 0.025, { cast: false, receive: false });
    addMesh(root, STAR_GEO, basic('#ffd95a'), px + r * 0.2, py - 2.45, pz + 0.05, 0.28, 0.28, 0.28, { cast: false, receive: false });
  }

  const stage = {
    id: 'sky', name: 'Rainbow Sky', subtitle: 'Fight above the clouds on a bed of stardust.',
    scene, root, lights, surfaces: [
      { shape: 'ellipse', x: 0, z: 0, rx: RX, rz: RZ, top: 0.09, kind: 'main' },
      { shape: 'circle', x: -6.3, z: -1.3, r: 2.0, top: 2.2, kind: 'platform' },
      { shape: 'circle', x: 6.3, z: -1.3, r: 2.0, top: 2.2, kind: 'platform' },
      { shape: 'circle', x: 0, z: -3.85, r: 1.8, top: 4.25, kind: 'platform' },
    ],
    blast: { x: 16.5, zBack: -13.5, zFront: 13.5, bottom: -6.2, top: 22 },
    spawns: { 2: [[-3.5, 1.1], [3.5, 1.1]], 3: [[-4.3, 1.0], [4.3, 1.0], [0, -1.0]], 4: [[-4.9, 1.2], [4.9, 1.2], [-2.4, -1.0], [2.4, -1.0]] },
    ambient: { colors: ['#ffffff', '#ffe27a', '#ffb1e6', '#b8ccff'], type: 'star' },
    update(dt, time) {
      for (const c of animated) c.g.position.x = c.baseX + Math.sin(time * 0.075 + c.baseX * 0.08) * 2.4;
      for (const tw of twinkles) { const k = 0.65 + 0.35 * Math.sin(time * tw.speed + tw.phase); tw.m.scale.setScalar(tw.base * k); tw.m.rotation.y = time * 0.6 + tw.phase; }
      embRot(time);
    },
  };
  return stage;
}
function embRot() {}

export const STAGES = [
  { id: 'meadow', name: 'Mushroom Meadow', icon: '🍄', desc: 'Bright and bouncy', accent: '#5fd35d', build: buildMeadow },
  { id: 'castle', name: "Bowser's Castle", icon: '🏰', desc: 'Lava & danger', accent: '#ff7a3d', build: buildCastle },
  { id: 'sky', name: 'Rainbow Sky', icon: '🌈', desc: 'Cloud-top dream', accent: '#c48bff', build: buildSky },
];
export const STAGE_MAP = Object.fromEntries(STAGES.map(s => [s.id, s]));
export function buildStage(id) {
  const def = STAGE_MAP[id] || STAGES[0];
  return def.build();
}
export function disposeObject(root) {
  root.traverse(o => {
    if (o.geometry && !Object.values(G).includes(o.geometry) && o.geometry !== STAR_GEO) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m === undefined) continue;
        if (m.map && m.map.isCanvasTexture) m.map.dispose();
        if (m.uniforms) { /* shader material */ }
        m.dispose();
      }
    }
  });
}
