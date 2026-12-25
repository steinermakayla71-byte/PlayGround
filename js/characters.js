import * as THREE from '../vendor/three.module.min.js';

// ---------- shared toon helpers ----------
const gradientData = new Uint8Array([70, 120, 185, 255]);
const gradientMap = new THREE.DataTexture(gradientData, 4, 1, THREE.RedFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;

const UNIT = {
  sphere: new THREE.SphereGeometry(1, 18, 12),
  half: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  cone: new THREE.ConeGeometry(1, 1, 18),
  torus: new THREE.TorusGeometry(1, 0.22, 8, 20),
};

function makeMatCache() {
  const cache = new Map();
  return (color, opts = {}) => {
    const key = color + JSON.stringify(opts);
    if (cache.has(key)) return cache.get(key);
    let m;
    if (opts.basic) {
      m = new THREE.MeshBasicMaterial({ color, transparent: !!opts.opacity, opacity: opts.opacity ?? 1 });
    } else if (opts.standard) {
      m = new THREE.MeshStandardMaterial({
        color, roughness: opts.roughness ?? 0.55, metalness: opts.metalness ?? 0.05,
        emissive: opts.emissive ?? '#000000', emissiveIntensity: opts.emissiveIntensity ?? 0,
        transparent: !!opts.opacity, opacity: opts.opacity ?? 1,
      });
    } else {
      m = new THREE.MeshToonMaterial({
        color, gradientMap, emissive: opts.emissive ?? '#000000',
        emissiveIntensity: opts.emissiveIntensity ?? 0,
        transparent: !!opts.opacity, opacity: opts.opacity ?? 1,
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      });
    }
    cache.set(key, m);
    return m;
  };
}

function builder() {
  const matCache = makeMatCache();
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);
  const materials = [];
  const M = (color, opts) => {
    const m = matCache(color, opts);
    if (!materials.includes(m)) materials.push(m);
    return m;
  };
  const add = (parent, geo, color, x, y, z, sx = 1, sy = sx, sz = sx, opts = {}) => {
    const mopts = { basic: opts.basic, opacity: opts.opacity, standard: opts.standard, roughness: opts.roughness, metalness: opts.metalness, emissive: opts.emissive, emissiveIntensity: opts.emissiveIntensity, doubleSide: opts.doubleSide };
    const mesh = new THREE.Mesh(geo, M(color, mopts));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.rz) mesh.rotation.z = opts.rz;
    mesh.castShadow = opts.noShadow ? false : true;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  };
  const blob = (p, c, x, y, z, sx, sy = sx, sz = sx, o = {}) => add(p, UNIT.sphere, c, x, y, z, sx, sy, sz, o);
  const box = (p, c, x, y, z, sx, sy, sz, o = {}) => add(p, UNIT.box, c, x, y, z, sx, sy, sz, o);
  const cyl = (p, c, x, y, z, sx, sy, sz = sx, o = {}) => add(p, UNIT.cyl, c, x, y, z, sx, sy, sz, o);
  const cone = (p, c, x, y, z, sx, sy, sz = sx, o = {}) => add(p, UNIT.cone, c, x, y, z, sx, sy, sz, o);
  const torus = (p, c, x, y, z, sx, sy, sz = sx, o = {}) => add(p, UNIT.torus, c, x, y, z, sx, sy, sz, o);
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const eyes = (parent, x, y, z, sx = 0.09, sy = 0.13, iris = '#2563c9', dz = 0.05) => {
    for (const s of [-1, 1]) {
      blob(parent, '#ffffff', s * x, y, z, sx, sy, 0.06, { noShadow: true });
      blob(parent, iris, s * x, y - sy * 0.05, z + dz, sx * 0.56, sy * 0.68, 0.035, { basic: true, noShadow: true });
      blob(parent, '#101828', s * x, y - sy * 0.05, z + dz + 0.018, sx * 0.3, sy * 0.42, 0.025, { basic: true, noShadow: true });
      blob(parent, '#ffffff', s * x + 0.03, y + sy * 0.22, z + dz + 0.04, sx * 0.2, sy * 0.22, 0.02, { basic: true, noShadow: true });
    }
  };
  return { root, inner, materials, M, add, blob, box, cyl, cone, torus, group, eyes };
}

function baseRig(b, extra = {}) {
  return {
    root: b.root, inner: b.inner, materials: b.materials,
    height: 2.1, midY: 1.15,
    rest: { armLz: -0.22, armRz: 0.22 },
    ...extra,
  };
}

