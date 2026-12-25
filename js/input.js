const BINDINGS = [
  { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], jump: ['Space'], attack: ['KeyF'], special: ['KeyG'], guard: ['KeyH'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], jump: ['Slash'], attack: ['Comma'], special: ['Period'], guard: ['Quote'] },
];
const GAME_KEYS = new Set(BINDINGS.flatMap(b => Object.values(b).flat()));

export class InputHub {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.capture = false;
    this.touch = { x: 0, y: 0, jumpEdge: false, attack: false, attackEdge: false, specialEdge: false, guard: false, guardEdge: false, downEdge: false };
    this.gpPrev = new Map();
    this.gpAxes = new Map();
    window.addEventListener('keydown', (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (this.capture && (GAME_KEYS.has(e.code) || e.code === 'Escape')) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code); this.pressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.down.delete(e.code); });
    window.addEventListener('blur', () => { this.down.clear(); this.touch.attack = false; this.touch.guard = false; this.touch.x = 0; this.touch.y = 0; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.down.clear(); this.touch.attack = false; this.touch.guard = false; this.touch.x = 0; this.touch.y = 0; } });
  }

  endFrame() { this.pressed.clear(); this.touch.jumpEdge = false; this.touch.attackEdge = false; this.touch.specialEdge = false; this.touch.guardEdge = false; this.touch.downEdge = false; }

  _keyInput(idx) {
    const b = BINDINGS[idx] || BINDINGS[0];
    const any = (list, set) => list.some(k => set.has(k));
    let mx = (any(b.right, this.down) ? 1 : 0) - (any(b.left, this.down) ? 1 : 0);
    let mz = (any(b.down, this.down) ? 1 : 0) - (any(b.up, this.down) ? 1 : 0);
    return {
      mx, mz,
      jumpPressed: any(b.jump, this.pressed),
      attackPressed: any(b.attack, this.pressed),
      attackHeld: any(b.attack, this.down),
      specialPressed: any(b.special, this.pressed),
      guardPressed: any(b.guard, this.pressed),
      guardHeld: any(b.guard, this.down),
      downPressed: any(b.down, this.pressed),
    };
  }

  _padInput(pad) {
    if (!pad || !pad.connected) return null;
    const out = { mx: 0, mz: 0, jumpPressed: false, attackPressed: false, attackHeld: false, specialPressed: false, guardPressed: false, guardHeld: false, downPressed: false };
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if (Math.hypot(ax, ay) > 0.24) { out.mx = ax; out.mz = ay; }
    const b = pad.buttons.map(x => x && (x.pressed || x.value > 0.5));
    if (b[14]) out.mx -= 1; if (b[15]) out.mx += 1; if (b[12]) out.mz -= 1; if (b[13]) out.mz += 1;
    out.mx = Math.max(-1, Math.min(1, out.mx)); out.mz = Math.max(-1, Math.min(1, out.mz));
    const prev = this.gpPrev.get(pad.index) || [];
    const edge = (i) => !!b[i] && !prev[i];
    out.jumpPressed = edge(0);
    out.attackPressed = edge(2) || edge(7);
    out.attackHeld = !!b[2] || !!b[7];
    out.specialPressed = edge(1) || edge(6);
    out.guardPressed = edge(4) || edge(5) || edge(3);
    out.guardHeld = !!b[4] || !!b[5] || !!b[3];
    out.downPressed = edge(12) || (out.mz < -0.6 && out.mz > -0.61 && false);
    this.gpPrev.set(pad.index, b);
    return out;
  }

  getPlayer(idx, isHuman) {
    const out = { mx: 0, mz: 0, jumpPressed: false, attackPressed: false, attackHeld: false, specialPressed: false, guardPressed: false, guardHeld: false, downPressed: false };
    if (!isHuman) return out;
    let k = this._keyInput(idx);
    // merge on-screen touch controls into P1
    if (idx === 0) {
      const t = this.touch;
      if (t.x || t.y) { k.mx = t.x; k.mz = t.y; }
      k.jumpPressed = k.jumpPressed || t.jumpEdge;
      k.attackPressed = k.attackPressed || t.attackEdge;
      k.attackHeld = k.attackHeld || t.attack;
      k.specialPressed = k.specialPressed || t.specialEdge;
      k.guardPressed = k.guardPressed || t.guardEdge;
      k.guardHeld = k.guardHeld || t.guard;
      k.downPressed = k.downPressed || t.downEdge;
    }
    out.mx = k.mx; out.mz = k.mz; out.jumpPressed = k.jumpPressed; out.attackPressed = k.attackPressed; out.attackHeld = k.attackHeld;
    out.specialPressed = k.specialPressed; out.guardPressed = k.guardPressed; out.guardHeld = k.guardHeld; out.downPressed = k.downPressed;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[idx];
    const p = this._padInput(pad);
    if (p) {
      if (Math.abs(p.mx) > Math.abs(out.mx)) out.mx = p.mx;
      if (Math.abs(p.mz) > Math.abs(out.mz)) out.mz = p.mz;
      out.jumpPressed = out.jumpPressed || p.jumpPressed;
      out.attackPressed = out.attackPressed || p.attackPressed;
      out.attackHeld = out.attackHeld || p.attackHeld;
      out.specialPressed = out.specialPressed || p.specialPressed;
      out.guardPressed = out.guardPressed || p.guardPressed;
      out.guardHeld = out.guardHeld || p.guardHeld;
      out.downPressed = out.downPressed || p.downPressed;
    }
    // normalize diagonal keyboard movement
    const len = Math.hypot(out.mx, out.mz);
    if (len > 1) { out.mx /= len; out.mz /= len; }
    return out;
  }
}
