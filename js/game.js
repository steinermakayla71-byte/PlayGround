import * as THREE from '../vendor/three.module.min.js';
import { buildCharacter, poseCharacter } from './characters.js';
import { supportAt, surfaceContains, mainInside } from './stage.js';

const GRAV = 27;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const approach = (cur, target, maxDelta) => (cur < target ? Math.min(cur + maxDelta, target) : Math.max(cur - maxDelta, target));
const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const rnd = (a, b) => a + Math.random() * (b - a);

export const DIFFICULTY = {
  easy: { label: 'Easy', think: 0.34, atk: [0.6, 1.0], moveMul: 0.76, specialProb: 0.14, dodgeChance: 0.045, guardProb: 0.05, charge: 0.06, hold: [0.26, 0.4], specialCd: 1.9, jumpChance: 0.4 },
  normal: { label: 'Normal', think: 0.21, atk: [0.34, 0.6], moveMul: 0.9, specialProb: 0.28, dodgeChance: 0.12, guardProb: 0.12, charge: 0.2, hold: [0.36, 0.64], specialCd: 1.2, jumpChance: 0.7 },
  hard: { label: 'Hard', think: 0.13, atk: [0.22, 0.38], moveMul: 1.0, specialProb: 0.42, dodgeChance: 0.24, guardProb: 0.22, charge: 0.36, hold: [0.48, 0.86], specialCd: 0.85, jumpChance: 0.95 },
};

// ---------- normal attacks ----------
const ATTACKS = {
  jab1: { name: 'jab1', pose: 'jab1', duration: 0.24, active: [0.05, 0.14], dmg: 3, base: 5.0, growth: 0.045, angle: 0.3, off: 0.82, hitR: 0.64, hitY: 0.6, sfx: 'jab' },
  jab2: { name: 'jab2', pose: 'jab2', duration: 0.25, active: [0.05, 0.14], dmg: 3, base: 5.0, growth: 0.045, angle: 0.3, off: 0.82, hitR: 0.64, hitY: 0.6, sfx: 'jab' },
  jab3: { name: 'jab3', pose: 'jab3', duration: 0.4, active: [0.09, 0.2], dmg: 5, base: 6.4, growth: 0.095, angle: 0.38, off: 1.0, hitR: 0.8, hitY: 0.55, lunge: 4.6, lungeAt: 0.06, sfx: 'jab', finisher: true },
  dash: { name: 'dash', pose: 'dash', duration: 0.5, active: [0.07, 0.28], dmg: 9, base: 7.5, growth: 0.135, angle: 0.34, off: 0.95, hitR: 0.85, hitY: 0.52, lunge: 7.2, lungeAt: 0.035, sfx: 'dash' },
  smash: { name: 'smash', pose: 'smash', duration: 0.58, active: [0.18, 0.32], dmg: 14, base: 8.8, growth: 0.19, angle: 0.4, off: 1.16, hitR: 0.98, hitY: 0.6, lunge: 4.2, lungeAt: 0.13, sfx: 'smash', smash: true },
  air: { name: 'air', pose: 'air', duration: 0.46, active: [0.07, 0.25], dmg: 7, base: 6.8, growth: 0.125, angle: 0.42, off: 0.15, hitR: 1.16, hitY: 0.52, sfx: 'air' },
};

// ---------- character specials ----------
const SPECIALS = {
  spec_fireball: { name: 'spec_fireball', pose: 'fireball', duration: 0.4, event: 'fireball', eventAt: 0.13, special: 'fireball' },
  spec_missile: { name: 'spec_missile', pose: 'missile', duration: 0.64, active: [0.1, 0.4], dmg: 10.5, base: 8.2, growth: 0.15, angle: 0.3, off: 0.55, hitR: 1.08, hitY: 0.55, event: 'missile', eventAt: 0.08, special: 'missile' },
  spec_hearts: { name: 'spec_hearts', pose: 'hearts', duration: 0.44, event: 'hearts', eventAt: 0.14, special: 'hearts' },
  spec_egg: { name: 'spec_egg', pose: 'egg', duration: 0.4, event: 'egg', eventAt: 0.13, special: 'egg' },
  spec_spore: { name: 'spec_spore', pose: 'spore', duration: 0.55, event: 'spore', eventAt: 0.17, special: 'spore' },
  spec_fire: { name: 'spec_fire', pose: 'fire', duration: 0.9, active: [0.16, 0.75], multi: 0.11, dmg: 2.4, base: 3.6, growth: 0.04, angle: 0.3, cone: { range: 3.55, half: 0.56, rangeY: 1.95 }, poseOffset: 0.95, sfx: 'fire', special: 'fire' },
};
const SPECIAL_ATTACK_DEFS = {
  fireball: { dmg: 5, base: 4.6, growth: 0.07, angle: 0.3, source: 'Fireball' },
  heart: { dmg: 3.5, base: 4.4, growth: 0.06, angle: 0.28, source: 'Heart Fan' },
  egg: { dmg: 8, base: 7.2, growth: 0.13, angle: 0.42, source: 'Egg Toss' },
  spore: { dmg: 8.5, base: 8.4, growth: 0.16, angle: 0.46, source: 'Spore Burst' },
  fire: { dmg: 2.4, base: 3.6, growth: 0.04, angle: 0.3, source: 'Fire Roar' },
  missile: { dmg: 10.5, base: 8.2, growth: 0.15, angle: 0.3, source: 'Green Missile' },
};

function makeEmptyInput() {
  return { mx: 0, mz: 0, jumpPressed: false, attackPressed: false, attackHeld: false, specialPressed: false, guardPressed: false, guardHeld: false, downPressed: false };
}

export class Fighter {
  constructor(match, cfg, index) {
    this.match = match;
    this.cfg = cfg;
    this.index = index;
    this.def = cfg.def;
    this.isHuman = !!cfg.human;
    this.isCPU = !this.isHuman;
    this.playerSlot = cfg.playerSlot ?? null;
    this.tag = cfg.tag;
    this.playerColor = cfg.color;
    this.level = cfg.level || 'normal';
    this.diff = this.isCPU ? DIFFICULTY[this.level] : null;
    this.input = makeEmptyInput();
    this.radius = this.def.radius;
    this.height = this.def.height;
    this.model = buildCharacter(this.def);
    this.rig = this.model.userData.rig;
    this.model.scale.setScalar(1.0);
    this.rig.inner.scale.setScalar(1.0);
    // shield / invulnerability bubble
    this.bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({ color: this.playerColor, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    this.bubble.position.y = this.height * 0.52;
    this.bubble.scale.set(this.radius * 2.05, this.height * 0.66, this.radius * 2.05);
    this.bubble.visible = false; this.bubble.renderOrder = 2;
    this.model.add(this.bubble);
    this.match.scene.add(this.model);

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.facing = new THREE.Vector3(0, 0, 1);
    this.visualYaw = 0;
    this.grounded = true; this.surface = null;
    this.jumpsLeft = this.def.airJumps;
    this.fastFall = false; this.airAttackUsed = false; this.airDodged = false;
    this.damage = 0; this.stocks = match.stocks;
    this.eliminated = false; this.respawnTimer = 0;
    this.invuln = 0; this.hitFlash = 0; this.stun = 0;
    this.state = 'idle'; this.attack = null; this.attackCooldown = 0; this.specialCooldown = 0;
    this.comboIndex = 1; this.comboTimer = 0; this.chargeTime = 0;
    this.shieldAmount = 50; this.shieldRegenDelay = 0; this.dodgeTimer = 0; this.dodgeCooldown = 0;
    this.trailAcc = 0; this.chargeFxAcc = 0; this.lastHitBy = null; this.lastHitTime = -99; this.lastHitAt = -99;
    this.stats = { kos: 0, falls: 0, damageDealt: 0, selfDestructs: 0, smashes: 0, maxCombo: 0 };
    this.placement = index + 1;
    this.ai = this.isCPU ? {
      think: Math.random() * 0.25, target: null, moveX: 0, moveZ: 0, jumpCd: 0, attackCd: rnd(0.3, 0.9), specialCd: rnd(0.6, 1.4),
      holding: false, holdTimer: 0, guardTimer: 0, dodgeCd: 0, chargeCd: rnd(1.0, 2.8),
    } : null;
  }

  placeAt(x, z) {
    const surf = supportAt(this.match.stage, x, z, 1.5, -2) || this.match.stage.surfaces[0];
    this.pos.set(x, surf.top, z);
    this.vel.set(0, 0, 0);
    this.surface = surf; this.grounded = true; this.state = 'idle';
    this.jumpsLeft = this.def.airJumps; this.fastFall = false; this.airAttackUsed = false; this.airDodged = false;
    this.attack = null; this.chargeTime = 0; this.stun = 0; this.dodgeTimer = 0;
    this.facing.set(-this.pos.x || 0, 0, this.pos.z > 1 ? -0.7 : 0.8);
    if (this.pos.x === 0) this.facing.set(0, 0, -1);
    this.facing.normalize();
    this.visualYaw = Math.atan2(this.facing.x, this.facing.z);
    this.model.visible = true; this.model.position.copy(this.pos); this.model.rotation.y = this.visualYaw;
    this.bubble.visible = false;
  }

  center(out = new THREE.Vector3()) { return out.set(this.pos.x, this.pos.y + this.height * 0.54, this.pos.z); }
  horizSpeed() { return Math.hypot(this.vel.x, this.vel.z); }
  isAlive() { return !this.eliminated && this.state !== 'dead'; }
  canBeHit() { return this.isAlive() && this.invuln <= 0 && this.state !== 'victory'; }

  faceDir(x, z) {
    const l = Math.hypot(x, z);
    if (l > 1e-5) { this.facing.set(x / l, 0, z / l); return true; }
    return false;
  }
  faceNearest(maxDist = 14) {
    let best = null, bd = maxDist * maxDist;
    for (const o of this.match.fighters) {
      if (o === this || !o.canBeHit()) continue;
      const dx = o.pos.x - this.pos.x, dy = (o.pos.y - this.pos.y) * 0.6, dz = o.pos.z - this.pos.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; best = o; }
    }
    if (best) return this.faceDir(best.pos.x - this.pos.x, best.pos.z - this.pos.z);
    return false;
  }
  faceInputOrNearest(inp) {
    const l = Math.hypot(inp.mx, inp.mz);
    if (l > 0.25) this.faceDir(inp.mx, inp.mz); else this.faceNearest();
  }

  updateFlash() {
    const k = clamp(this.hitFlash, 0, 1);
    for (const m of this.rig.materials) {
      if (m.emissive) { m.emissive.setRGB(1, 0.95, 0.82); m.emissiveIntensity = k * 1.9; }
    }
  }

  updateDead(dt) {
    if (this.state !== 'dead') return;
    this.model.visible = false; this.bubble.visible = false;
    if (!this.eliminated) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.respawn();
    }
  }