// ---------- MARIO ----------
function buildMario() {
  const b = builder();
  const { inner, blob, box, half, add, UNIT: U } = { ...b, UNIT };
  const red = '#e8322a', blue = '#2559b8', skin = '#ffc79a', brown = '#6e3d1e', dark = '#2c1c14';
  const body = b.group(inner, 0, 0, 0);
  const legL = b.group(inner, -0.19, 0.64, 0), legR = b.group(inner, 0.19, 0.64, 0);
  for (const [leg, s] of [[legL, -1], [legR, 1]]) {
    blob(leg, blue, 0, -0.22, 0, 0.15, 0.27, 0.16);
    blob(leg, brown, 0, -0.5, 0.08, 0.2, 0.125, 0.31);
    blob(leg, '#40230f', 0, -0.57, 0.1, 0.2, 0.05, 0.31);
  }
  blob(body, red, 0, 1.02, 0, 0.37, 0.35, 0.28);
  blob(body, blue, 0, 0.87, 0.075, 0.345, 0.33, 0.29);
  box(body, blue, 0, 1.06, 0.235, 0.31, 0.25, 0.08);
  for (const s of [-1, 1]) {
    box(body, blue, s * 0.16, 1.22, 0.19, 0.065, 0.27, 0.055, { rz: s * 0.16 });
    blob(body, '#ffd23f', s * 0.13, 1.06, 0.3, 0.052, 0.052, 0.035, { noShadow: true });
  }
  const armL = b.group(body, -0.38, 1.2, 0), armR = b.group(body, 0.38, 1.2, 0);
  for (const arm of [armL, armR]) {
    blob(arm, red, 0, -0.13, 0, 0.11, 0.19, 0.11);
    blob(arm, '#ffffff', 0, -0.35, 0.01, 0.135, 0.14, 0.135);
  }
  const head = b.group(body, 0, 1.36, 0);
  blob(head, skin, 0, 0.27, 0, 0.34, 0.33, 0.31);
  blob(head, skin, 0, 0.22, 0.33, 0.155, 0.135, 0.15);
  for (const s of [-1, 1]) {
    blob(head, skin, s * 0.33, 0.25, 0, 0.09, 0.11, 0.08);
    blob(head, dark, s * 0.29, 0.27, 0.12, 0.06, 0.16, 0.1);
    // mustache
    for (let i = 0; i < 3; i++) blob(head, dark, s * (0.055 + i * 0.065), 0.135 - i * 0.012, 0.315 - i * 0.025, 0.09, 0.055, 0.055, { rz: s * 0.18 });
    box(head, dark, s * 0.125, 0.45, 0.292, 0.14, 0.04, 0.045, { rz: s * 0.15 });
  }
  b.eyes(head, 0.125, 0.335, 0.275, 0.095, 0.13, '#2563c9', 0.048);
  // cap
  add(head, UNIT.half, red, 0, 0.5, -0.01, 0.39, 0.27, 0.37);
  blob(head, red, 0, 0.515, 0.27, 0.29, 0.065, 0.23, { rx: 0.1 });
  blob(head, '#ffffff', 0, 0.66, 0.3, 0.105, 0.11, 0.045, { rx: -0.25, noShadow: true });
  box(head, red, -0.052, 0.66, 0.345, 0.032, 0.105, 0.02, { rz: 0.3, noShadow: true });
  box(head, red, 0.052, 0.66, 0.345, 0.032, 0.105, 0.02, { rz: -0.3, noShadow: true });
  box(head, red, 0, 0.69, 0.345, 0.035, 0.055, 0.02, { rz: 0.55, noShadow: true });
  box(head, red, 0, 0.63, 0.345, 0.035, 0.055, 0.02, { rz: -0.55, noShadow: true });
  return baseRig(b, { body, head, armL, armR, legL, legR, height: 2.14, midY: 1.2, rest: { armLz: -0.24, armRz: 0.24 } });
}

// ---------- LUIGI ----------
function buildLuigi() {
  const b = builder();
  const { inner, blob, box, add, UNIT } = { ...b, UNIT };
  const green = '#2fb344', blue = '#2c4d9e', skin = '#ffc79a', brown = '#6e3d1e', dark = '#261811';
  const body = b.group(inner, 0, 0, 0);
  const legL = b.group(inner, -0.18, 0.74, 0), legR = b.group(inner, 0.18, 0.74, 0);
  for (const leg of [legL, legR]) {
    blob(leg, blue, 0, -0.26, 0, 0.135, 0.34, 0.145);
    blob(leg, brown, 0, -0.62, 0.08, 0.19, 0.12, 0.3);
  }
  blob(body, green, 0, 1.13, 0, 0.34, 0.39, 0.25);
  blob(body, blue, 0, 0.95, 0.07, 0.33, 0.36, 0.27);
  box(body, blue, 0, 1.17, 0.215, 0.3, 0.27, 0.075);
  for (const s of [-1, 1]) {
    box(body, blue, s * 0.155, 1.34, 0.17, 0.06, 0.31, 0.05, { rz: s * 0.15 });
    blob(body, '#ffd23f', s * 0.125, 1.16, 0.275, 0.05, 0.05, 0.035, { noShadow: true });
  }
  const armL = b.group(body, -0.35, 1.36, 0), armR = b.group(body, 0.35, 1.36, 0);
  for (const arm of [armL, armR]) {
    blob(arm, green, 0, -0.17, 0, 0.1, 0.23, 0.1);
    blob(arm, '#ffffff', 0, -0.44, 0.01, 0.13, 0.14, 0.13);
  }
  const head = b.group(body, 0, 1.56, 0);
  blob(head, skin, 0, 0.28, 0, 0.315, 0.35, 0.3);
  blob(head, skin, 0, 0.22, 0.36, 0.17, 0.13, 0.2);
  for (const s of [-1, 1]) {
    blob(head, skin, s * 0.31, 0.26, -0.01, 0.085, 0.12, 0.08);
    blob(head, dark, s * 0.275, 0.22, 0.1, 0.055, 0.2, 0.1);
    for (let i = 0; i < 3; i++) blob(head, dark, s * (0.05 + i * 0.058), 0.115 - i * 0.012, 0.36 - i * 0.025, 0.075, 0.04, 0.05, { rz: s * 0.15 });
    box(head, dark, s * 0.115, 0.47, 0.285, 0.13, 0.038, 0.04, { rz: s * 0.12 });
  }
  b.eyes(head, 0.115, 0.35, 0.27, 0.085, 0.14, '#2b7a3e', 0.048);
  add(head, UNIT.half, green, 0, 0.52, -0.01, 0.365, 0.29, 0.35);
  blob(head, green, 0, 0.54, 0.27, 0.27, 0.06, 0.23, { rx: 0.1 });
  blob(head, '#ffffff', 0, 0.7, 0.29, 0.105, 0.11, 0.04, { rx: -0.25, noShadow: true });
  add(head, UNIT.box, green, 0, 0.675, 0.33, 0.03, 0.1, 0.02, { noShadow: true });
  box(head, green, 0.03, 0.63, 0.33, 0.075, 0.03, 0.02, { noShadow: true });
  return baseRig(b, { body, head, armL, armR, legL, legR, height: 2.36, midY: 1.34, rest: { armLz: -0.22, armRz: 0.22 } });
}

