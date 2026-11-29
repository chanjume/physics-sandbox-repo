// shots.js — deterministic screenshot scenes for the four dossier images.
// Each shot rebuilds its level from scratch, lays out a fixed scene, then
// runs a fixed number of physics steps, so the render the browser captures
// is the same every time. ?shot=cover|build|drive|boom in the page URL.

import { joinBeam, spawnBomb, spawnCrate, spawnBall } from './parts.js';

// Reuse the level's pinned anchor joint when one sits at (x, y).
function anchorPoint(w, x, y) {
  const p = w.nearestPoint(x, y, 2);
  if (p) return p;
  return w.addPoint(x, y, { pinned: true, mass: 1, radius: 5, kind: 'anchor' });
}

// An under-deck truss across the creek: the deck at y=560 is clear for the
// truck to drive on, and the Warren truss hangs below it into the creek.
// The cover scene builds a beginner's mistake on purpose: the middle bay
// has no bracing under it, so when its weak deck beam snaps the whole bay
// swings down and the truck drops with it.
function buildCreekBridge(game, weakMiddle) {
  const w = game.world;
  const xs = [470, 555, 640, 725, 810];
  const deck = xs.map((x, i) => (i === 0 || i === 4 ? anchorPoint(w, x, 560) : w.addPoint(x, 560, { mass: 1, radius: 5, kind: 'joint' })));
  const bottom = xs.map((x, i) => (i === 0 || i === 4 ? anchorPoint(w, x, 610) : w.addPoint(x, 610, { mass: 1, radius: 5, kind: 'joint' })));
  for (let i = 0; i < 4; i++) {
    joinBeam(w, deck[i], deck[i + 1], 'wood', { weak: weakMiddle && i === 2 });
    joinBeam(w, bottom[i], bottom[i + 1], 'wood');
  }
  // Verticals and diagonals everywhere except the middle bay when the
  // scene is meant to collapse there.
  const braced = weakMiddle ? [0, 3] : [0, 1, 2, 3];
  for (const i of braced) {
    joinBeam(w, deck[i], bottom[i], 'wood');
    joinBeam(w, deck[i], bottom[i + 1], 'wood');
    joinBeam(w, deck[i + 1], bottom[i], 'wood');
  }
  joinBeam(w, deck[4], bottom[4], 'wood'); // far-right vertical, always
  if (weakMiddle) joinBeam(w, deck[1], bottom[1], 'wood'); // bay 1's right post
}

function buildCanyonHalfBridge(game) {
  const w = game.world;
  // Left half of a canyon bridge: deck + diagonals, ending mid-air.
  const pts = [
    [400, 560], [485, 560], [570, 560], [655, 560],
    [400, 490], [485, 490], [570, 490],
  ].map(([x, y], i) => ((i === 0 || i === 4) ? anchorPoint(w, x, y) : w.addPoint(x, y, { mass: 1, radius: 5, kind: 'joint' })));
  joinBeam(w, pts[0], pts[1], 'wood');
  joinBeam(w, pts[1], pts[2], 'steel');
  joinBeam(w, pts[2], pts[3], 'wood');
  joinBeam(w, pts[4], pts[5], 'steel');
  joinBeam(w, pts[5], pts[6], 'wood');
  joinBeam(w, pts[0], pts[4], 'wood');
  joinBeam(w, pts[1], pts[5], 'steel');
  joinBeam(w, pts[2], pts[6], 'wood');
  joinBeam(w, pts[0], pts[5], 'wood');
  joinBeam(w, pts[1], pts[6], 'wood');
  return pts[3];
}

export function applyShot(game, name) {
  if (name === 'cover') {
    game.resetLevel(0);
    buildCreekBridge(game, true);
    game.setPlaying(true);
    game.drivePower = 1.5;
    // The weak bay snaps around step 46; capture just after, the truck
    // dropped into the V of the collapsed middle bay.
    game.runSteps(80);
    game.setStatus('The middle bay gave way — the truck is going down!');
    return true;
  }
  if (name === 'build') {
    game.resetLevel(1);
    const tip = buildCanyonHalfBridge(game);
    // Ghost preview: the next beam the player is about to lay.
    game.ghost = { x1: tip.x, y1: tip.y, x2: tip.x + 85, y2: tip.y, valid: true, label: '$10' };
    game.selectTool('wood');
    game.setStatus('Half a bridge — wood is cheap, steel holds.');
    return true;
  }
  if (name === 'drive') {
    game.resetLevel(0);
    buildCreekBridge(game, false);
    game.setPlaying(true);
    game.drivePower = 1.7;
    // Mid-bridge at step 60, truss holding, flag ahead.
    game.runSteps(60);
    game.setStatus('Clean crossing — the truss holds!');
    return true;
  }
  if (name === 'boom') {
    game.resetLevel(2);
    // NB: resetLevel replaces game.world, so grab it fresh here.
    const w = game.world;
    const bomb = spawnBomb(w, 950, 520);
    bomb.fuse = 0.05;
    spawnBall(w, 700, 300);
    spawnCrate(w, 300, 520);
    game.setPlaying(true);
    game.runSteps(10);
    game.setStatus('BOOM! The tower is coming down!');
    return true;
  }
  return false;
}
