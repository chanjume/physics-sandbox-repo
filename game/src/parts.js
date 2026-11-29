// parts.js — every buildable thing in TIMBERFALL, with its price, its look
// and the physics it creates. A part is built by dragging between two
// points (beams, cables) or clicking once (balls, crates, wheels, bombs).

export const MATERIALS = {
  wood:  { name: 'Wood Beam',  cost: 10, stiffness: 0.55, strength: 1200, color: '#b07a3e', edge: '#7a4d1c' },
  steel: { name: 'Steel Beam', cost: 25, stiffness: 1.0,  strength: 2600, color: '#8fa3b5', edge: '#4c5e70' },
  cable: { name: 'Cable',      cost: 6,  stiffness: 0.9,  strength: 1500, color: '#3a3a3a', edge: '#1c1c1c' },
};

export const TOOLS = [
  { id: 'wood',  label: 'Wood Beam',  price: '$10', key: '1', kind: 'beam', material: 'wood' },
  { id: 'steel', label: 'Steel Beam', price: '$25', key: '2', kind: 'beam', material: 'steel' },
  { id: 'cable', label: 'Cable',      price: '$6',  key: '3', kind: 'beam', material: 'cable' },
  { id: 'wheel', label: 'Wheel',      price: '$15', key: '4', kind: 'spawn', spawn: 'wheel' },
  { id: 'motor', label: 'Motor',      price: '$30', key: '5', kind: 'spawn', spawn: 'motor' },
  { id: 'bomb',  label: 'Bomb',       price: '$20', key: '6', kind: 'spawn', spawn: 'bomb' },
  { id: 'ball',  label: 'Iron Ball',  price: '$8',  key: '7', kind: 'spawn', spawn: 'ball' },
  { id: 'crate', label: 'Crate',      price: '$8',  key: '8', kind: 'spawn', spawn: 'crate' },
  { id: 'erase', label: 'Eraser',     price: 'free', key: '9', kind: 'erase' },
  { id: 'grab',  label: 'Grab Hand',  price: 'free', key: '0', kind: 'grab' },
];

export const MAX_BEAM_LEN = 220;
export const MIN_BEAM_LEN = 24;
export const SNAP_RADIUS = 22;

// A beam is two joints held by one constraint. `weak` lets a screenshot
// scene pre-snap a chosen beam mid-collapse.
export function buildBeam(world, x1, y1, x2, y2, material, opts = {}) {
  const m = MATERIALS[material];
  const a = world.addPoint(x1, y1, { mass: 1, radius: 5, kind: 'joint' });
  const b = world.addPoint(x2, y2, { mass: 1, radius: 5, kind: 'joint' });
  const c = world.addConstraint(a, b, {
    stiffness: m.stiffness,
    strength: (opts.weak ? m.strength * 0.35 : m.strength),
    type: material === 'cable' ? 'cable' : 'beam',
    material,
  });
  return { a, b, c };
}

// Join two existing joints with a beam (used by the drag builder).
export function joinBeam(world, a, b, material, opts = {}) {
  const m = MATERIALS[material];
  const c = world.addConstraint(a, b, {
    stiffness: m.stiffness,
    strength: (opts.weak ? m.strength * 0.35 : m.strength),
    type: material === 'cable' ? 'cable' : 'beam',
    material,
  });
  return c;
}

export function spawnBall(world, x, y) {
  return world.addCircle(x, y, 16, { mass: 2.4, kind: 'ball', color: '#5b6470', restitution: 0.3 });
}

export function spawnCrate(world, x, y) {
  // A crate is four corner joints in a rigid little frame.
  const s = 17;
  const p1 = world.addPoint(x - s, y - s, { mass: 1, radius: 4, kind: 'crate' });
  const p2 = world.addPoint(x + s, y - s, { mass: 1, radius: 4, kind: 'crate' });
  const p3 = world.addPoint(x + s, y + s, { mass: 1, radius: 4, kind: 'crate' });
  const p4 = world.addPoint(x - s, y + s, { mass: 1, radius: 4, kind: 'crate' });
  const stiff = { stiffness: 1, strength: 4000, type: 'beam', material: 'crate' };
  world.addConstraint(p1, p2, stiff);
  world.addConstraint(p2, p3, stiff);
  world.addConstraint(p3, p4, stiff);
  world.addConstraint(p4, p1, stiff);
  world.addConstraint(p1, p3, stiff);
  world.addConstraint(p2, p4, stiff);
  return [p1, p2, p3, p4];
}

export function spawnWheel(world, x, y) {
  return world.addCircle(x, y, 20, { mass: 1.6, kind: 'wheel', color: '#22252a', restitution: 0.2 });
}

export function spawnMotor(world, x, y) {
  // A motor is a heavy drum that spins whatever wheel it touches.
  const m = world.addCircle(x, y, 15, { mass: 3, kind: 'motor', color: '#c98a2e', restitution: 0.2 });
  m.angVel = 6;
  return m;
}

export function spawnBomb(world, x, y) {
  const b = world.addCircle(x, y, 13, { mass: 1, kind: 'bomb', color: '#1c1c1c', restitution: 0.4 });
  b.fuse = 1.4;
  b.r = 13;
  return b;
}

// The delivery truck: a plank chassis on two driven wheels. `drive` sets
// how hard its wheels pull; the truck object owns its parts so the game
// can tell when it reaches the goal or falls in the drink.
export function spawnTruck(world, x, y) {
  const chassisA = world.addPoint(x - 34, y - 14, { mass: 2, radius: 5, kind: 'truck' });
  const chassisB = world.addPoint(x + 34, y - 14, { mass: 2, radius: 5, kind: 'truck' });
  const chassisC = world.addPoint(x + 34, y - 40, { mass: 2, radius: 5, kind: 'truck' });
  const chassisD = world.addPoint(x - 34, y - 40, { mass: 2, radius: 5, kind: 'truck' });
  const stiff = { stiffness: 1, strength: 6000, type: 'beam', material: 'truck' };
  world.addConstraint(chassisA, chassisB, stiff);
  world.addConstraint(chassisB, chassisC, stiff);
  world.addConstraint(chassisC, chassisD, stiff);
  world.addConstraint(chassisD, chassisA, stiff);
  world.addConstraint(chassisA, chassisC, stiff);
  world.addConstraint(chassisB, chassisD, stiff);
  const wheelA = world.addCircle(x - 24, y + 2, 15, { mass: 1.4, kind: 'wheel', color: '#22252a' });
  const wheelB = world.addCircle(x + 24, y + 2, 15, { mass: 1.4, kind: 'wheel', color: '#22252a' });
  world.addConstraint(chassisA, wheelA, { stiffness: 0.9, strength: 6000, type: 'beam', material: 'truck' });
  world.addConstraint(chassisB, wheelB, { stiffness: 0.9, strength: 6000, type: 'beam', material: 'truck' });
  return {
    kind: 'truck', points: [chassisA, chassisB, chassisC, chassisD],
    wheels: [wheelA, wheelB], drive: 0, crashed: false,
  };
}

// Drive the truck: nudge each wheel toward a cruising speed instead of
// shoving it every step, so the truck rolls rather than rockets.
export function driveTruck(truck, power) {
  truck.drive = power;
  const maxSpeed = 3.2 * power; // px per step at 60 fps
  for (const w of truck.wheels) {
    const vx = w.x - w.px;
    if (vx < maxSpeed) {
      w.px -= 0.18 * power;
      w.angVel += 0.02 * power;
    }
  }
  for (const p of truck.points) {
    const vx = p.x - p.px;
    if (vx < maxSpeed) p.px -= 0.06 * power;
  }
}