// ---------- PEACH ----------
function buildPeach() {
  const b = builder();
  const { inner, blob, box, add, cyl, torus, UNIT } = { ...b, UNIT };
  const pink = '#ff86bd', hot = '#e9559d', light = '#ffc2dd', skin = '#ffd3b0', gold = '#ffd23f', blue = '#32a7ff';
  const body = b.group(inner, 0, 0, 0);
  const legL = b.group(inner, -0.18, 0.38, 0), legR = b.group(inner, 0.18, 0.38, 0);
  for (const leg of [legL, legR]) {
    blob(leg, '#ffffff', 0, -0.2, 0, 0.1, 0.18, 0.1);
    blob(leg, hot, 0, -0.32, 0.06, 0.14, 0.085, 0.22);
  }
  const dress = b.group(body, 0, 0, 0);
  // bell skirt
  add(dress, UNIT.cyl, pink, 0, 0.58, 0, 0.66, 0.84, 0.62);
  blob(dress, pink, 0, 0.97, 0, 0.4, 0.26, 0.36);
  blob(dress, light, 0, 0.38, 0.28, 0.34, 0.2, 0.28);
  torus(dress, hot, 0, 0.17, 0, 0.63, 0.5, 0.6, { rx: Math.PI / 2, noShadow: true });
  for (const s of [-1, 1]) blob(dress, light, s * 0.44, 0.7, 0.18, 0.19, 0.3, 0.2, { rz: s * 0.4 });
  torus(dress, hot, 0, 1.0, 0, 0.3, 0.3, 0.27, { rx: Math.PI / 2, noShadow: true });
  blob(body, pink, 0, 1.16, 0, 0.27, 0.28, 0.21);
  blob(body, skin, 0, 1.34, 0.05, 0.2, 0.13, 0.16);
  blob(body, light, 0, 1.24, 0.14, 0.27, 0.12, 0.14, { ry: 0 });
  blob(body, blue, 0, 1.3, 0.215, 0.07, 0.075, 0.04, { basic: false, noShadow: true });
  blob(body, gold, 0, 1.3, 0.2, 0.1, 0.105, 0.035, { noShadow: true });
  const armL = b.group(body, -0.3, 1.3, 0), armR = b.group(body, 0.3, 1.3, 0);
  for (const arm of [armL, armR]) {
    blob(arm, pink, 0, -0.02, 0, 0.135, 0.12, 0.13);
    blob(arm, skin, 0, -0.16, 0, 0.07, 0.15, 0.07);
    blob(arm, '#ffffff', 0, -0.33, 0, 0.105, 0.16, 0.1);
    torus(arm, hot, 0, -0.25, 0, 0.09, 0.09, 0.09, { rx: Math.PI / 2, noShadow: true });
  }
  const head = b.group(body, 0, 1.43, 0);
  // hair back
  blob(head, '#ffe36a', 0, 0.34, -0.14, 0.42, 0.42, 0.34);
  blob(head, skin, 0, 0.26, 0.02, 0.3, 0.32, 0.28);
  const lockL = blob(head, '#ffe36a', -0.33, 0.03, 0, 0.11, 0.38, 0.14, { rz: -0.1 });
  const lockR = blob(head, '#ffe36a', 0.33, 0.03, 0, 0.11, 0.38, 0.14, { rz: 0.1 });
  blob(head, '#ffe36a', -0.15, 0.49, 0.2, 0.2, 0.15, 0.13, { rz: 0.35 });
  blob(head, '#ffe36a', 0.15, 0.49, 0.2, 0.2, 0.15, 0.13, { rz: -0.35 });
  blob(head, '#ffe36a', 0, 0.46, 0.25, 0.18, 0.12, 0.1);
  b.eyes(head, 0.115, 0.31, 0.258, 0.09, 0.12, '#2d8fe6', 0.045);
  for (const s of [-1, 1]) {
    // lashes & brows
    box(head, '#6d4f1b', s * 0.115, 0.425, 0.29, 0.11, 0.025, 0.03, { rz: s * 0.12 });
    blob(head, '#ffffff', s * 0.175, 0.37, 0.29, 0.055, 0.035, 0.03, { rx: 0.2, rz: s * 0.5, noShadow: true });
    blob(head, '#ff9dbb', s * 0.21, 0.185, 0.225, 0.065, 0.04, 0.035, { noShadow: true });
    blob(head, blue, s * 0.3, 0.15, 0.03, 0.045, 0.075, 0.045, { noShadow: true });
  }
  blob(head, '#ff9dbb', 0, 0.135, 0.27, 0.06, 0.035, 0.03);
  // crown
  add(head, UNIT.cyl, gold, 0, 0.65, -0.01, 0.18, 0.075, 0.17, { noShadow: true });
  for (let i = -2; i <= 2; i++) {
    add(head, UNIT.cone, gold, i * 0.065, 0.73 - Math.abs(i) * 0.012, 0.06, 0.045, 0.14 - Math.abs(i) * 0.02, 0.045, { rz: -i * 0.14, noShadow: true });
    blob(head, i === 0 ? blue : i % 2 ? '#ff4d6d' : '#59d8ff', i * 0.065, 0.66, 0.165, 0.025, 0.025, 0.02, { basic: true, noShadow: true });
  }
  return baseRig(b, { body, head, armL, armR, legL, legR, dress, locks: [lockL, lockR], height: 2.3, midY: 1.3, rest: { armLz: -0.32, armRz: 0.32 } });
}

