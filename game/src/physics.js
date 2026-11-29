// physics.js — a small Verlet physics engine written for TIMBERFALL.
// Points carry the motion, constraints carry the structure, circles carry
// the loose stuff (balls, crates, wheels). Nothing here is copied from any
// engine: gravity, relaxation and breaking are all hand-rolled.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GRAVITY = 1500; // px / s^2

export class World {
  constructor() {
    this.points = [];      // {x,y,px,py,pinned,mass,radius,kind}
    this.constraints = []; // {a,b,rest,stiffness,strength,type,material,broken}
    this.circles = [];     // {x,y,px,py,r,mass,kind,angle,angVel,restitution}
    this.ground = [];      // {x1,y1,x2,y2}
    this.broken = [];      // constraints broken this step (for effects)
    this.contacts = [];    // {x,y,hard} impact points this step (for sound)
    this.time = 0;
  }

  addPoint(x, y, opts = {}) {
    const p = {
      x, y, px: x, py: y, pinned: !!opts.pinned,
      mass: opts.mass ?? 1, radius: opts.radius ?? 4, kind: opts.kind ?? 'joint',
    };
    this.points.push(p);
    return p;
  }

  addConstraint(a, b, opts = {}) {
    const rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    const c = {
      a, b, rest, stiffness: opts.stiffness ?? 1,
      strength: opts.strength ?? 900, type: opts.type ?? 'beam',
      material: opts.material ?? 'wood', broken: false,
    };
    this.constraints.push(c);
    return c;
  }

  addCircle(x, y, r, opts = {}) {
    const c = {
      x, y, px: x, py: y, r, mass: opts.mass ?? r / 10,
      kind: opts.kind ?? 'ball', angle: 0, angVel: 0,
      restitution: opts.restitution ?? 0.35, color: opts.color ?? '#d94f30',
    };
    this.circles.push(c);
    return c;
  }

  setGround(segments) { this.ground = segments; }

  removePoint(p) {
    this.constraints = this.constraints.filter((c) => c.a !== p && c.b !== p);
    const i = this.points.indexOf(p);
    if (i >= 0) this.points.splice(i, 1);
  }

  removeCircle(c) {
    const i = this.circles.indexOf(c);
    if (i >= 0) this.circles.splice(i, 1);
  }