  respawn() {
    const m = this.match;
    this.pos.set(rnd(-1.2, 1.2), m.stage.blast.top - 9.5, 0.2 + rnd(-0.5, 0.5));
    this.vel.set(0, 0, 0);
    this.grounded = false; this.surface = null;
    this.damage = 0; this.jumpsLeft = this.def.airJumps; this.fastFall = false; this.airAttackUsed = false; this.airDodged = false;
    this.invuln = 2.7; this.state = 'air'; this.attack = null; this.stun = 0; this.chargeTime = 0;
    this.shieldAmount = 50; this.shieldRegenDelay = 0; this.dodgeCooldown = 0; this.attackCooldown = 0; this.specialCooldown = 0;
    this.armor = false;
    this.model.visible = true; this.hitFlash = 0;
    if (this.ai) { this.ai.holding = false; this.ai.guardTimer = 0; }
    this.facing.set(0, 0, 1);
    m.fx.ring(new THREE.Vector3(this.pos.x, this.pos.y + 0.7, this.pos.z), { color: this.playerColor, from: 0.2, to: 1.7, life: 0.55 });
    m.fx.burst(new THREE.Vector3(this.pos.x, this.pos.y + 0.8, this.pos.z), { count: 16, colors: [this.playerColor, '#ffffff', '#ffe36b'], speed: 4.5, up: 1.5, gravity: -1.5, life: 0.6, size: 0.9 });
    m.audio.respawn();
  }