// ---------- BOWSER ----------
function buildBowser() {
  const b = builder();
  const { inner, blob, box, add, cone, torus, UNIT } = { ...b, UNIT };
  const or = '#f2a12c', tan = '#f6d37a', green = '#2f9c3c', red = '#d8322c', cream = '#fff0c2', dark = '#2b1a10', black = '#232323';
  const body = b.group(inner, 0, 0, 0);
  const legL = b.group(inner, -0.4, 0.82, 0), legR = b.group(inner, 0.4, 0.82, 0);
  for (const leg of [legL, legR]) {
    blob(leg, or, 0, -0.24, 0, 0.24, 0.33, 0.24);
    blob(leg, black, 0, -0.42, 0.01, 0.25, 0.11, 0.25);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      add(leg, UNIT.cone, '#f4f0e4', Math.cos(a) * 0.27, -0.42, Math.sin(a) * 0.27, 0.055, 0.15, 0.055, { rz: -Math.cos(a) * 1.5, rx: Math.sin(a) * 1.5, noShadow: true });
    }
    blob(leg, or, 0, -0.67, 0.15, 0.31, 0.18, 0.43);
    for (let i = -1; i <= 1; i++) add(leg, UNIT.cone, cream, i * 0.17, -0.72, 0.55, 0.075, 0.16, 0.075, { rx: Math.PI / 2, noShadow: true });
  }
  // torso, belly, shell
  blob(body, or, 0, 1.42, 0, 0.75, 0.69, 0.57);
  blob(body, tan, 0, 1.34, 0.28, 0.57, 0.53, 0.41);
  for (let i = 0; i < 3; i++) torus(body, '#e3b655', 0, 1.08 + i * 0.24, 0.4 + i * 0.02, 0.43, 0.36, 0.2, { rx: Math.PI / 2, noShadow: true });
  blob(body, green, 0, 1.56, -0.38, 0.83, 0.8, 0.42);
  blob(body, '#b8d98c', 0, 1.56, -0.68, 0.65, 0.6, 0.12, { noShadow: true });
  const spikeDefs = [[0, 2.15, -0.5, 0, 0], [-0.52, 1.92, -0.6, 0.75, 0], [0.52, 1.92, -0.6, -0.75, 0], [-0.68, 1.45, -0.5, 1.35, 0], [0.68, 1.45, -0.5, -1.35, 0], [-0.35, 1.16, -0.6, 2.55, 0], [0.35, 1.16, -0.6, -2.55, 0]];
  for (const [x, y, z, rz] of spikeDefs) add(body, UNIT.cone, cream, x, y, z, 0.19, 0.42, 0.19, { rz, rx: -0.15, noShadow: true });
  // arms
  const armL = b.group(body, -0.72, 1.72, 0.02), armR = b.group(body, 0.72, 1.72, 0.02);
  for (const [arm, s] of [[armL, -1], [armR, 1]]) {
    blob(arm, or, 0, -0.22, 0, 0.2, 0.31, 0.2);
    blob(arm, black, 0, -0.42, 0.01, 0.23, 0.12, 0.23);
    for (let i = 0; i < 3; i++) {
      const a = -0.5 + i * 0.5;
      add(arm, UNIT.cone, '#f4f0e4', 0, -0.42 + Math.sin(a) * 0.2, 0.13 + Math.cos(a) * 0.12, 0.06, 0.16, 0.06, { rx: 1.2 + a, noShadow: true });
    }
    add(arm, UNIT.cone, '#f4f0e4', s * 0.26, -0.42, 0.02, 0.065, 0.17, 0.065, { rz: -s * 1.5, noShadow: true });
    blob(arm, or, 0, -0.56, 0.03, 0.21, 0.17, 0.21);
    for (let i = -1; i <= 1; i++) add(arm, UNIT.cone, cream, i * 0.1, -0.65, 0.16, 0.05, 0.14, 0.05, { rx: Math.PI * 0.75 + i * 0.2, noShadow: true });
  }
  // head
  const head = b.group(body, 0, 2.0, 0.1);
  blob(head, or, 0, 0.26, 0, 0.43, 0.4, 0.41);
  blob(head, tan, 0, 0.15, 0.36, 0.45, 0.27, 0.35);
  blob(head, tan, 0, 0.01, 0.3, 0.36, 0.14, 0.3);
  blob(head, dark, 0, 0.055, 0.44, 0.27, 0.055, 0.2);
  for (const s of [-1, 1]) {
    blob(head, dark, s * 0.15, 0.25, 0.66, 0.05, 0.04, 0.035, { basic: true, noShadow: true });
    // eyes
    blob(head, '#fff1b8', s * 0.17, 0.38, 0.3, 0.135, 0.13, 0.075);
    blob(head, red, s * 0.165, 0.37, 0.365, 0.058, 0.072, 0.035);
    blob(head, black, s * 0.16, 0.37, 0.394, 0.022, 0.056, 0.022, { basic: true, noShadow: true });
    box(head, red, s * 0.19, 0.49, 0.32, 0.25, 0.075, 0.08, { rz: s * 0.28 });
    // horns
    add(head, UNIT.cone, cream, s * 0.36, 0.58, -0.02, 0.14, 0.38, 0.14, { rz: s * -0.48, noShadow: true });
    blob(head, '#c97a1d', s * 0.32, 0.47, -0.02, 0.13, 0.06, 0.13, { noShadow: true });
  }
  // hair tuft
  for (let i = -2; i <= 2; i++) add(head, UNIT.cone, red, i * 0.11, 0.68, -0.12, 0.13, 0.34 + (i === 0 ? 0.1 : 0.04), 0.13, { rz: -i * 0.28, rx: -0.25, noShadow: true });
  // tail
  cone(body, or, 0, 0.95, -0.74, 0.24, 0.7, 0.24, { rx: -1.2 });
  return baseRig(b, { body, head, armL, armR, legL, legR, height: 3.0, midY: 1.55, rest: { armLz: -0.5, armRz: 0.5 } });
}

