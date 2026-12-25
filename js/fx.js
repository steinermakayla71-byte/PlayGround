import * as THREE from '../vendor/three.module.min.js';

export class Effects {
  constructor(scene, max = 220) {
    this.scene = scene;
    this.max = max;
    this.parts = [];
    const geo = new THREE.IcosahedronGeometry(0.14, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = 3;
    const c = new THREE.Color('#ffffff');
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    for (let i = 0; i < max; i++) {
      this._dummy.position.set(0, -999, 0); this._dummy.scale.setScalar(0); this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      this.mesh.setColorAt(i, c);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);

    // additive shockwave rings
    this.rings = [];
    const rgeo = new THREE.RingGeometry(0.8, 1, 40);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(rgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.visible = false; m.renderOrder = 4; scene.add(m);
      this.rings.push({ mesh: m, life: 0, maxLife: 1, from: 0.2, to: 1.4, active: false });
    }
  }

  setScene(scene) {
    if (this.scene === scene) return;
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    for (const r of this.rings) if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
    this.scene = scene;
    scene.add(this.mesh);
    for (const r of this.rings) scene.add(r.mesh);
    this.clear();
  }

  clear() {
    this.parts.length = 0;
    this._syncHidden();
    for (const r of this.rings) { r.active = false; r.life = 0; r.mesh.visible = false; }
  }

  _syncHidden() {
    const d = this._dummy;
    d.position.set(0, -999, 0); d.scale.setScalar(0); d.rotation.set(0, 0, 0); d.updateMatrix();
    for (let i = 0; i < this.max; i++) this.mesh.setMatrixAt(i, d.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  burst(pos, opts = {}) {
    const {
      count = 10, colors = ['#ffffff', '#ffe36b'], speed = 5, speedVar = 0.6, up = 2.5, upVar = 2.5,
      size = 1, sizeVar = 0.4, gravity = 12, life = 0.5, lifeVar = 0.25, spread = 0.12, drag = 1.6, dir = null, dirBias = 0,
    } = opts;
    for (let n = 0; n < count; n++) {
      if (this.parts.length >= this.max) this.parts.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (1 - speedVar + Math.random() * speedVar * 2);
      const vx = Math.cos(a) * sp, vz = Math.sin(a) * sp;
      const vy = (up + (Math.random() - 0.5) * 2 * upVar) * (0.55 + Math.random() * 0.6);
      const vel = new THREE.Vector3(vx + (dir ? dir.x * dirBias * sp : 0), vy, vz + (dir ? dir.z * dirBias * sp : 0));
      const lf = life * (0.6 + Math.random() * lifeVar * 1.8);
      this.parts.push({
        pos: new THREE.Vector3(pos.x + (Math.random() - 0.5) * spread, pos.y + (Math.random() - 0.5) * spread, pos.z + (Math.random() - 0.5) * spread),
        vel, life: lf, maxLife: lf, size: size * (1 - sizeVar + Math.random() * sizeVar * 2), gravity, drag,
        color: colors[Math.floor(Math.random() * colors.length)],
        spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3),
      });
    }
  }

  ring(pos, opts = {}) {
    const { color = '#ffffff', from = 0.25, to = 1.6, life = 0.32, flat = true, rotation = null } = opts;
    const r = this.rings.find(x => !x.active) || this.rings[0];
    r.active = true; r.life = r.maxLife = life; r.from = from; r.to = to;
    r.mesh.visible = true; r.mesh.position.copy(pos); r.mesh.material.color.set(color); r.mesh.material.opacity = 0.95;
    if (rotation) r.mesh.quaternion.copy(rotation);
    else if (flat) r.mesh.rotation.set(-Math.PI / 2, 0, 0);
    else r.mesh.rotation.set(0, 0, 0);
    r.mesh.scale.setScalar(from);
    return r;
  }

  update(dt) {
    const d = this._dummy;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.vel.y -= p.gravity * dt;
      p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.pos.addScaledVector(p.vel, dt);
    }
    for (let i = 0; i < this.max; i++) {
      if (i < this.parts.length) {
        const p = this.parts[i];
        const k = Math.max(0, p.life / p.maxLife);
        d.position.copy(p.pos);
        d.rotation.set(p.spin.x * (1 - k), p.spin.y * (1 - k), p.spin.z * (1 - k));
        d.scale.setScalar(p.size * (0.35 + 0.65 * k));
        d.updateMatrix();
        this.mesh.setMatrixAt(i, d.matrix);
        this._color.set(p.color);
        this.mesh.setColorAt(i, this._color);
      } else {
        d.position.set(0, -999, 0); d.scale.setScalar(0); d.updateMatrix();
        this.mesh.setMatrixAt(i, d.matrix);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    for (const r of this.rings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) { r.active = false; r.mesh.visible = false; continue; }
      const k = 1 - r.life / r.maxLife;
      const s = r.from + (r.to - r.from) * (1 - (1 - k) * (1 - k));
      r.mesh.scale.setScalar(s);
      r.mesh.material.opacity = 0.95 * (1 - k) * (1 - k);
    }
  }
}

export function makeAmbientParticles(scene, colors = ['#ffffff', '#ffe36b'], count = 44, type = 'petal') {
  const group = new THREE.Group(); scene.add(group);
  const items = [];
  const geo = type === 'ember' ? new THREE.OctahedronGeometry(1, 0) : type === 'star' ? new THREE.OctahedronGeometry(1, 0) : new THREE.CircleGeometry(1, 5);
  for (let i = 0; i < count; i++) {
    const c = colors[i % colors.length];
    const mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const m = new THREE.Mesh(geo, mat);
    const s = type === 'ember' ? 0.045 + Math.random() * 0.06 : 0.07 + Math.random() * 0.08;
    m.scale.setScalar(s);
    group.add(m);
    items.push({ m, base: s, x: (Math.random() - 0.5) * 24, y: 0.5 + Math.random() * 11, z: (Math.random() - 0.5) * 18 - 1, phase: Math.random() * 20, speed: 0.25 + Math.random() * 0.5, spin: (Math.random() - 0.5) * 3 });
  }
  return {
    group, items,
    update(dt, time) {
      for (const it of items) {
        if (type === 'ember') {
          it.y += dt * (0.5 + it.speed);
          if (it.y > 12) { it.y = -1; it.x = (Math.random() - 0.5) * 24; it.z = (Math.random() - 0.5) * 16 - 1; }
          it.x += Math.sin(time * 0.8 + it.phase) * dt * 0.5;
        } else if (type === 'petal') {
          it.y -= dt * it.speed;
          it.x += Math.sin(time * 0.7 + it.phase) * dt * 0.8 + dt * 0.3;
          if (it.y < 0.2) { it.y = 10 + Math.random() * 2; it.x = (Math.random() - 0.5) * 24; }
          it.m.rotation.set(time * it.spin + it.phase, time * it.spin * 0.7, it.phase);
        } else {
          it.y += Math.sin(time * 0.6 + it.phase) * dt * 0.35;
          it.x += Math.cos(time * 0.4 + it.phase) * dt * 0.25;
          const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * (1 + it.speed) + it.phase));
          it.m.scale.setScalar(it.base * tw);
          it.m.rotation.set(time * it.spin, time * it.spin * 0.7 + it.phase, 0);
          it.m.material.opacity = 0.35 + 0.5 * tw;
        }
        it.m.position.set(it.x, it.y, it.z);
      }
    },
  };
}