  nearestPoint(x, y, maxDist) {
    let best = null; let bestD = maxDist;
    for (const p of this.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  step(dt) {
    this.time += dt;
    this.broken.length = 0;
    this.contacts.length = 0;
    // Fresh load tally for this step: each relaxation adds the correction
    // it had to apply, so a beam carrying weight accrues load.
    for (const c of this.constraints) c.load = 0;
    const sub = 2;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      this.integrate(h);
      for (let i = 0; i < 6; i++) this.relaxConstraints();
      this.collideGround();
      this.collideBeams();
      this.collideCircles();
    }
    this.breakOverstressed();
  }

  integrate(h) {
    for (const p of this.points) {
      if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * 0.999;
      const vy = (p.y - p.py) * 0.999;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + GRAVITY * h * h;
    }
    for (const c of this.circles) {
      const vx = (c.x - c.px) * 0.995;
      const vy = (c.y - c.py) * 0.995;
      c.px = c.x; c.py = c.y;
      c.x += vx;
      c.y += vy + GRAVITY * h * h;
      c.angle += c.angVel * h;
      c.angVel *= 0.995;
    }
  }

  relaxConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      // Cables only pull, never push.
      if (c.type === 'cable' && dist <= c.rest) continue;
      const diff = (dist - c.rest) / dist;
      const wa = c.a.pinned ? 0 : 1 / c.a.mass;
      const wb = c.b.pinned ? 0 : 1 / c.b.mass;
      const sum = wa + wb;
      if (sum === 0) continue;
      // Move each end by its share of the full positional error, scaled
      // by the material stiffness (1 = rigid, less = springy). A circle
      // endpoint (a wheel) carries its previous position with it, or the
      // correction would read as phantom velocity on its next step.
      const offx = dx * diff * c.stiffness;
      const offy = dy * diff * c.stiffness;
      c.load = (c.load ?? 0) + Math.hypot(offx, offy);
      const shove = (ep, sx, sy) => {
        ep.x += sx; ep.y += sy;
        if ('r' in ep) { ep.px += sx; ep.py += sy; }
      };
      shove(c.a, offx * (wa / sum), offy * (wa / sum));
      shove(c.b, -offx * (wb / sum), -offy * (wb / sum));
    }
  }

  // Tension on a constraint, 0..1 of its breaking strength, for stress colour.
  tensionOf(c) {
    if (c.broken) return 0;
    return Math.min(1.5, ((c.load ?? 0) * 40) / c.strength);
  }

  breakOverstressed() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      if (this.tensionOf(c) >= 1) {
        c.broken = true;
        this.broken.push(c);
      }
    }
    if (this.broken.length > 0) {
      this.constraints = this.constraints.filter((c) => !c.broken);
    }
  }

  collideGround() {
    for (const p of this.points) {
      if (p.pinned) continue;
      this.collidePointWithGround(p, p.radius);
    }
    for (const c of this.circles) this.collideCircleWithGround(c);
  }

  collidePointWithGround(p, r) {
    for (const g of this.ground) {
      const dx = g.x2 - g.x1; const dy = g.y2 - g.y1;
      const len2 = dx * dx + dy * dy || 1;
      const len = Math.sqrt(len2);
      const t = ((p.x - g.x1) * dx + (p.y - g.y1) * dy) / len2;
      let nx; let ny; let dist;
      if (t >= 0 && t <= 1) {
        // One-sided against the line: terrain is solid below it, so the
        // upward normal is the only way out, whichever side the point is on.
        nx = -dy / len; ny = dx / len;
        if (ny > 0) { nx = -nx; ny = -ny; }
        dist = (p.x - g.x1) * nx + (p.y - g.y1) * ny;
      } else {
        // Past an end: a radial push from the nearest endpoint.
        const ex = t < 0 ? g.x1 : g.x2;
        const ey = t < 0 ? g.y1 : g.y2;
        const ox = p.x - ex; const oy = p.y - ey;
        const d = Math.hypot(ox, oy);
        if (d >= r || d < 0.0001) continue;
        nx = ox / d; ny = oy / d;
        dist = d;
      }
      if (dist >= r) continue;
      const vx = p.x - p.px; const vy = p.y - p.py;
      const push = r - dist;
      p.x += nx * push; p.y += ny * push;
      const vn = vx * nx + vy * ny;
      if (vn < -120) this.contacts.push({ x: p.x, y: p.y, hard: true });
      p.px = p.x - vx * 0.86 + nx * vn * 0.35;
      p.py = p.y - vy * 0.86 + ny * vn * 0.35;
    }
  }

  collideCircleWithGround(c) {
    for (const g of this.ground) {
      const dx = g.x2 - g.x1; const dy = g.y2 - g.y1;
      const len2 = dx * dx + dy * dy || 1;
      const len = Math.sqrt(len2);
      const t = ((c.x - g.x1) * dx + (c.y - g.y1) * dy) / len2;
      let nx; let ny; let dist;
      if (t >= 0 && t <= 1) {
        // One-sided, as above: always push back above the terrain line.
        nx = -dy / len; ny = dx / len;
        if (ny > 0) { nx = -nx; ny = -ny; }
        dist = (c.x - g.x1) * nx + (c.y - g.y1) * ny;
      } else {
        const ex = t < 0 ? g.x1 : g.x2;
        const ey = t < 0 ? g.y1 : g.y2;
        const ox = c.x - ex; const oy = c.y - ey;
        const d = Math.hypot(ox, oy);
        if (d >= c.r || d < 0.0001) continue;
        nx = ox / d; ny = oy / d;
        dist = d;
      }
      if (dist >= c.r) continue;
      const vx = c.x - c.px; const vy = c.y - c.py;
      const push = c.r - dist;
      c.x += nx * push; c.y += ny * push;
      const vn = vx * nx + vy * ny;
      if (vn < -160) this.contacts.push({ x: c.x, y: c.y, hard: true });
      // Roll: tangential velocity spins the wheel.
      const tx = -ny; const ty = nx;
      const vt = vx * tx + vy * ty;
      c.angVel += (vt / c.r) * 0.12;
      c.px = c.x - (vx - nx * vn * (1 + c.restitution)) * 0.92;
      c.py = c.y - (vy - ny * vn * (1 + c.restitution)) * 0.92;
    }
  }

  // Wheels, balls and loose joints can rest on beams, not just on the
  // ground: a bridge deck is a beam, and the truck drives on it. The
  // body's weight is handed into the beam's ends, so a loaded beam strains
  // and a weak one snaps under the truck.
  collideBeams() {
    for (const c of this.constraints) {
      if (c.broken || c.type !== 'beam') continue;
      for (const b of this.circles) this.collideBodyWithBeam(b, c, b.r);
      for (const p of this.points) {
        if (p.pinned || p === c.a || p === c.b) continue;
        this.collideBodyWithBeam(p, c, p.radius);
      }
    }
  }

  collideBodyWithBeam(body, c, r) {
    const dx = c.b.x - c.a.x;
    const dy = c.b.y - c.a.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((body.x - c.a.x) * dx + (body.y - c.a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = c.a.x + dx * t;
    const cy = c.a.y + dy * t;
    const ox = body.x - cx;
    const oy = body.y - cy;
    const d = Math.hypot(ox, oy);
    if (d < r && d > 0.0001) {
      const push = (r - d) / d;
      const vx = body.x - body.px;
      const vy = body.y - body.py;
      body.x += ox * push;
      body.y += oy * push;
      const nx = ox / d;
      const ny = oy / d;
      const vn = vx * nx + vy * ny;
      if (vn < -160) this.contacts.push({ x: body.x, y: body.y, hard: true });
      // Hand the body's weight into the beam: press its ends down a little
      // in proportion to where the body sits along the beam, and count the
      // weight straight into the beam's load, so a loaded beam strains and
      // a weak one snaps. Only positions move, never previous positions:
      // shoving the velocity would pile up and drag the bridge down.
      const press = (r - d) * 0.15;
      if (!c.a.pinned) c.a.y += press * (1 - t);
      if (!c.b.pinned) c.b.y += press * t;
      c.load = (c.load ?? 0) + (body.mass ?? 1) * 1.5;
      body.px = body.x - vx * 0.9 + nx * vn * 0.3;
      body.py = body.y - vy * 0.9 + ny * vn * 0.3;
    }
  }

  collideCircles() {
    const cs = this.circles;
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const a = cs[i]; const b = cs[j];
        const dx = b.x - a.x; const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (d < min && d > 0.0001) {
          const push = (min - d) / d / 2;
          // Move previous positions along too, or the shove becomes velocity.
          a.x -= dx * push; a.y -= dy * push; a.px -= dx * push; a.py -= dy * push;
          b.x += dx * push; b.y += dy * push; b.px += dx * push; b.py += dy * push;
        }
      }
    }
  // Circles shove loose points out of the way — but never a wheel: a
  // rolling wheel must not shove the bridge joints it drives over.
  for (const c of cs) {
    if (c.kind === 'wheel') continue;
    for (const p of this.points) {
      if (p.pinned) continue;
      const dx = p.x - c.x; const dy = p.y - c.y;
      const d = Math.hypot(dx, dy);
      const min = c.r + p.radius;
      if (d < min && d > 0.0001) {
        const push = (min - d) / d;
        p.x += dx * push; p.y += dy * push;
        p.px += dx * push; p.py += dy * push;
      }
    }
  }
  }

  // Radial blast: shove points and circles, snap weak constraints nearby.
  explode(x, y, radius, power) {
    for (const p of this.points) {
      if (p.pinned) continue;
      const dx = p.x - x; const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const f = (1 - d / radius) * power;
        p.px -= (dx / d) * f;
        p.py -= (dy / d) * f;
      }
    }
    for (const c of this.circles) {
      const dx = c.x - x; const dy = c.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const f = (1 - d / radius) * power * 0.7;
        c.px -= (dx / d) * f;
        c.py -= (dy / d) * f;
        c.angVel += (Math.random() - 0.5) * 8;
      }
    }
    for (const c of this.constraints) {
      const mx = (c.a.x + c.b.x) / 2; const my = (c.a.y + c.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.8) {
        c.broken = true;
        this.broken.push(c);
      }
    }
    if (this.broken.length > 0) {
      this.constraints = this.constraints.filter((c) => !c.broken);
    }
  }
}