// ---------- YOSHI ----------
function buildYoshi() {
  const b = builder();
  const { inner, blob, box, add, cone, torus, UNIT } = { ...b, UNIT };
  const green = '#42c94b', darkGreen = '#279b39', white = '#fffdf3', red = '#ee4638', boot = '#ef8a22', dark = '#1b2a1c', saddle = '#f4e9d8';
  const body = b.group(inner, 0, 0, 0);
  const legL = b.group(inner, -0.24, 0.64, 0), legR = b.group(inner, 0.24, 0.64, 0);
  for (const leg of [legL, legR]) {
    blob(leg, green, 0, -0.16, 0, 0.18, 0.25, 0.18);
    blob(leg, boot, 0, -0.38, 0.08, 0.23, 0.16, 0.33);
    blob(leg, '#c96a16', 0, -0.48, 0.08, 0.22, 0.07, 0.32);
  }
  blob(body, green, 0, 1.02, 0, 0.47, 0.49, 0.41);
  blob(body, white, 0, 0.97, 0.25, 0.35, 0.37, 0.27);
  // shell / saddle
  blob(body, red, 0, 1.25, -0.22, 0.39, 0.27, 0.3);
  torus(body, saddle, 0, 1.25, -0.25, 0.4, 0.27, 0.34, { rx: Math.PI * 0.08, noShadow: true });
  blob(body, saddle, 0, 1.23, -0.08, 0.28, 0.25, 0.18);
  // tail
  blob(body, green, 0, 0.88, -0.55, 0.25, 0.22, 0.45);
  blob(body, green, 0, 0.95, -0.86, 0.14, 0.14, 0.26);
  const armL = b.group(body, -0.45, 1.2, 0.02), armR = b.group(body, 0.45, 1.2, 0.02);
  for (const arm of [armL, armR]) {
    blob(arm, green, 0, -0.11, 0, 0.1, 0.2, 0.1);
    blob(arm, green, 0, -0.27, 0.02, 0.135, 0.11, 0.135);
  }
  const head = b.group(body, 0, 1.42, 0.05);
  blob(head, green, 0, 0.3, 0, 0.4, 0.36, 0.38);
  blob(head, green, 0, 0.2, 0.4, 0.45, 0.27, 0.4);
  blob(head, white, 0, 0.07, 0.36, 0.35, 0.19, 0.31);
  for (const s of [-1, 1]) {
    blob(head, dark, s * 0.12, 0.31, 0.75, 0.04, 0.03, 0.035, { basic: true, noShadow: true });
    // big eyes + green lids
    blob(head, white, s * 0.2, 0.53, 0.22, 0.155, 0.23, 0.13);
    blob(head, green, s * 0.215, 0.66, 0.16, 0.17, 0.13, 0.15);
    blob(head, dark, s * 0.225, 0.54, 0.335, 0.07, 0.115, 0.045, { basic: true, noShadow: true });
    blob(head, white, s * 0.225 + 0.025, 0.59, 0.372, 0.024, 0.035, 0.02, { basic: true, noShadow: true });
  }
  // head crest
  for (let i = 0; i < 3; i++) add(head, UNIT.cone, red, 0, 0.54 - i * 0.17, -0.22 - i * 0.1, 0.13, 0.26, 0.13, { rx: -0.7 - i * 0.25, noShadow: true });
  return baseRig(b, { body, head, armL, armR, legL, legR, height: 2.24, midY: 1.25, rest: { armLz: -0.38, armRz: 0.38 } });
}

// ---------- TOAD ----------
function buildToad() {
  const b = builder();
  const { inner, blob, box, add, cyl, cone, half, UNIT } = { ...b, UNIT };
  const blue = '#2e63c9', gold = '#ffd23f', tan = '#ffd0a2', white = '#fffdf4', red = '#ea3b32', brown = '#7a4a25', dark = '#241a14';
  const body = b.group(inner, 0, 0, 0);
  const legL = b.group(inner, -0.15, 0.5, 0), legR = b.group(inner, 0.15, 0.5, 0);
  for (const leg of [legL, legR]) {
    blob(leg, white, 0, -0.13, 0, 0.125, 0.16, 0.125);
    blob(leg, brown, 0, -0.32, 0.07, 0.155, 0.115, 0.23);
  }
  blob(body, blue, 0, 0.82, 0, 0.31, 0.31, 0.25);
  blob(body, white, 0, 0.77, 0.17, 0.16, 0.24, 0.14);
  for (const s of [-1, 1]) box(body, gold, s * 0.13, 0.82, 0.23, 0.04, 0.28, 0.035, { noShadow: true });
  const armL = b.group(body, -0.31, 0.96, 0), armR = b.group(body, 0.31, 0.96, 0);
  for (const arm of [armL, armR]) {
    blob(arm, tan, 0, -0.11, 0, 0.085, 0.15, 0.085);
    blob(arm, white, 0, -0.26, 0.01, 0.115, 0.12, 0.11);
  }
  const head = b.group(body, 0, 1.06, 0);
  blob(head, tan, 0, 0.22, 0, 0.31, 0.29, 0.29);
  for (const s of [-1, 1]) {
    blob(head, dark, s * 0.125, 0.25, 0.262, 0.075, 0.125, 0.04, { basic: true, noShadow: true });
    blob(head, '#ffffff', s * 0.125 - 0.022, 0.295, 0.297, 0.025, 0.035, 0.015, { basic: true, noShadow: true });
    box(head, '#8a5a2b', s * 0.125, 0.405, 0.26, 0.12, 0.03, 0.03, { rz: s * -0.15 });
    blob(head, '#ff9d9d', s * 0.215, 0.16, 0.215, 0.06, 0.04, 0.035);
  }
  blob(head, '#b73a36', 0, 0.085, 0.272, 0.07, 0.04, 0.03);
  // mushroom cap
  add(head, UNIT.half, white, 0, 0.4, 0, 0.6, 0.49, 0.58);
  blob(head, '#f2e8d2', 0, 0.4, 0, 0.57, 0.08, 0.55);
  const spots = [
    [0, 0.885, 0, 0.24, 0.05, 0.24, 0, 0],
    [0.0, 0.68, 0.44, 0.22, 0.2, 0.06, -0.35, 0],
    [-0.44, 0.69, 0.17, 0.055, 0.21, 0.23, -0.35, 0],
    [0.44, 0.69, 0.17, 0.055, 0.21, 0.23, -0.35, 0],
    [-0.26, 0.82, 0.29, 0.17, 0.06, 0.16, -0.65, -0.45],
    [0.26, 0.82, 0.29, 0.17, 0.06, 0.16, -0.65, 0.45],
    [-0.38, 0.76, -0.32, 0.06, 0.17, 0.2, 0.4, 0],
    [0.38, 0.76, -0.32, 0.06, 0.17, 0.2, 0.4, 0],
    [0, 0.75, -0.48, 0.2, 0.18, 0.055, 0.45, 0],
  ];
  for (const [x, y, z, sx, sy, sz, rx, rz] of spots) blob(head, red, x, y, z, sx, sy, sz, { rx, rz, noShadow: true });
  return baseRig(b, { body, head, armL, armR, legL, legR, height: 2.0, midY: 1.1, rest: { armLz: -0.3, armRz: 0.3 } });
}