  // ---------------- main per-frame update ----------------
  update(dt) {
    // timers that always tick
    this.invuln = Math.max(0, this.invuln - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 6.5);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.specialCooldown = Math.max(0, this.specialCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.shieldRegenDelay = Math.max(0, this.shieldRegenDelay - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0 && this.comboIndex !== 1) this.comboIndex = 1;
    this.updateFlash();

    if (this.state === 'dead' || this.eliminated) { this.model.visible = false; this.bubble.visible = false; return; }
    if (this.state === 'victory') { this.vel.set(0, 0, 0); this.updateVisual(dt); return; }

    const inp = this.isCPU ? this.computeAI(dt) : this.match.input.getPlayer(this.playerSlot, true);
    this.input = inp;
    if (!this.isCPU) {
      // tap jump / down are edge flags; nothing else needed here
    }

    if (this.state === 'hitstun') {
      this.stun -= dt;
      const l = Math.hypot(inp.mx, inp.mz);
      if (l > 0.2) { this.vel.x += (inp.mx / l) * 13 * dt; this.vel.z += (inp.mz / l) * 13 * dt; }
      if (this.stun <= 0) { this.state = this.grounded ? 'idle' : 'air'; this.stun = 0; }
    } else if (this.state === 'charge') {
      this.chargeTime += dt;
      this.vel.x = approach(this.vel.x, 0, 46 * dt); this.vel.z = approach(this.vel.z, 0, 46 * dt);
      this.chargeFxAcc += dt;
      if (this.chargeFxAcc >= 0.045) {
        this.chargeFxAcc = 0;
        const c = Math.min(1, this.chargeTime);
        const p = this.center();
        this.match.fx.burst(p, { count: 1, colors: ['#fff6c9', this.playerColor, this.def.accent], speed: 1.2, speedVar: 1.4, up: 2.6, upVar: 2.2, gravity: -3, life: 0.38, size: 0.55 + c * 0.45, spread: this.radius * 3.2, drag: 2.0 });
      }
      if (this.chargeTime >= 1.06 || !inp.attackHeld) {
        this.startSmash(clamp(this.chargeTime, 0, 1));
      }
    } else if (this.state === 'shield') {
      this.shieldAmount -= 17.5 * dt; this.shieldRegenDelay = 0.55;
      if (this.shieldAmount <= 0) { this.shieldAmount = 0; this.shieldBreak(); }
      else if (inp.guardPressed && this.dodgeCooldown <= 0) this.startDodge(inp);
      else if (!inp.guardHeld) this.state = 'idle';
      else if (inp.jumpPressed) this.jump();
    } else if (this.state === 'dodge') {
      this.dodgeTimer -= dt;
      if (this.dodgeTimer <= 0) { this.dodgeTimer = 0; this.state = this.grounded ? 'idle' : 'air'; }
    } else if (this.state === 'attack') {
      this.updateAttack(dt, inp);
    } else {
      // neutral: grounded or airborne
      if (this.grounded) {
        if (inp.guardPressed && this.dodgeCooldown <= 0) this.startDodge(inp);
        else if (inp.guardHeld) { this.state = 'shield'; this.vel.x = approach(this.vel.x, 0, 60 * dt); this.vel.z = approach(this.vel.z, 0, 60 * dt); }
        else if (inp.specialPressed && this.specialCooldown <= 0) this.startSpecial(inp);
        else if (inp.attackPressed && this.attackCooldown <= 0) this.startGroundAttack(inp);
        else if (inp.jumpPressed) this.jump();
      } else {
        if (inp.guardPressed && !this.airDodged && this.dodgeCooldown <= 0) this.startDodge(inp);
        else if (inp.specialPressed && this.specialCooldown <= 0) this.startSpecial(inp);
        else if (inp.attackPressed && !this.airAttackUsed && this.attackCooldown <= 0) this.startAirAttack(inp);
        else if (inp.jumpPressed && this.jumpsLeft > 0) this.doubleJump();
      }
    }

    // ----- horizontal movement / friction -----
    const controllable = this.state === 'idle' || this.state === 'run' || this.state === 'air';
    if (controllable) {
      const l = Math.hypot(inp.mx, inp.mz);
      const speed = this.def.speed * (this.isCPU ? this.diff.moveMul : 1);
      if (this.grounded) {
        if (l > 0.15) {
          this.vel.x = approach(this.vel.x, (inp.mx / l) * speed * Math.min(1, l), 56 * dt);
          this.vel.z = approach(this.vel.z, (inp.mz / l) * speed * Math.min(1, l), 56 * dt);
          this.faceDir(inp.mx, inp.mz);
        } else {
          this.vel.x = approach(this.vel.x, 0, 48 * dt);
          this.vel.z = approach(this.vel.z, 0, 48 * dt);
          this.faceNearest(11);
        }
      } else {
        if (l > 0.15) {
          this.vel.x = approach(this.vel.x, (inp.mx / l) * speed * 0.97, 29 * dt);
          this.vel.z = approach(this.vel.z, (inp.mz / l) * speed * 0.97, 29 * dt);
          this.faceDir(inp.mx, inp.mz);
        } else {
          this.vel.x = approach(this.vel.x, 0, 3.5 * dt);
          this.vel.z = approach(this.vel.z, 0, 3.5 * dt);
          this.faceNearest(11);
        }
        if (inp.downPressed && !this.fastFall && this.vel.y < 3) {
          this.fastFall = true;
          this.vel.y = Math.min(this.vel.y, -this.def.maxFall * 1.12);
        }
      }
    } else if (this.state === 'hitstun' || this.state === 'dodge' || this.state === 'shield' || this.state === 'charge') {
      if (this.grounded) {
        const fr = this.state === 'dodge' ? 16 : this.state === 'hitstun' ? 14 : 44;
        this.vel.x = approach(this.vel.x, 0, fr * dt); this.vel.z = approach(this.vel.z, 0, fr * dt);
      }
    } else if (this.state === 'attack') {
      if (this.grounded) { this.vel.x = approach(this.vel.x, 0, 36 * dt); this.vel.z = approach(this.vel.z, 0, 36 * dt); }
    }

    // ----- vertical physics -----
    if (!this.grounded) {
      if (this.state === 'dodge') {
        this.vel.y -= GRAV * this.def.gravity * 0.25 * dt;
      } else {
        this.vel.y -= GRAV * this.def.gravity * dt;
      }
      const cap = this.def.maxFall * (this.fastFall ? 1.32 : 1.0);
      if (this.vel.y < -cap) this.vel.y = -cap;
    } else {
      this.vel.y = 0;
    }

    this.integrate(dt);

    if (this.state === 'idle' || this.state === 'run' || this.state === 'air') {
      if (this.grounded) this.state = this.horizSpeed() > 0.6 ? 'run' : 'idle';
      else this.state = 'air';
    }
    if (this.state !== 'shield' && this.shieldRegenDelay <= 0 && this.shieldAmount < 50) {
      this.shieldAmount = Math.min(50, this.shieldAmount + 16 * dt);
    }
    if (this.state === 'shield') this.shieldRegenDelay = 0.55;
    this.updateVisual(dt);
  }

  integrate(dt) {
    const stage = this.match.stage;
    if (this.grounded) {
      const curTop = this.surface.top;
      this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
      const surf = supportAt(stage, this.pos.x, this.pos.z, curTop + 0.42, curTop - 0.42);
      if (surf) {
        this.surface = surf; this.pos.y = surf.top; this.vel.y = 0;
      } else {
        // walked off the edge
        this.grounded = false; this.surface = null; this.jumpsLeft = this.def.airJumps;
        if (this.state === 'shield' || this.state === 'charge' || this.state === 'attack' || this.state === 'idle' || this.state === 'run') {
          this.state = 'air'; this.attack = null; this.chargeTime = 0; this.stun = 0;
        }
      }
      return;
    }
    const prevY = this.pos.y;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;
    if (this.vel.y <= 0) {
      const surf = supportAt(stage, this.pos.x, this.pos.z, prevY + 0.03, this.pos.y - 0.03);
      if (surf) this.land(surf);
    }
  }

  land(surf) {
    const impact = -this.vel.y;
    const wasState = this.state;
    this.pos.y = surf.top; this.grounded = true; this.surface = surf; this.vel.y = 0;
    this.jumpsLeft = this.def.airJumps; this.fastFall = false; this.airAttackUsed = false; this.airDodged = false;
    if (this.state === 'hitstun') {
      // stay in hitstun, sliding on the ground
    } else if (this.state === 'attack' || this.state === 'dodge') {
      this.state = 'idle'; this.attack = null; this.dodgeTimer = 0;
    } else if (this.state !== 'victory') {
      this.state = 'idle';
    }
    if (impact > 4.5) {
      this.match.fx.ring(new THREE.Vector3(this.pos.x, surf.top + 0.05, this.pos.z), { color: '#ffffff', from: 0.15, to: 0.7 + Math.min(0.5, impact * 0.03), life: 0.25, flat: true });
      this.match.fx.burst(new THREE.Vector3(this.pos.x, surf.top + 0.12, this.pos.z), { count: 5, colors: ['#fff7e0', '#d8c9a8'], speed: 2.6, speedVar: 0.7, up: 1.1, gravity: 3, life: 0.3, size: 0.65, spread: 0.3 });
      this.match.audio.land();
    }
  }

  jump() {
    if (!this.grounded) return;
    this.vel.y = this.def.jump;
    this.grounded = false; this.surface = null; this.state = 'air'; this.fastFall = false;
    this.pos.y += 0.04;
    this.match.fx.ring(new THREE.Vector3(this.pos.x, this.pos.y + 0.06, this.pos.z), { color: '#ffffff', from: 0.18, to: 0.85, life: 0.24, flat: true });
    this.match.fx.burst(new THREE.Vector3(this.pos.x, this.pos.y + 0.1, this.pos.z), { count: 4, colors: ['#ffffff', '#fff2d0'], speed: 2.2, up: 0.5, gravity: 2, life: 0.28, size: 0.6 });
    this.match.audio.jump();
  }

  doubleJump() {
    this.jumpsLeft--; this.vel.y = this.def.jump * 0.9; this.fastFall = false; this.state = 'air';
    this.pos.y += 0.06; this.vel.x *= 0.86; this.vel.z *= 0.86;
    this.match.fx.ring(new THREE.Vector3(this.pos.x, this.pos.y - 0.1, this.pos.z), { color: this.playerColor, from: 0.2, to: 1.05, life: 0.3, flat: true });
    this.match.fx.burst(new THREE.Vector3(this.pos.x, this.pos.y + 0.1, this.pos.z), { count: 7, colors: ['#ffffff', this.def.accent, this.playerColor], speed: 2.8, up: 0.7, gravity: 2.5, life: 0.35, size: 0.65 });
    this.match.audio.doubleJump();
  }

  // ---------------- attacking ----------------
  beginAttack(ad, extra = {}) {
    this.attack = { def: ad, t: 0, hitTargets: new Set(), buffered: false, lunged: false, tick: -1, fired: false, ...extra };
    this.state = 'attack'; this.chargeTime = 0;
  }

  startJab(n, chained = false) {
    n = clamp(n, 1, 3);
    const ad = ATTACKS['jab' + n];
    this.beginAttack(ad);
    this.comboIndex = n < 3 ? n + 1 : 1;
    this.comboTimer = 0.34;
    this.match.audio.swing('jab');
  }

  startDash() {
    this.beginAttack(ATTACKS.dash);
    this.comboIndex = 1; this.comboTimer = 0;
    this.match.audio.swing('dash');
  }

  startGroundAttack(inp) {
    const l = Math.hypot(inp.mx, inp.mz);
    if (l > 0.2) this.faceDir(inp.mx, inp.mz); else this.faceNearest(12);
    const hs = this.horizSpeed();
    const toward = l > 0.2 ? (this.vel.x * inp.mx + this.vel.z * inp.mz) / l : 0;
    if (hs > this.def.speed * 0.58 && toward > this.def.speed * 0.35) {
      this.startDash();
      return;
    }
    const n = this.comboTimer > 0 ? this.comboIndex : 1;
    this.startJab(n);
  }

  startCharge() {
    this.attack = null; this.state = 'charge'; this.chargeTime = 0; this.chargeFxAcc = 0; this.attackCooldown = 0;
    this.match.audio.chargeTick(0);
    this.match.fx.ring(new THREE.Vector3(this.pos.x, this.pos.y + this.height * 0.55, this.pos.z), { color: this.playerColor, from: 0.2, to: 1.0, life: 0.25 });
  }

  startSmash(c) {
    this.faceNearest(13);
    const ad = {
      ...ATTACKS.smash,
      dmg: 14 + 8 * c, base: 8.8 * (1 + 0.25 * c), growth: 0.19 * (1 + 0.15 * c), charge: c,
    };
    this.beginAttack(ad);
    this.comboIndex = 1; this.comboTimer = 0;
    this.stats.smashes++;
    const p = new THREE.Vector3(this.pos.x, this.pos.y + this.height * 0.55, this.pos.z);
    this.match.fx.ring(p, { color: c > 0.6 ? '#ffe36b' : this.playerColor, from: 0.3, to: 2.0 + c * 1.2, life: 0.34 });
    this.match.fx.burst(p, { count: 8 + Math.floor(c * 8), colors: ['#ffffff', '#ffe36b', this.def.accent], speed: 4 + c * 2, up: 2, gravity: 5, life: 0.4, size: 0.7 + c * 0.4 });
    this.match.audio.swing('smash');
    this.match.camShake(Math.max(0.08, 0.2 * c));
  }

  startAirAttack(inp) {
    this.airAttackUsed = true;
    const l = Math.hypot(inp.mx, inp.mz);
    if (l > 0.2) this.faceDir(inp.mx, inp.mz); else this.faceNearest(12);
    this.beginAttack(ATTACKS.air, { spinDir: (inp.mx < -0.2) ? -1 : 1 });
    this.match.audio.swing('air');
  }

  startSpecial(inp) {
    const id = this.def.special.id;
    const ad = SPECIALS['spec_' + id];
    if (!ad) return;
    // aim with held direction, otherwise snap toward the nearest opponent
    this.faceInputOrNearest(inp);
    const dx = this.facing.x, dz = this.facing.z;
    this.beginAttack(ad, { dirX: dx, dirZ: dz });
    if (this.grounded) { this.vel.x *= 0.15; this.vel.z *= 0.15; }
    this.specialCooldown = 0.42;
    this.comboIndex = 1; this.comboTimer = 0;
    this.match.audio.special(id);
  }

  startDodge(inp) {
    const l = Math.hypot(inp.mx, inp.mz);
    this.attack = null; this.chargeTime = 0; this.stun = 0; this.fastFall = false;
    if (this.grounded) {
      if (l > 0.2) { this.vel.x = (inp.mx / l) * 12.5; this.vel.z = (inp.mz / l) * 12.5; this.faceDir(inp.mx, inp.mz); }
      else { this.vel.x = -this.facing.x * 4.6; this.vel.z = -this.facing.z * 4.6; }
      this.dodgeTimer = 0.34; this.invuln = Math.max(this.invuln, 0.25);
      this.match.fx.burst(new THREE.Vector3(this.pos.x, this.pos.y + 0.25, this.pos.z), { count: 6, colors: ['#ffffff', '#d9f2ff'], speed: 3, up: 0.8, gravity: 2, life: 0.28, size: 0.65 });
    } else {
      this.dodgeTimer = 0.32; this.invuln = Math.max(this.invuln, 0.27); this.airDodged = true;
      if (l > 0.2) { const dx = inp.mx / l, dz = inp.mz / l; this.vel.x = dx * 10.5; this.vel.z = dz * 10.5; this.faceDir(dx, dz); }
      else { this.vel.x = this.facing.x * 8.5; this.vel.z = this.facing.z * 8.5; }
      this.vel.y = Math.max(this.vel.y * 0.3, -1.2);
      this.match.fx.ring(this.center(new THREE.Vector3()), { color: this.playerColor, from: 0.25, to: 1.2, life: 0.26 });
    }
    this.state = 'dodge'; this.dodgeCooldown = 0.62;
    this.match.audio.dodge();
  }

  shieldBreak() {
    this.shieldAmount = 0; this.shieldRegenDelay = 2.4; this.state = 'hitstun'; this.stun = 1.55;
    this.grounded = false; this.surface = null; this.attack = null; this.chargeTime = 0; this.dodgeTimer = 0;
    this.pos.y += 0.1;
    this.vel.set(-this.facing.x * 3, 8.6, -this.facing.z * 3);
    const p = this.center(new THREE.Vector3());
    this.match.fx.ring(p, { color: '#8fe8ff', from: 0.25, to: 2.3, life: 0.4 });
    this.match.fx.burst(p, { count: 20, colors: ['#bff4ff', '#ffffff', this.playerColor], speed: 6, up: 3, gravity: 9, life: 0.55, size: 1.0 });
    this.match.audio.shieldBreak();
    this.match.camShake(0.45);
    this.match.hooks.popText(p, 'SHIELD BREAK!', '#9deaff', true);
  }

  updateAttack(dt, inp) {
    const a = this.attack; if (!a) { this.state = this.grounded ? 'idle' : 'air'; return; }
    const ad = a.def; a.t += dt; const t = a.t;
    const isJab = ad.name === 'jab1' || ad.name === 'jab2' || ad.name === 'jab3';

    // buffered jab chains (humans press during an active jab)
    if (this.isHuman && inp.attackPressed && this.grounded && isJab && !a.buffered) {
      a.buffered = true;
    }

    // lunge impulse
    if (ad.lunge && !a.lunged && t >= (ad.lungeAt ?? 0)) {
      a.lunged = true;
      const l = ad.lunge * (ad.smash ? 0.72 + 0.72 * (ad.charge || 0) : 1);
      this.vel.x += this.facing.x * l; this.vel.z += this.facing.z * l;
      if (ad.smash) {
        const p = new THREE.Vector3(this.pos.x, this.pos.y + 0.12, this.pos.z);
        this.match.fx.ring(p, { color: '#fff7d6', from: 0.2, to: 1.3 + (ad.charge || 0), life: 0.26, flat: true });
        this.match.fx.burst(p, { count: 6, colors: ['#ffffff', '#ffe36b'], speed: 4, up: 0.9, gravity: 4, life: 0.3, size: 0.7 });
      }
    }

    // active hitbox
    if (ad.active) {
      const [s, e] = ad.active;
      if (t >= s && t <= e) {
        if (ad.multi) {
          const tick = Math.floor((t - s + 0.0001) / ad.multi);
          if (tick > a.tick) {
            a.tick = tick; a.hitTargets.clear();
            this.match.resolveFighterAttack(this, ad, tick);
            if (ad.special === 'fire') this.fireBreathFx(ad, tick);
          }
        } else {
          this.match.resolveFighterAttack(this, ad, 0);
        }
      }
    }

    // special events
    if (ad.event && !a.fired && t >= ad.eventAt) {
      a.fired = true;
      const dx = a.dirX ?? this.facing.x, dz = a.dirZ ?? this.facing.z;
      this.facing.set(dx, 0, dz);
      const m = this.match;
      if (ad.event === 'fireball') {
        const p = this.center(new THREE.Vector3()); p.x += dx * 0.95; p.z += dz * 0.95; p.y += 0.05;
        m.spawnProjectile('fireball', this, p, dx, dz);
      } else if (ad.event === 'hearts') {
        const p = this.center(new THREE.Vector3()); p.x += dx * 0.9; p.z += dz * 0.9; p.y += 0.18;
        for (const ang of [-0.27, 0, 0.27]) {
          const ca = Math.cos(ang), sa = Math.sin(ang);
          m.spawnProjectile('heart', this, p.clone(), dx * ca - dz * sa, dx * sa + dz * ca, { fan: true });
        }
        m.fx.burst(p, { count: 7, colors: ['#ff8fc7', '#ffd1e8', '#ffffff'], speed: 2.6, up: 1, gravity: 2, life: 0.36, size: 0.6, dir: { x: dx, z: dz }, dirBias: 0.6 });
      } else if (ad.event === 'egg') {
        const p = this.center(new THREE.Vector3()); p.x += dx * 0.55; p.z += dz * 0.55; p.y += this.height * 0.38;
        m.spawnProjectile('egg', this, p, dx, dz);
      } else if (ad.event === 'spore') {
        const c = this.center(new THREE.Vector3());
        const spec = SPECIAL_ATTACK_DEFS.spore;
        m.resolveRadialAttack(this, spec, 3.25, 2.1);
        m.fx.ring(new THREE.Vector3(this.pos.x, this.pos.y + 0.14, this.pos.z), { color: '#8fe8ff', from: 0.3, to: 3.5, life: 0.4, flat: true });
        m.fx.ring(c, { color: '#ff9be0', from: 0.3, to: 3.9, life: 0.36 });
        m.fx.burst(c, { count: 28, colors: ['#8fe8ff', '#ff9be0', '#ffe36b', '#c6a8ff', '#ffffff'], speed: 8.2, speedVar: 0.45, up: 2.8, upVar: 2.2, gravity: 5, life: 0.55, size: 1.1, spread: 0.7, drag: 2.6 });
        if (!this.grounded) {
          this.vel.y = Math.max(this.vel.y, 5.4); this.vel.x *= 0.6; this.vel.z *= 0.6; this.fastFall = false;
        } else this.vel.y = 1.2;
        m.camShake(0.28);
      } else if (ad.event === 'missile') {
        const sp = 17.5;
        this.vel.set(dx * sp, this.grounded ? 2.8 : 5.2, dz * sp);
        if (this.grounded) { this.grounded = false; this.surface = null; this.pos.y += 0.1; }
        this.fastFall = false;
        const c = this.center(new THREE.Vector3());
        m.fx.ring(c, { color: '#7cff8a', from: 0.35, to: 2.2, life: 0.32 });
        m.fx.burst(new THREE.Vector3(this.pos.x - dx * 0.4, this.pos.y + 0.35, this.pos.z - dz * 0.4), { count: 14, colors: ['#b8ffb0', '#ffffff', '#3ed34a'], speed: 5.5, up: 1.6, gravity: 1, life: 0.4, size: 0.9, dir: { x: -dx, z: -dz }, dirBias: 0.9 });
        m.camShake(0.24);
      }
    }

    // missile exhaust + fire breath ticks
    if (ad.special === 'missile' && a.fired && t < 0.55) {
      this.trailAcc += dt;
      if (this.trailAcc > 0.028) {
        this.trailAcc = 0;
        const c = this.center(new THREE.Vector3());
        this.match.fx.burst(new THREE.Vector3(c.x - this.facing.x * 0.45, c.y - 0.1, c.z - this.facing.z * 0.45), { count: 1, colors: ['#d6ffd0', '#8dff98', '#ffffff'], speed: 1.1, speedVar: 0.8, up: 0.6, upVar: 1, gravity: 0.8, life: 0.3, size: 0.85, spread: 0.25, drag: 2.0 });
      }
    }

    if (t >= ad.duration) this.finishAttack();
  }

  fireBreathFx(ad, tick) {
    const m = this.match;
    const c = this.center(new THREE.Vector3());
    const fx = this.facing.x, fz = this.facing.z;
    const flick = 0.86 + Math.random() * 0.25;
    const origin = new THREE.Vector3(c.x + fx * 0.62, c.y - 0.02, c.z + fz * 0.62);
    m.fx.burst(origin, {
      count: 7, colors: ['#ffe36b', '#ffb02e', '#ff7a1f', '#ff4a1f'], speed: 7.2 * flick, speedVar: 0.35,
      up: 0.6, upVar: 1.6, gravity: -2.2, life: 0.36, size: 1.45, spread: 0.38, drag: 2.3, dir: { x: fx, z: fz }, dirBias: 0.9,
    });
    m.fx.ring(new THREE.Vector3(origin.x + fx * 0.4, origin.y, origin.z + fz * 0.4), { color: '#ffb347', from: 0.15, to: 1.2 + tick * 0.08, life: 0.22 });
    m.camShake(0.06);
  }

  finishAttack() {
    const fin = this.attack; if (!fin) return;
    const ad = fin.def; const wasBuffered = fin.buffered;
    this.attack = null;
    this.state = this.grounded ? 'idle' : 'air';
    this.attackCooldown = ad.cool ?? 0.045;
    const isJab = ad.name === 'jab1' || ad.name === 'jab2' || ad.name === 'jab3';
    if (isJab) this.comboTimer = Math.max(this.comboTimer, 0.34);
    if (wasBuffered && this.grounded && isJab) {
      this.startJab(this.comboIndex, true);
      return;
    }
    const holding = this.isCPU ? !!(this.ai && this.ai.holding) : !!(this.input && this.input.attackHeld);
    if (this.grounded && isJab && holding) {
      this.startCharge();
      return;
    }
    if (!isJab) { this.comboIndex = 1; this.comboTimer = 0; }
  }

  // ---------------- CPU brain ----------------
  computeAI(dt) {
    const inp = makeEmptyInput();
    const ai = this.ai, d = this.diff, def = this.def, stage = this.match.stage;
    if (!ai) return inp;
    ai.jumpCd = Math.max(0, ai.jumpCd - dt); ai.attackCd = Math.max(0, ai.attackCd - dt);
    ai.specialCd = Math.max(0, ai.specialCd - dt); ai.dodgeCd = Math.max(0, ai.dodgeCd - dt); ai.chargeCd = Math.max(0, ai.chargeCd - dt);
    ai.think -= dt;
    if (this.state === 'hitstun' || this.state === 'dead' || this.state === 'victory') { ai.holding = false; ai.guardTimer = 0; ai.escapeTimer = 0; return inp; }

    // target selection
    let target = ai.target;
    if (!target || !target.canBeHit() || ai.think <= 0) {
      let best = null, bs = 1e9;
      for (const o of this.match.fighters) {
        if (o === this || !o.canBeHit()) continue;
        const dd = Math.hypot(o.pos.x - this.pos.x, (o.pos.y - this.pos.y) * 0.85, o.pos.z - this.pos.z);
        let score = dd + o.damage * 0.012 + (o === ai.target ? -0.35 : 0) + (o === this.lastHitBy ? -0.25 : 0);
        if (score < bs) { bs = score; best = o; }
      }
      ai.target = target = best;
    }
    if (!target) return inp;

    // ---- off-stage recovery ----
    const supportBelow = supportAt(stage, this.pos.x, this.pos.z, this.pos.y + 0.8, -12);
    const offstage = !this.grounded && !supportBelow;
    if (offstage) {
      ai.holding = false; ai.guardTimer = 0; ai.escapeTimer = 0;
      const dx = -this.pos.x, dz = -this.pos.z * 0.92;
      const l = Math.hypot(dx, dz) || 1;
      inp.mx = dx / l; inp.mz = dz / l;
      if (this.state === 'air') {
        if (this.jumpsLeft > 0 && this.vel.y < 1.0 && ai.jumpCd <= 0) {
          inp.jumpPressed = true; ai.jumpCd = rnd(0.5, 0.8);
        } else if (this.jumpsLeft === 0 && ai.specialCd <= 0 && this.specialCooldown <= 0 && !inp.jumpPressed && this.pos.y < stage.surfaces[0].top + 2.2) {
          if (def.special.id === 'missile' || def.special.id === 'spore') { inp.specialPressed = true; ai.specialCd = 0.9; }
        }
      }
      return inp;
    }

    // ---- active hold for charged smash ----
    if (ai.holding) {
      if (this.state === 'shield' || this.state === 'dodge') { ai.holding = false; }
      else {
        inp.attackHeld = ai.holdTimer > 0;
        if (ai.pressPending) { inp.attackPressed = true; ai.pressPending = false; }
        ai.holdTimer -= dt;
        if (ai.holdTimer <= 0) { ai.holding = false; inp.attackHeld = false; }
      }
    }

    // ---- movement intent ----
    const dx = target.pos.x - this.pos.x, dz = target.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist, nz = dz / dist, dy = target.pos.y - this.pos.y;
    const pref = 1.28 + target.radius * 0.55 + (def.id === 'bowser' ? 0.2 : 0);
    let mx = 0, mz = 0;
    if (dy > 0.85) {
      if (dist > 0.9) { mx = nx; mz = nz; }
    } else if (dy < -1.2) {
      mx = nx; mz = nz;
    } else if (dist > pref) {
      mx = nx; mz = nz;
    } else if (dist < pref * 0.52) {
      mx = -nx * 0.6; mz = -nz * 0.6;
    } else {
      const s = Math.sin(this.match.clock * 1.25 + this.index * 2.1) * 0.55;
      mx = -nz * s; mz = nx * s;
    }
    // keep away from ledges
    if (this.grounded && (mx !== 0 || mz !== 0)) {
      const ml = Math.hypot(mx, mz) || 1;
      const px = this.pos.x + (mx / ml) * 0.95, pz = this.pos.z + (mz / ml) * 0.95;
      const cur = this.surface || stage.surfaces[0];
      const same = supportAt(stage, px, pz, cur.top + 0.3, cur.top - 0.3);
      if (!same) {
        let steer = true;
        if (cur.kind !== 'main') {
          const lower = supportAt(stage, px, pz, cur.top - 0.25, -5);
          if (lower) steer = false; // walking off a side platform toward the main stage is fine
        }
        if (steer) { const cl = Math.hypot(this.pos.x, this.pos.z) || 1; mx = -this.pos.x / cl; mz = -this.pos.z / cl; }
      }
    }
    inp.mx = mx; inp.mz = mz;

    // ---- periodic decisions ----
    if (ai.think <= 0) {
      ai.think = d.think * rnd(0.82, 1.22);
      const vert = Math.abs(dy) < 1.55;
      const meleeDist = 1.52 + this.radius + target.radius + (def.id === 'bowser' ? 0.2 : 0);
      const inMelee = dist < meleeDist && vert;
      const normal = this.state === 'idle' || this.state === 'run' || this.state === 'air';
      const threat = target.state === 'attack' && target.attack && target.attack.def.active && target.attack.t < target.attack.def.active[1] + 0.06;
      if (!ai.holding && this.grounded && threat && dist < 3.1 && ai.dodgeCd <= 0 && (this.state === 'idle' || this.state === 'run' || this.state === 'shield')) {
        if (Math.random() < d.dodgeChance) {
          const side = Math.random() < 0.5 ? 1 : -1;
          let ex = -nx * 0.7 - nz * side * 0.72, ez = -nz * 0.7 + nx * side * 0.72;
          const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;
          const cur = this.surface || stage.surfaces[0];
          if (!supportAt(stage, this.pos.x + ex * 1.35, this.pos.z + ez * 1.35, cur.top + 0.3, cur.top - 0.3)) {
            ex = -this.pos.x; ez = -this.pos.z; const l2 = Math.hypot(ex, ez) || 1; ex /= l2; ez /= l2;
            if (this.pos.x * this.pos.x + this.pos.z * this.pos.z < 1.0) { ex = 0; ez = 0; }
          }
          inp.guardPressed = true; ai.escapeDirX = ex; ai.escapeDirZ = ez; ai.escapeTimer = 0.16; ai.dodgeCd = rnd(0.9, 1.5);
          ai.guardTimer = 0; inp.mx = ex; inp.mz = ez;
        } else if (Math.random() < d.guardProb && this.shieldAmount > 18) {
          ai.guardTimer = rnd(0.22, 0.42);
        }
      } else if (ai.guardTimer > 0 && !threat) {
        ai.guardTimer = 0;
      }

      if (!inp.guardPressed && !ai.holding) {
        if (normal && inMelee) {
          if (ai.attackCd <= 0 && this.attackCooldown <= 0) {
            if (ai.chargeCd <= 0 && this.grounded && Math.random() < d.charge) {
              ai.holding = true; ai.pressPending = false; ai.holdTimer = rnd(d.hold[0], d.hold[1]); ai.chargeCd = rnd(1.1, 2.6);
              inp.attackPressed = true; inp.attackHeld = true;
            } else if (!this.grounded && this.airAttackUsed) {
              // cannot aerial again until landing
            } else {
              inp.attackPressed = true; ai.attackCd = rnd(d.atk[0], d.atk[1]) * (this.grounded ? 0.82 : 1.0);
            }
          } else if (this.specialCooldown <= 0 && ai.specialCd <= 0 && Math.abs(dy) < 1.3 && dist + 0.45 >= def.special.aiRange[0] && Math.random() < d.specialProb * 0.8) {
            inp.specialPressed = true; ai.specialCd = d.specialCd;
          }
        } else if (normal && this.grounded && dy > 0.9 && dist < 3.5 && ai.jumpCd <= 0 && Math.random() < d.jumpChance) {
          inp.jumpPressed = true; ai.jumpCd = rnd(0.55, 0.9);
        } else if (normal && Math.abs(dy) < 2.5 && dist > 0.6 && dist < def.special.aiRange[1] + 1.2 && this.specialCooldown <= 0 && ai.specialCd <= 0) {
          if (dist >= def.special.aiRange[0] - 0.35 && Math.random() < d.specialProb) {
            if (!(def.special.id === 'spore' && dist > 3.1)) {
              inp.specialPressed = true; ai.specialCd = d.specialCd;
            }
          }
        } else if (normal && inMelee && this.specialCooldown <= 0 && ai.specialCd <= 0 && Math.abs(dy) < 1.2 && Math.random() < d.specialProb * 0.5) {
          inp.specialPressed = true; ai.specialCd = d.specialCd;
        }
      }
    }

    // shield hold + escape motion + lock inputs during locked states
    if (this.state === 'shield' || this.state === 'dodge' || this.state === 'charge') {
      inp.attackPressed = false; inp.jumpPressed = false; inp.specialPressed = false;
      if (this.state === 'shield' || this.state === 'dodge') inp.guardPressed = false;
      if (this.state === 'charge') inp.guardPressed = false;
    }
    if (ai.guardTimer > 0) {
      if (this.state === 'shield' && this.shieldAmount < 12) ai.guardTimer = 0;
      else {
        ai.guardTimer -= dt;
        inp.guardHeld = true;
        if (this.state === 'shield' || this.state === 'idle' || this.state === 'run') { inp.mx = 0; inp.mz = 0; }
      }
    }
    if (ai.escapeTimer > 0) {
      inp.mx = ai.escapeDirX; inp.mz = ai.escapeDirZ; ai.escapeTimer -= dt;
    }
    // never run off the edge while just holding guard
    if (this.grounded && this.state === 'shield') { inp.mx = 0; inp.mz = 0; }
    return inp;
  }

  // ---------------- visuals ----------------
  updateVisual(dt) {
    if (this.state === 'dead' || this.eliminated) return;
    const targetYaw = Math.atan2(this.facing.x, this.facing.z);
    this.visualYaw = lerpAngle(this.visualYaw, targetYaw, 1 - Math.exp(-dt * (this.state === 'attack' ? 26 : 17)));
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.visualYaw;

    // bubble
    const bub = this.bubble;
    if (this.state === 'shield') {
      bub.visible = true;
      bub.material.color.set(this.playerColor);
      const k = clamp(this.shieldAmount / 50, 0, 1);
      bub.material.opacity = 0.16 + k * 0.2 + Math.sin(this.match.clock * 12) * 0.025;
      const s = 0.94 + k * 0.07 + Math.sin(this.match.clock * 9) * 0.015;
      bub.scale.set(this.radius * 2.05 * s, this.height * 0.66 * s, this.radius * 2.05 * s);
      bub.rotation.y += dt * 1.4;
    } else if (this.invuln > 0 && this.state !== 'victory') {
      bub.visible = true;
      bub.material.color.set('#fff4b8');
      bub.material.opacity = 0.07 + 0.055 * Math.sin(this.match.clock * 16) ** 2 + Math.min(0.08, this.invuln * 0.03);
      bub.scale.set(this.radius * 2.1, this.height * 0.66, this.radius * 2.1);
      bub.rotation.y += dt * 0.8;
    } else {
      bub.visible = false;
    }

    let pose = this.state;
    const extra = { time: this.match.clock + this.index * 1.37, speed: this.horizSpeed(), vy: this.vel.y };
    if (this.state === 'attack' && this.attack) {
      pose = 'attack';
      extra.attackPose = this.attack.def.pose; extra.attackT = this.attack.t; extra.attackDur = this.attack.def.duration; extra.spinDir = this.attack.spinDir ?? 1;
    } else if (this.state === 'charge') {
      pose = 'charge'; extra.charge = clamp(this.chargeTime, 0, 1);
    } else if (this.state === 'idle' && this.horizSpeed() > 0.8) {
      pose = 'run';
    } else if (this.state === 'run' && this.horizSpeed() < 0.25) {
      pose = 'idle';
    }
    // brief landing/run blend handled by pose names
    poseCharacter(this.rig, { ...extra, pose });
  }

  poseIdle(dt, time, yawOverride = null) {
    if (this.state === 'dead' || this.eliminated) return;
    if (yawOverride !== null) this.visualYaw = lerpAngle(this.visualYaw, yawOverride, 1 - Math.exp(-dt * 5));
    this.model.position.copy(this.pos); this.model.rotation.y = this.visualYaw;
    this.bubble.visible = false;
    poseCharacter(this.rig, { time: time + this.index * 1.37, pose: 'idle', speed: 0, vy: 0 });
  }

  startVictory() {
    this.attack = null; this.chargeTime = 0; this.stun = 0; this.vel.set(0, 0, 0);
    this.grounded = true; this.state = 'victory'; this.bubble.visible = false; this.model.visible = true; this.eliminated = false;
    this.model.position.copy(this.pos); this.model.rotation.y = this.visualYaw;
    this.winTime = 0;
  }
}

// ============ PROJECTILE VISUALS ============
const PGEO = {
  sphere: new THREE.SphereGeometry(1, 16, 12),
  cone: new THREE.ConeGeometry(1, 1, 14),
};
function makeProjectileMesh(type) {
  const group = new THREE.Group();
  const mats = [];
  const add = (color, x, y, z, sx, sy, sz, opts = {}) => {
    const m = new THREE.MeshBasicMaterial({ color, transparent: !!opts.opacity, opacity: opts.opacity ?? 1, depthWrite: !opts.opacity, blending: opts.add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
    mats.push(m);
    const mesh = new THREE.Mesh(opts.geo || PGEO.sphere, m);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    if (opts.rx) mesh.rotation.x = opts.rx; if (opts.ry) mesh.rotation.y = opts.ry; if (opts.rz) mesh.rotation.z = opts.rz;
    group.add(mesh); return mesh;
  };
  if (type === 'fireball') {
    add('#ff6a1a', 0, 0, 0, 0.34, 0.34, 0.34);
    add('#ffd23f', 0, 0, 0.04, 0.21, 0.21, 0.21);
    add('#fff3b0', 0, 0, 0.12, 0.1, 0.1, 0.1);
    add('#ff8a2a', 0, 0, 0, 0.56, 0.56, 0.56, { opacity: 0.24, add: true });
  } else if (type === 'heart') {
    add('#ff4f9e', -0.16, 0.12, 0, 0.19, 0.19, 0.13);
    add('#ff4f9e', 0.16, 0.12, 0, 0.19, 0.19, 0.13);
    add('#ff4f9e', 0, -0.12, 0, 0.27, 0.32, 0.13, { geo: PGEO.cone, rz: Math.PI });
    add('#ffd0e8', -0.18, 0.17, 0.11, 0.055, 0.055, 0.03);
    add('#ff8fc7', 0, 0.04, 0, 0.44, 0.44, 0.2, { opacity: 0.2, add: true });
    group.scale.setScalar(1.16);
  } else if (type === 'egg') {
    add('#fffaf0', 0, 0, 0, 0.27, 0.36, 0.27);
    add('#f3ead6', 0, -0.15, 0, 0.25, 0.21, 0.25);
    add('#42b84a', 0.13, 0.13, 0.225, 0.085, 0.075, 0.05);
    add('#42b84a', -0.12, -0.04, 0.245, 0.08, 0.09, 0.05);
    add('#42b84a', 0.02, -0.22, 0.22, 0.075, 0.065, 0.05);
    add('#42b84a', 0.14, -0.15, 0.16, 0.07, 0.05, 0.06);
  }
  return { group, mats };
}

export class Match {
  constructor(opts) {
    this.stage = opts.stage;
    this.scene = this.stage.scene;
    this.camera = opts.camera;
    this.input = opts.input;
    this.fx = opts.fx;
    this.audio = opts.audio;
    this.hooks = opts.hooks || {};
    this.roster = opts.roster;
    this.stocks = opts.stocks ?? 3;
    this.mode = opts.mode || 'solo';
    this.difficulty = opts.difficulty || 'normal';
    this.fx.setScene(this.scene);
    this.ambient = makeAmbientParticles(this.scene, this.stage.ambient?.colors || ['#ffffff'], 46, this.stage.ambient?.type || 'petal');
    this.projectiles = [];
    const spawns = this.stage.spawns[this.roster.length] || this.stage.spawns[4] || this.stage.spawns[2];
    this.fighters = this.roster.map((cfg, i) => {
      const f = new Fighter(this, cfg, i);
      const [x, z] = spawns[i % spawns.length];
      f.placeAt(x, z);
      return f;
    });
    this.clock = 0; this.fightTime = 0; this.time = 0;
    this.phase = 'intro'; this.phaseTime = 0; this.lastCount = null;
    this.hitStop = 0; this.shake = 0; this.timeScale = 1;
    this.over = false; this.resultsShown = false; this.results = null; this.winner = null;
    this.camDist = 30; this.camLook = new THREE.Vector3(0, 2.6, 0); this.camElev = 0.78;
    this._tmp = new THREE.Vector3();
    this.updateCamera(0.016);
  }

  humanCount() { return this.fighters.filter(f => f.isHuman).length; }

  // ---------- hit resolution ----------
  resolveFighterAttack(f, ad, tick) {
    const a = f.attack; if (!a) return;
    const fx = f.facing.x, fz = f.facing.z;
    for (const o of this.fighters) {
      if (o === f || !o.canBeHit() || a.hitTargets.has(o)) continue;
      let hit = false;
      let dirX = 0, dirZ = 0;
      const dx = o.pos.x - f.pos.x, dz = o.pos.z - f.pos.z;
      const dist = Math.hypot(dx, dz) || 0.0001;
      if (ad.cone) {
        const oy = o.pos.y + o.height * 0.52;
        const hy = f.pos.y + f.height * 0.55;
        const dot = (dx / dist) * fx + (dz / dist) * fz;
        if (dist <= ad.cone.range + o.radius && dot >= Math.cos(ad.cone.half) && Math.abs(oy - hy) <= ad.cone.rangeY + o.height * 0.25) {
          hit = true;
          dirX = fx * 0.72 + (dx / dist) * 0.28; dirZ = fz * 0.72 + (dz / dist) * 0.28;
        }
      } else {
        const hx = f.pos.x + fx * ad.off, hz = f.pos.z + fz * ad.off, hy = f.pos.y + f.height * ad.hitY;
        const oy = o.pos.y + o.height * 0.52;
        const ex = o.pos.x - hx, ey = oy - hy, ez = o.pos.z - hz;
        const rr = ad.hitR + o.radius * 0.92;
        if (ex * ex + ey * ey + ez * ez <= rr * rr) {
          hit = true;
          dirX = dx / dist * 0.62 + fx * 0.38; dirZ = dz / dist * 0.62 + fz * 0.38;
        }
      }
      if (hit) {
        const dl = Math.hypot(dirX, dirZ) || 1; dirX /= dl; dirZ /= dl;
        a.hitTargets.add(o);
        this.applyHit(f, o, ad, dirX, dirZ);
      }
    }
  }

  resolveRadialAttack(f, spec, radius, radiusY) {
    const fcy = f.pos.y + f.height * 0.52;
    for (const o of this.fighters) {
      if (o === f || !o.canBeHit()) continue;
      const dx = o.pos.x - f.pos.x, dz = o.pos.z - f.pos.z;
      const dist = Math.hypot(dx, dz) || 0.0001;
      const ocy = o.pos.y + o.height * 0.52;
      if (dist <= radius + o.radius && Math.abs(ocy - fcy) <= radiusY + o.height * 0.35) {
        let nx = dx / dist, nz = dz / dist;
        this.applyHit(f, o, spec, nx, nz);
      }
    }
  }

  applyHit(attacker, target, spec, dirX, dirZ, opts = {}) {
    if (!target.canBeHit() || target.state === 'victory') return false;
    const dl = Math.hypot(dirX, dirZ); if (dl < 1e-4) { dirX = attacker.facing.x; dirZ = attacker.facing.z; } else { dirX /= dl; dirZ /= dl; }
    const dmg = spec.dmg * (opts.dmgMul ?? 1);
    const hitPoint = target.center(new THREE.Vector3());
    hitPoint.x -= dirX * target.radius * 0.25; hitPoint.z -= dirZ * target.radius * 0.25;

    // ---- shield ----
    if (target.state === 'shield') {
      const sd = dmg * 1.7 + 3.2;
      target.shieldAmount -= sd; target.shieldRegenDelay = 0.6;
      target.vel.x += dirX * spec.base * 0.26; target.vel.z += dirZ * spec.base * 0.26;
      this.fx.burst(hitPoint, { count: 8, colors: ['#bff4ff', '#ffffff', target.playerColor], speed: 4.6, up: 1.1, gravity: 2.5, life: 0.3, size: 0.75, dir: { x: -dirX, z: -dirZ }, dirBias: 0.8 });
      this.fx.ring(hitPoint, { color: '#9deaff', from: 0.2, to: 1.0, life: 0.22 });
      this.audio.shield();
      this.hitStop = Math.max(this.hitStop, 0.024);
      this.camShake(0.12);
      if (target.shieldAmount <= 0) { target.shieldAmount = 0; target.shieldBreak(); }
      return true;
    }

    // ---- damage & knockback ----
    target.damage = Math.min(999, target.damage + dmg);
    attacker.stats.damageDealt += dmg;
    const combo = (this.time - target.lastHitAt) < 1.05 ? (target.comboCount || 0) + 1 : 1;
    target.comboCount = combo; target.lastHitAt = this.time;
    if (combo > target.stats.maxCombo) target.stats.maxCombo = combo;

    const kb = Math.max(4.2, ((spec.base ?? 5) + (spec.growth ?? 0.05) * target.damage) * attacker.def.power / target.def.weight) * (opts.kbMul ?? 1);
    const angle = spec.angle ?? 0.35;
    const cosA = Math.cos(angle), sinA = Math.sin(angle);
    target.vel.x = dirX * kb * cosA; target.vel.z = dirZ * kb * cosA;
    target.vel.y = Math.max(2.5, kb * sinA + 1.3);
    if (target.grounded) {
      target.pos.y += 0.06; target.grounded = false; target.surface = null; target.fastFall = false;
    }
    target.jumpsLeft = target.def.airJumps;
    target.state = 'hitstun'; target.stun = clamp(0.12 + kb * 0.023, 0.16, 1.5);
    target.attack = null; target.chargeTime = 0; target.dodgeTimer = 0; target.comboIndex = 1; target.comboTimer = 0;
    target.shieldRegenDelay = Math.max(target.shieldRegenDelay, 0.8);
    target.hitFlash = 1; target.lastHitBy = attacker; target.lastHitTime = this.time;

    const power = clamp((kb - 7) / 23, 0, 1);
    this.fx.burst(hitPoint, {
      count: Math.round(6 + power * 13 + combo * 1.5), colors: ['#ffffff', '#ffe36b', attacker.def.color, attacker.def.accent],
      speed: 4.6 + power * 5.2, up: 2.2 + power * 2.2, gravity: 11, life: 0.36 + power * 0.2, size: 0.72 + power * 0.6,
      spread: 0.28, dir: { x: dirX, z: dirZ }, dirBias: 0.55,
    });
    this.fx.ring(hitPoint, { color: power > 0.48 ? '#fff1a8' : attacker.playerColor, from: 0.2, to: 0.95 + power * 1.35, life: 0.23 + power * 0.1 });
    this.audio.hit(clamp((kb - 4) / 26 + (attacker.isHuman ? 0.05 : 0), 0.12, 0.96));
    this.hitStop = Math.max(this.hitStop, 0.024 + power * 0.052);
    this.camShake(0.07 + power * 0.36);
    if (this.hooks.pop) {
      const label = '+' + (Math.abs(dmg - Math.round(dmg)) < 0.05 ? Math.round(dmg) : dmg.toFixed(1)) + '%';
      this.hooks.pop(new THREE.Vector3(hitPoint.x, hitPoint.y + target.height * 0.32, hitPoint.z), label, power > 0.45 ? '#ffe36b' : '#ffffff', power > 0.42 || dmg >= 8, combo);
    }
    if (combo >= 2 && this.hooks.combo) this.hooks.combo(target, combo);
    return true;
  }

  // ---------- projectiles ----------
  spawnProjectile(type, owner, pos, dx, dz, extra = {}) {
    const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    let p;
    if (type === 'fireball') {
      p = { type, pos: pos.clone(), vel: new THREE.Vector3(dx * 15.5, 3.1, dz * 15.5), gravity: 17, bounces: 3, radius: 0.34, life: 2.1, spec: SPECIAL_ATTACK_DEFS.fireball };
    } else if (type === 'heart') {
      p = { type, pos: pos.clone(), vel: new THREE.Vector3(dx * 14 * (extra.fan ? 1 : 1.02), 0, dz * 14 * (extra.fan ? 1 : 1.02)), gravity: 0, bounces: 0, radius: 0.3, life: 1.25, spec: SPECIAL_ATTACK_DEFS.heart, fan: !!extra.fan };
    } else {
      p = { type, pos: pos.clone(), vel: new THREE.Vector3(dx * 10.4, 8.5, dz * 10.4), gravity: 23, bounces: 0, radius: 0.36, life: 2.6, spec: SPECIAL_ATTACK_DEFS.egg };
    }
    p.owner = owner; p.time = 0; p.trail = 0; p.spin = Math.random() * 7; p.startLen = Math.hypot(dx, dz);
    const mesh = makeProjectileMesh(type);
    p.mesh = mesh.group; p.mats = mesh.mats;
    p.mesh.position.copy(p.pos);
    p.mesh.rotation.y = Math.atan2(dx, dz);
    this.scene.add(p.mesh);
    this.projectiles.push(p);
    if (this.projectiles.length > 16) { const old = this.projectiles.shift(); this.disposeProjectile(old); }
    return p;
  }

  disposeProjectile(p) {
    if (!p) return;
    if (p.mesh && p.mesh.parent) p.mesh.parent.remove(p.mesh);
    for (const m of p.mats || []) m.dispose();
    p.dead = true;
  }
  removeProjectileAt(i) { const p = this.projectiles[i]; this.projectiles.splice(i, 1); this.disposeProjectile(p); }

  projectilePoof(p) {
    const c = p.pos;
    if (p.type === 'egg') {
      this.fx.ring(c, { color: '#fff7d6', from: 0.2, to: 1.5, life: 0.28 });
      this.fx.burst(c, { count: 13, colors: ['#fffaf0', '#ffe36b', '#7fe07f', '#ffffff'], speed: 4.8, up: 2.4, gravity: 9, life: 0.4, size: 0.85, spread: 0.25 });
    } else if (p.type === 'fireball') {
      this.fx.burst(c, { count: 7, colors: ['#ffd23f', '#ff8a2a', '#ff5a1f'], speed: 2.8, up: 1.2, gravity: 2, life: 0.3, size: 0.85, spread: 0.15 });
    } else {
      this.fx.burst(c, { count: 4, colors: ['#ff8fc7', '#ffd0e8', '#ffffff'], speed: 2, up: 1, gravity: 2, life: 0.26, size: 0.65, spread: 0.12 });
    }
  }

  updateProjectiles(dt) {
    const stage = this.stage, b = stage.blast;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt; p.time += dt; p.trail += dt;
      if (p.life <= 0) { this.projectilePoof(p); this.removeProjectileAt(i); continue; }
      const prevY = p.pos.y;
      if (p.gravity > 0) p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);

      // trails
      if (p.trail > (p.type === 'fireball' ? 0.035 : 0.055)) {
        p.trail = 0;
        if (p.type === 'fireball') this.fx.burst(p.pos, { count: 1, colors: ['#ffd23f', '#ff8a2a', '#ff5a1f'], speed: 0.7, speedVar: 0.8, up: 0.6, upVar: 0.8, gravity: -1.4, life: 0.3, size: 0.95, spread: 0.16, drag: 2.2 });
        else if (p.type === 'heart') this.fx.burst(p.pos, { count: 1, colors: ['#ff9ccc', '#ffd0e8', '#ffffff'], speed: 0.55, speedVar: 0.7, up: 0.4, upVar: 0.6, gravity: -0.5, life: 0.3, size: 0.55, spread: 0.14, drag: 2 });
        else this.fx.burst(p.pos, { count: 1, colors: ['#fff7e0', '#ffe0a0'], speed: 0.4, speedVar: 0.4, up: 0.2, upVar: 0.4, gravity: 0.4, life: 0.25, size: 0.62, spread: 0.14, drag: 2 });
      }

      // bounce / explode on terrain
      let removed = false;
      if (p.gravity > 0 && p.vel.y < 0) {
        const surf = supportAt(stage, p.pos.x, p.pos.z, prevY - p.radius + 0.06, -20);
        if (surf && p.pos.y - p.radius <= surf.top && prevY - p.radius >= surf.top - 0.07) {
          p.pos.y = surf.top + p.radius;
          if (p.bounces > 0 && p.vel.y < -1.4) {
            p.bounces--; p.vel.y = -p.vel.y * 0.58 + 1.15; p.vel.x *= 0.94; p.vel.z *= 0.94;
            this.fx.ring(new THREE.Vector3(p.pos.x, surf.top + 0.04, p.pos.z), { color: '#ffcf5a', from: 0.12, to: 0.7, life: 0.22, flat: true });
            this.fx.burst(new THREE.Vector3(p.pos.x, surf.top + 0.1, p.pos.z), { count: 5, colors: ['#ffd23f', '#ff8a2a', '#ffffff'], speed: 2.8, up: 1.6, gravity: 7, life: 0.28, size: 0.7, spread: 0.15 });
          } else {
            this.projectilePoof(p); this.removeProjectileAt(i); removed = true;
          }
        }
      }
      if (removed) continue;

      // out-of-bounds cleanup
      if (p.pos.x < -b.x - 8 || p.pos.x > b.x + 8 || p.pos.z < b.zBack - 8 || p.pos.z > b.zFront + 8 || p.pos.y < b.bottom - 3 || p.pos.y > b.top + 4) {
        this.removeProjectileAt(i); continue;
      }

      // hit fighters
      let hitSomething = false;
      for (const t of this.fighters) {
        if (t === p.owner || !t.canBeHit() || t.state === 'victory') continue;
        const c = t.center(this._tmp);
        const dx = p.pos.x - c.x, dz = p.pos.z - c.z, dy = p.pos.y - c.y;
        const hr = p.radius + t.radius * 0.92, vr = p.radius + t.height * 0.48;
        if ((dx * dx + dz * dz) / (hr * hr) + (dy * dy) / (vr * vr) <= 1) {
          let nx = p.vel.x, nz = p.vel.z;
          if (Math.hypot(nx, nz) < 0.3) { nx = t.pos.x - p.owner.pos.x; nz = t.pos.z - p.owner.pos.z; }
          const nl = Math.hypot(nx, nz) || 1;
          this.applyHit(p.owner, t, p.spec, nx / nl, nz / nl);
          this.projectilePoof(p); this.removeProjectileAt(i); hitSomething = true; break;
        }
      }
      if (hitSomething) continue;

      // sync mesh
      const m = p.mesh;
      m.position.copy(p.pos);
      if (p.type === 'fireball') { m.rotation.x = p.time * 11 + p.spin; m.rotation.y = p.time * 7; m.rotation.z = p.spin * 0.3; }
      else if (p.type === 'egg') { m.rotation.x = p.time * 8.5 + p.spin; m.rotation.z = Math.sin(p.time * 7 + p.spin) * 0.4; m.rotation.y = Math.atan2(p.vel.x, p.vel.z); }
      else { m.rotation.y = 0; m.rotation.z = Math.sin(p.time * 13 + p.spin) * 0.16; m.rotation.x = Math.sin(p.time * 9 + p.spin) * 0.08; }
    }
  }

  clearProjectiles() {
    for (const p of this.projectiles) this.disposeProjectile(p);
    this.projectiles.length = 0;
  }

  // ---------- KOs & match end ----------
  camShake(v) { this.shake = Math.min(1, Math.max(this.shake, v)); }

  ko(f) {
    if (f.state === 'dead' || f.eliminated) return;
    const b = this.stage.blast;
    const recent = f.lastHitBy && f.lastHitBy !== f && (this.time - f.lastHitTime < 6.5);
    const attacker = recent ? f.lastHitBy : null;
    f.stocks = Math.max(0, f.stocks - 1);
    f.stats.falls++;
    if (attacker) attacker.stats.kos++; else f.stats.selfDestructs++;
    const wasEliminated = f.stocks <= 0;
    // KO burst at a visible edge position
    const kp = new THREE.Vector3(
      clamp(f.pos.x, -b.x + 0.5, b.x - 0.5),
      clamp(f.pos.y, -1.5, 13),
      clamp(f.pos.z, -9, 6)
    );
    const burst = attacker ? attacker.def.color : '#ffffff';
    this.fx.ring(kp, { color: '#fff1a8', from: 0.3, to: 3.8, life: 0.5 });
    this.fx.ring(kp, { color: burst, from: 0.2, to: 2.6, life: 0.42 });
    this.fx.burst(kp, { count: 38, colors: ['#ffffff', '#ffe36b', burst, f.playerColor, '#ff7a3d'], speed: 11, speedVar: 0.5, up: 3.4, upVar: 3.4, gravity: 7, life: 0.85, size: 1.45, spread: 0.5, drag: 2.0 });
    this.audio.ko();
    this.camShake(0.7);
    this.hitStop = Math.max(this.hitStop, 0.085);
    if (this.hooks.ko) this.hooks.ko(f, attacker, wasEliminated);
    if (this.hooks.flash) this.hooks.flash();

    f.damage = 0; f.stocks = Math.max(0, f.stocks);
    f.eliminated = wasEliminated;
    f.state = 'dead'; f.model.visible = false; f.bubble.visible = false;
    f.attack = null; f.chargeTime = 0; f.stun = 0; f.vel.set(0, 0, 0); f.grounded = false; f.surface = null;
    f.respawnTimer = 1.65; f.lastHitBy = null; f.lastHitTime = -99; f.comboCount = 0;
    if (f.ai) { f.ai.holding = false; f.ai.guardTimer = 0; f.ai.escapeTimer = 0; }
    // credit the KO to the attacker (and remove projectile ownership confusion)
    f.placement = this.fighters.filter(o => !o.eliminated).length + 1;
  }

  checkBlast(f) {
    if (f.state === 'dead' || f.eliminated || f.state === 'victory') return;
    const b = this.stage.blast;
    if (f.pos.x < -b.x || f.pos.x > b.x || f.pos.z < b.zBack || f.pos.z > b.zFront || f.pos.y < b.bottom || f.pos.y > b.top) this.ko(f);
  }

  checkEnd() {
    if (this.phase !== 'fight' || this.over) return;
    const remaining = this.fighters.filter(f => !f.eliminated);
    const humansLeft = remaining.some(f => f.isHuman);
    if (remaining.length <= 1 || !humansLeft) this.endMatch();
  }

  endMatch() {
    if (this.over) return;
    this.over = true;
    const ranked = [...this.fighters].sort((a, b) =>
      (Number(a.eliminated) - Number(b.eliminated)) || (b.stocks - a.stocks) || (a.damage - b.damage) || (b.stats.kos - a.stats.kos) || (a.stats.falls - b.stats.falls)
    );
    const winner = ranked[0];
    this.winner = winner;
    this.phase = 'game'; this.phaseTime = 0; this.timeScale = 0.35;
    this.clearProjectiles();
    this.hitStop = 0;
    // freeze everyone, make sure the winner is standing on stage for the victory pose
    for (const f of this.fighters) {
      f.vel.set(0, 0, 0); f.attack = null; f.chargeTime = 0; f.stun = 0; f.bubble.visible = false;
      if (f.ai) { f.ai.holding = false; f.ai.guardTimer = 0; f.ai.escapeTimer = 0; }
    }
    const surf = supportAt(this.stage, winner.pos.x, winner.pos.z, 30, -20) || this.stage.surfaces[0];
    winner.pos.set(clamp(winner.pos.x, -5.5, 5.5), surf.top, clamp(winner.pos.z, -3.5, 1.8));
    winner.grounded = true; winner.surface = surf; winner.eliminated = false;
    winner.facing.set(0, 0, 1);
    winner.visualYaw = 0; winner.model.rotation.y = 0;
    winner.startVictory();
    winner.winTime = 0;
    // celebratory ring
    this.fx.ring(new THREE.Vector3(winner.pos.x, winner.pos.y + 0.08, winner.pos.z), { color: '#ffe36b', from: 0.4, to: 4.2, life: 0.85, flat: true });
    this.fx.burst(new THREE.Vector3(winner.pos.x, winner.pos.y + winner.height, winner.pos.z), { count: 26, colors: ['#ffe36b', winner.def.color, '#ffffff', winner.playerColor], speed: 7, up: 5, gravity: 9, life: 1.1, size: 1.0, spread: 0.5 });
    this.results = {
      winner, rank: ranked, fighters: ranked, duration: this.fightTime, mode: this.mode, stocks: this.stocks,
      humanWon: winner.isHuman, anyHuman: this.fighters.some(f => f.isHuman),
      standings: ranked.map((f, i) => ({ place: i + 1, fighter: f, name: f.def.name, tag: f.tag, isHuman: f.isHuman, stocks: f.stocks, kos: f.stats.kos, falls: f.stats.falls, dealt: f.stats.damageDealt, eliminated: f.eliminated })),
    };
    if (this.hooks.announce) this.hooks.announce('GAME!', 'game');
    if (this.hooks.slowmo) this.hooks.slowmo(true);
  }

  // ---------- phase helpers ----------
  updateIdlePose(dt) {
    for (const f of this.fighters) {
      if (f.state === 'dead' || f.eliminated) continue;
      const yaw = Math.atan2(-f.pos.x * 0.45, 9.5 - f.pos.z);
      f.poseIdle(dt, this.clock, yaw);
    }
  }

  updateGamePhase(dt) {
    this.phaseTime += dt;
    const w = this.winner;
    if (w) {
      const surf = w.surface || this.stage.surfaces[0];
      w.model.position.copy(w.pos); w.model.visible = true;
      w.model.rotation.y = lerpAngle(w.model.rotation.y, 0.12, 1 - Math.exp(-dt * 3.2));
      w.winTime += dt;
      poseCharacter(w.rig, { time: w.winTime, pose: 'victory', speed: 0, vy: 0 });
    }
    this.fx.update(dt);
    this.updateCamera(dt);
    if (this.phaseTime >= 1.85 && !this.resultsShown) {
      this.resultsShown = true;
      if (this.hooks.end) this.hooks.end(this.results);
    }
  }

  // ---------- main update ----------
  update(rawDt) {
    const dt = Math.min(rawDt, 0.045);
    this.clock += dt;
    this.stage.update(dt, this.clock);
    this.ambient.update(dt, this.clock);

    if (this.phase === 'intro') {
      this.phaseTime += dt;
      this.updateIdlePose(dt);
      this.fx.update(dt);
      this.updateCamera(dt);
      if (this.phaseTime >= 0.95) { this.phase = 'countdown'; this.phaseTime = 0; this.lastCount = null; }
      return;
    }
    if (this.phase === 'countdown') {
      this.phaseTime += dt;
      const n = Math.max(1, 3 - Math.floor(this.phaseTime));
      if (n !== this.lastCount) {
        this.lastCount = n;
        if (this.hooks.announce) this.hooks.announce(String(n), 'count');
        this.audio.countdown(n);
        this.camShake(0.08);
      }
      this.updateIdlePose(dt);
      this.fx.update(dt);
      this.updateCamera(dt);
      if (this.phaseTime >= 3.0) {
        this.phase = 'fight'; this.phaseTime = 0; this.time = 0;
        if (this.hooks.announce) this.hooks.announce('SMASH!', 'go');
        this.audio.go();
        this.camShake(0.28);
        this.fx.ring(new THREE.Vector3(0, this.stage.surfaces[0].top + 0.1, 0.4), { color: '#fff3c2', from: 0.4, to: 6.5, life: 0.55, flat: true });
      }
      return;
    }
    if (this.phase === 'game') { this.updateGamePhase(dt); return; }

    // ---- FIGHT ----
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      // let particles and camera keep breathing during the freeze
      this.fx.update(dt);
      this.updateCamera(dt);
      return;
    }
    this.fightTime += dt; this.time += dt;
    for (const f of this.fighters) { if (f.state !== 'dead' && !f.eliminated) f.update(dt); }
    for (const f of this.fighters) { if (f.state === 'dead') f.updateDead(dt); }
    for (const f of this.fighters) this.checkBlast(f);
    this.updateProjectiles(dt);
    this.checkEnd();
    this.fx.update(dt);
    this.updateCamera(dt);
  }