export const CHARACTERS = [
  {
    id: 'mario', name: 'Mario', title: 'The Balanced Hero', emblem: 'M', color: '#e8322a', accent: '#2559b8', bg: 'linear-gradient(150deg,#ffb347,#ff5d47 55%,#b4212d)',
    blurb: 'Easy to learn, tough to master. A fiery all-rounder with a bouncing fireball.',
    special: { id: 'fireball', name: 'Fireball', desc: 'Tosses a bouncing fire orb across the stage.', aiRange: [3.5, 10] },
    stats: { power: 3, speed: 3, weight: 3, jump: 3 },
    speed: 6.5, jump: 13.0, weight: 1.0, power: 1.0, gravity: 1.0, airJumps: 1, radius: 0.46, height: 1.95, build: buildMario, portraitDist: 6.3, portraitY: 1.45, previewDist: 6.6, previewY: 1.25,
  },
  {
    id: 'luigi', name: 'Luigi', title: 'Green Thunder', emblem: 'L', color: '#2fb344', accent: '#2c4d9e', bg: 'linear-gradient(150deg,#c8f26b,#36b85a 55%,#1c6a4b)',
    blurb: 'Tall, floaty and full of surprises. His Green Missile rockets across the arena.',
    special: { id: 'missile', name: 'Green Missile', desc: 'Launches sideways like a rocket. Great for recovery.', aiRange: [3.0, 8] },
    stats: { power: 3, speed: 3, weight: 2, jump: 4 },
    speed: 6.1, jump: 14.2, weight: 0.92, power: 0.98, gravity: 0.88, airJumps: 1, radius: 0.46, height: 2.12, build: buildLuigi, portraitDist: 6.8, portraitY: 1.55, previewDist: 7.2, previewY: 1.4,
  },
  {
    id: 'peach', name: 'Peach', title: 'Royal Floater', emblem: 'P', color: '#ff86bd', accent: '#32a7ff', bg: 'linear-gradient(150deg,#ffe3f1,#ff9dcc 55%,#b54b96)',
    blurb: 'Light on her feet and graceful in the air. Fires a fan of royal hearts.',
    special: { id: 'hearts', name: 'Heart Fan', desc: 'Fires three heart shots in a spreading fan.', aiRange: [4.0, 11] },
    stats: { power: 2, speed: 4, weight: 2, jump: 4 },
    speed: 6.2, jump: 12.6, weight: 0.86, power: 0.94, gravity: 0.8, airJumps: 1, radius: 0.45, height: 2.05, build: buildPeach, portraitDist: 6.5, portraitY: 1.45, previewDist: 6.9, previewY: 1.3,
  },
  {
    id: 'bowser', name: 'Bowser', title: 'King of Heavy', emblem: 'B', color: '#f2a12c', accent: '#2f9c3c', bg: 'linear-gradient(150deg,#ffe36b,#f28b28 55%,#8a2c19)',
    blurb: 'A heavyweight tyrant. Hits like a truck, shrugs off launches and breathes fire.',
    special: { id: 'fire', name: 'Fire Roar', desc: 'Breathes a cone of multi-hit fire in front of him.', aiRange: [1.2, 3.9] },
    stats: { power: 5, speed: 2, weight: 5, jump: 2 },
    speed: 5.0, jump: 11.5, weight: 1.42, power: 1.28, gravity: 1.06, airJumps: 1, radius: 0.7, height: 2.45, build: buildBowser, portraitDist: 8.3, portraitY: 1.85, previewDist: 9.2, previewY: 1.8,
  },
  {
    id: 'yoshi', name: 'Yoshi', title: 'Egg-cellent Aerialist', emblem: 'Y', color: '#42c94b', accent: '#ee4638', bg: 'linear-gradient(150deg,#d8ff9e,#4fd35c 55%,#1e7f68)',
    blurb: 'Fast, springy and cheerful. Lobs explosive eggs that arc over the stage.',
    special: { id: 'egg', name: 'Egg Toss', desc: 'Throws a high-arcing egg that bursts on impact.', aiRange: [3.5, 10] },
    stats: { power: 3, speed: 4, weight: 3, jump: 4 },
    speed: 6.8, jump: 14.0, weight: 1.02, power: 0.97, gravity: 0.94, airJumps: 1, radius: 0.5, height: 1.96, build: buildYoshi, portraitDist: 6.4, portraitY: 1.45, previewDist: 6.8, previewY: 1.25,
  },
  {
    id: 'toad', name: 'Toad', title: 'Pocket Powerhouse', emblem: 'T', color: '#ea3b32', accent: '#2e63c9', bg: 'linear-gradient(150deg,#9bd8ff,#4d8df7 55%,#2a3a9e)',
    blurb: 'Tiny and speedy. Toad’s spore burst blasts everyone nearby and boosts his recovery.',
    special: { id: 'spore', name: 'Spore Burst', desc: 'Releases a 360° spore blast that launches foes away.', aiRange: [0.8, 3.0] },
    stats: { power: 3, speed: 5, weight: 1, jump: 3 },
    speed: 6.9, jump: 12.4, weight: 0.84, power: 0.98, gravity: 1.0, airJumps: 1, radius: 0.46, height: 1.72, build: buildToad, portraitDist: 5.9, portraitY: 1.25, previewDist: 6.1, previewY: 1.1,
  },
];
export const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

export function buildCharacter(def) {
  const model = def.build();
  model.root.userData.rig = model;
  model.root.userData.def = def;
  return model.root;
}

const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = v => { v = clamp01(v); return v * v * (3 - 2 * v); };
// 0 -> 1 (a..b), hold (b..c), 1 -> 0 (c..d)
function pulse(p, a, b, c, d) {
  if (p <= a || p >= d) return 0;
  if (p < b) return smooth((p - a) / (b - a));
  if (p <= c) return 1;
  return 1 - smooth((p - c) / (d - c));
}

export function poseCharacter(rig, opts = {}) {
  const t = opts.time ?? 0;
  const pose = opts.pose ?? 'idle';
  const speed = opts.speed ?? 0;
  const vy = opts.vy ?? 0;
  const { inner, body, head, armL, armR, legL, legR, dress, locks, rest } = rig;
  if (!body) return;
  inner.position.set(0, 0, 0);
  inner.rotation.set(0, 0, 0);
  inner.scale.set(1, 1, 1);
  body.position.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0);
  armL.rotation.set(0, 0, rest.armLz);
  armR.rotation.set(0, 0, rest.armRz);
  legL.rotation.set(0, 0, 0);
  legR.rotation.set(0, 0, 0);
  if (dress) dress.rotation.set(0, 0, 0);
  const sway = Math.sin(t * 2.2);

  if (pose === 'victory') {
    const bounce = Math.abs(Math.sin(t * 7));
    inner.position.y = bounce * 0.16;
    armR.rotation.x = 2.75; armR.rotation.z = 0.35 + Math.sin(t * 9) * 0.25;
    armR.rotation.x += Math.sin(t * 9) * 0.15;
    armL.rotation.x = 0.45 + sway * 0.1; armL.rotation.z = rest.armLz - 0.35;
    legL.rotation.x = 0.18; legR.rotation.x = -0.12;
    body.rotation.x = -0.08; head.rotation.x = -0.12; head.rotation.y = Math.sin(t * 3) * 0.15;
    if (dress) dress.rotation.z = sway * 0.05;
    return;
  }

  switch (pose) {
    case 'idle': {
      inner.position.y = Math.sin(t * 2.6) * 0.025;
      body.rotation.x = 0.02 + Math.sin(t * 2.6) * 0.015;
      head.rotation.y = Math.sin(t * 1.2) * 0.14;
      head.rotation.x = Math.sin(t * 2.6 + 0.5) * 0.03;
      armL.rotation.x = Math.sin(t * 2.6) * 0.06;
      armR.rotation.x = -Math.sin(t * 2.6) * 0.06;
      armL.rotation.z = rest.armLz - 0.05 - sway * 0.035;
      armR.rotation.z = rest.armRz + 0.05 + sway * 0.035;
      legL.rotation.z = -0.03; legR.rotation.z = 0.03;
      break;
    }
    case 'run': {
      const ph = t * (11 + Math.min(speed, 8) * 0.9);
      const sw = Math.sin(ph);
      inner.position.y = Math.abs(Math.cos(ph)) * 0.075;
      body.rotation.x = 0.13;
      body.rotation.y = -sw * 0.12;
      head.rotation.x = -0.08;
      legL.rotation.x = sw * 0.95; legR.rotation.x = -sw * 0.95;
      armL.rotation.x = -sw * 0.85; armR.rotation.x = sw * 0.85;
      armL.rotation.z = rest.armLz - 0.08; armR.rotation.z = rest.armRz + 0.08;
      if (dress) dress.rotation.x = -0.1 + Math.abs(sw) * 0.05;
      break;
    }
    case 'air': {
      if (vy > 0.5) {
        inner.position.y = 0.06;
        armL.rotation.x = 0.5; armR.rotation.x = 0.5;
        armL.rotation.z = -1.7; armR.rotation.z = 1.7;
        legL.rotation.x = -0.45; legR.rotation.x = 0.4;
        body.rotation.x = 0.08; head.rotation.x = -0.08;
      } else {
        armL.rotation.z = -1.25; armR.rotation.z = 1.25;
        armL.rotation.x = 0.25; armR.rotation.x = 0.25;
        legL.rotation.x = -0.3; legR.rotation.x = 0.3;
        body.rotation.x = -0.08;
        head.rotation.x = 0.12;
      }
      if (dress) dress.rotation.x = 0.12 + Math.sin(t * 5) * 0.03;
      if (locks) { locks[0].rotation.z = -0.22 + Math.sin(t * 5) * 0.16; locks[1].rotation.z = 0.22 - Math.sin(t * 5) * 0.16; }
      break;
    }
    case 'hitstun': {
      const jitter = Math.sin(t * 42) * 0.1;
      body.rotation.x = -0.4 + jitter * 0.3;
      body.rotation.z = jitter;
      head.rotation.x = -0.28;
      armL.rotation.x = -1.2; armR.rotation.x = -1.4;
      armL.rotation.z = -1.1; armR.rotation.z = 1.2;
      legL.rotation.x = 0.55; legR.rotation.x = -0.35;
      inner.rotation.z = Math.sin(t * 28) * 0.05;
      break;
    }
    case 'shield': {
      inner.position.y = -0.07;
      inner.scale.set(1.04, 0.93, 1.04);
      body.rotation.x = 0.14;
      head.rotation.x = 0.08;
      armL.rotation.x = 1.25; armR.rotation.x = 1.25;
      armL.rotation.z = 0.55; armR.rotation.z = -0.55;
      legL.rotation.x = 0.25; legR.rotation.x = -0.2;
      inner.position.x = Math.sin(t * 30) * 0.008;
      break;
    }
    case 'dodge': {
      inner.position.y = 0.02;
      body.rotation.x = 0.75;
      body.rotation.z = 0.2;
      armL.rotation.x = -0.9; armR.rotation.x = 0.9;
      legL.rotation.x = 0.8; legR.rotation.x = 0.3;
      head.rotation.x = -0.3;
      break;
    }
    case 'charge': {
      const c = opts.charge ?? 0;
      const shake = Math.sin(t * 46) * (0.02 + c * 0.035);
      inner.position.y = -0.12 - c * 0.05 + Math.abs(Math.sin(t * 22)) * 0.02;
      inner.position.x = shake;
      body.rotation.x = 0.26 + c * 0.08;
      body.rotation.y = -0.45 - c * 0.2;
      head.rotation.x = -0.18;
      armL.rotation.x = -0.7; armR.rotation.x = -1.15 - c * 0.25;
      armL.rotation.z = rest.armLz - 0.35; armR.rotation.z = rest.armRz + 0.4;
      legL.rotation.x = 0.3; legR.rotation.x = -0.25;
      if (dress) dress.rotation.x = -0.1;
      break;
    }
    case 'attack': {
      const ap = opts.attackPose ?? 'jab1';
      const p = clamp01((opts.attackT ?? 0) / Math.max(0.08, opts.attackDur ?? 0.3));
      if (ap === 'jab1' || ap === 'fireball' || ap === 'egg' || ap === 'hearts') {
        const s = ap === 'jab1' ? pulse(p, 0.05, 0.3, 0.48, 0.9) : pulse(p, 0.08, 0.3, 0.6, 0.92);
        const both = ap === 'hearts';
        const spin = ap === 'fireball' || ap === 'egg';
        body.rotation.x = 0.1 * s;
        body.rotation.y = (ap === 'jab1' ? -0.45 : spin ? -0.55 : -0.2) * s;
        head.rotation.y = (ap === 'jab1' ? 0.25 : 0.1) * s;
        armR.rotation.x = 2.0 * s + (ap === 'jab1' ? 0 : 0.5);
        armR.rotation.z = rest.armRz * (1 - s) + 0.12 * s;
        armL.rotation.x = (both ? 1.9 : -0.4) * s;
        armL.rotation.z = both ? rest.armLz * (1 - s) - 0.1 * s : rest.armLz - 0.15 * s;
        legL.rotation.x = 0.28 * s; legR.rotation.x = -0.22 * s;
        if (ap === 'egg') { armR.rotation.x = 2.6 * pulse(p, 0.05, 0.25, 0.4, 0.9); }
        if (ap === 'fireball') { armR.rotation.x = 2.35 * pulse(p, 0.05, 0.28, 0.45, 0.9); }
        if (dress) dress.rotation.z = -0.12 * s;
      } else if (ap === 'jab2') {
        const s = pulse(p, 0.05, 0.3, 0.48, 0.9);
        body.rotation.x = 0.1 * s;
        body.rotation.y = 0.45 * s;
        head.rotation.y = -0.25 * s;
        armL.rotation.x = 2.0 * s;
        armL.rotation.z = rest.armLz * (1 - s) - 0.12 * s;
        armR.rotation.x = -0.45 * s;
        legR.rotation.x = 0.28 * s; legL.rotation.x = -0.22 * s;
      } else if (ap === 'jab3') {
        const s = pulse(p, 0.08, 0.34, 0.58, 0.92);
        body.rotation.x = -0.12 * s;
        body.rotation.y = -0.55 * s;
        legR.rotation.x = 1.65 * s;
        legL.rotation.x = -0.15 * s;
        armL.rotation.x = 0.9 * s; armR.rotation.x = -0.6 * s;
        armL.rotation.z = rest.armLz - 0.7 * s; armR.rotation.z = rest.armRz + 0.6 * s;
        inner.position.y = 0.05 * s;
        head.rotation.y = 0.2 * s;
      } else if (ap === 'dash') {
        const s = pulse(p, 0.04, 0.25, 0.62, 0.95);
        inner.position.y = 0.06 * s;
        body.rotation.x = 0.55 * s;
        body.rotation.y = -0.35 * s;
        armL.rotation.x = 1.4 * s; armR.rotation.x = 1.6 * s;
        armL.rotation.z = rest.armLz - 0.3 * s; armR.rotation.z = rest.armRz + 0.3 * s;
        legL.rotation.x = 0.8 * s; legR.rotation.x = -0.75 * s;
        head.rotation.x = -0.3 * s;
      } else if (ap === 'smash') {
        const wind = pulse(p, 0.02, 0.3, 0.4, 0.52);
        const hit = pulse(p, 0.34, 0.52, 0.66, 0.94);
        body.rotation.x = 0.08 + 0.1 * hit - 0.12 * wind;
        body.rotation.y = -0.8 * wind + 0.75 * hit;
        armL.rotation.x = 0.6 * hit - 0.8 * wind; armR.rotation.x = 2.55 * wind + 2.25 * hit;
        armL.rotation.z = rest.armLz - 0.2 * hit; armR.rotation.z = rest.armRz * (1 - wind) + 0.15 * hit;
        head.rotation.y = 0.4 * hit - 0.35 * wind;
        legL.rotation.x = 0.35 * hit - 0.15 * wind; legR.rotation.x = -0.3 * hit + 0.25 * wind;
        inner.position.y = 0.06 * hit - 0.06 * wind;
        inner.position.x = Math.sin(t * 55) * 0.015 * hit;
      } else if (ap === 'air') {
        const spin = p * Math.PI * 2;
        inner.rotation.x = spin * (opts.spinDir ?? 1);
        inner.position.y = 0.12 * Math.sin(p * Math.PI);
        armL.rotation.z = -1.35; armR.rotation.z = 1.35;
        armL.rotation.x = 0.3; armR.rotation.x = 0.3;
        legL.rotation.x = -0.5; legR.rotation.x = 0.5;
        if (dress) dress.rotation.x = -0.3;
        if (locks) { locks[0].rotation.x = -0.6; locks[1].rotation.x = -0.6; }
      } else if (ap === 'missile') {
        const s = pulse(p, 0.05, 0.24, 0.68, 0.95);
        body.rotation.x = 1.05 * s;
        body.rotation.y = 0.15 * s;
        armL.rotation.x = 2.8 * s; armR.rotation.x = 2.8 * s;
        armL.rotation.z = -0.12 * s + rest.armLz * (1 - s); armR.rotation.z = 0.12 * s + rest.armRz * (1 - s);
        legL.rotation.x = -0.35 * s; legR.rotation.x = -0.3 * s;
        inner.position.y = 0.35 * s;
        head.rotation.x = -0.5 * s;
      } else if (ap === 'spore') {
        const s = pulse(p, 0.05, 0.34, 0.5, 0.9);
        body.rotation.y = p * Math.PI * 2;
        inner.position.y = 0.14 * s;
        armL.rotation.z = rest.armLz - 1.25 * s; armR.rotation.z = rest.armRz + 1.25 * s;
        armL.rotation.x = -0.2 * s; armR.rotation.x = -0.2 * s;
        legL.rotation.x = -0.35 * s; legR.rotation.x = 0.35 * s;
      } else if (ap === 'fire') {
        const roar = pulse(p, 0.08, 0.25, 0.78, 0.97);
        body.rotation.x = -0.08 + 0.16 * roar;
        head.rotation.x = 0.1 - 0.32 * roar + Math.sin(t * 50) * 0.015 * roar;
        body.rotation.y = Math.sin(t * 43) * 0.025 * roar;
        armL.rotation.x = -0.5 * roar; armR.rotation.x = -0.5 * roar;
        armL.rotation.z = rest.armLz - 0.85 * roar; armR.rotation.z = rest.armRz + 0.85 * roar;
        legL.rotation.z = -0.18 * roar; legR.rotation.z = 0.18 * roar;
        inner.position.y = 0.04 * roar;
      } else {
        armR.rotation.x = 1.8;
      }
      break;
    }
    default: break;
  }
  if (opts.flash !== undefined && opts.flash > 0) {
    // material flash is applied by Fighter, not here
  }
}

export { UNIT as _UNIT };