  // ---------- camera ----------
  updateCamera(dt) {
    const cam = this.camera, aspect = cam.aspect || 1.6;
    const portrait = aspect < 0.82;
    const targetFov = portrait ? 46 : 42;
    if (Math.abs(cam.fov - targetFov) > 0.02) { cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix(); }
    const tanV = Math.tan((targetFov * Math.PI / 180) / 2);
    let lookX = 0, lookY = 1.35, lookZ = 0, wanted = 15.5, elev = 0.53;

    if (this.phase === 'game' && this.winner) {
      const w = this.winner;
      lookX = w.pos.x * 0.8; lookY = w.pos.y + w.height * 0.56; lookZ = w.pos.z * 0.62;
      wanted = portrait ? 24 : 12.4; elev = portrait ? 0.5 : 0.38;
    } else {
      let alive = this.fighters.filter(f => !f.eliminated && f.state !== 'dead');
      if (!alive.length) alive = this.fighters.slice();
      let sumX = 0, sumZ = 0, minX = 1e9, maxX = -1e9, maxY = -1e9, minY = 1e9;
      for (const f of alive) {
        sumX += f.pos.x; sumZ += f.pos.z;
        if (f.pos.x < minX) minX = f.pos.x; if (f.pos.x > maxX) maxX = f.pos.x;
        if (f.pos.y > maxY) maxY = f.pos.y; if (f.pos.y < minY) minY = f.pos.y;
      }
      const n = alive.length, cx = sumX / n, cz = sumZ / n;
      lookX = cx * 0.58; lookZ = cz * 0.38;
      lookY = 1.3 + clamp(maxY - 1.2, 0, 6.5) * 0.27;
      const spreadHalf = Math.max(0, (maxX - minX) / 2);
      let halfW = 8.7 + Math.max(0, spreadHalf - 2.2) * 0.72;
      halfW = Math.min(halfW, 13.4);
      if (aspect >= 1.15) {
        wanted = Math.max(14.2, halfW / (aspect * tanV));
        if (maxY - Math.max(1, minY) > 6.5) wanted += 1.2;
        elev = 0.53;
      } else {
        wanted = Math.min(35.5, Math.max(19.5, (halfW - 0.4) / (aspect * tanV)));
        elev = 0.68;
      }
      if (this.phase === 'intro' || this.phase === 'countdown') {
        wanted = Math.max(wanted * 1.28, portrait ? 37 : 21.5);
        elev += 0.12; lookY += 0.45;
      }
    }
    const k = 1 - Math.exp(-dt * (this.phase === 'intro' ? 2.4 : this.phase === 'countdown' ? 2.8 : 3.6));
    this.camLook.x += (lookX - this.camLook.x) * k; this.camLook.y += (lookY - this.camLook.y) * k; this.camLook.z += (lookZ - this.camLook.z) * k;
    this.camDist += (wanted - this.camDist) * k; this.camElev += (elev - this.camElev) * k;
    const ce = Math.cos(this.camElev), se = Math.sin(this.camElev);
    let px = this.camLook.x * 0.72, py = this.camLook.y + se * this.camDist, pz = this.camLook.z + ce * this.camDist;
    if (portrait) { pz += 0.6; }
    this.shake = Math.max(0, this.shake - dt * 2.7);
    const sh = this.shake * this.shake * 1.0 + this.shake * 0.12;
    const rx = (Math.random() - 0.5) * sh, ry = (Math.random() - 0.5) * sh * 0.8, rz = (Math.random() - 0.5) * sh * 0.5;
    cam.position.set(px + rx, py + ry, pz + rz);
    cam.lookAt(this.camLook.x + rx * 0.22, this.camLook.y + ry * 0.22, this.camLook.z);
  }
}

export { ATTACKS, SPECIALS };
