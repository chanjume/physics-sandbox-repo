// main.js — TIMBERFALL's game state: levels, budget, scoring, the toolbar,
// the loop, and the screenshot hook (?shot=). The physics lives in
// physics.js, the parts in parts.js, the drawing in render.js.

import { World, mulberry32 } from './physics.js';
import { LEVELS, buildTower } from './levels.js';
import {
  TOOLS, MATERIALS, MAX_BEAM_LEN, MIN_BEAM_LEN,
  buildBeam, joinBeam, spawnBall, spawnCrate, spawnWheel,
  spawnMotor, spawnBomb, spawnTruck, driveTruck,
} from './parts.js';
import { makeRenderer } from './render.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const renderer = makeRenderer(canvas);
const audio = makeAudio();
const rng = mulberry32(20261129);

const SPAWN_COST = { wheel: 15, motor: 30, bomb: 20, ball: 8, crate: 8 };

class Game {
  constructor() {
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.world = new World();
    this.truck = null;
    this.budget = this.level.budget;
    this.score = 0;
    this.tool = TOOLS[0];
    this.playing = false;
    this.drivePower = 1.6;
    this.particles = [];
    this.shake = 0;
    this.ghost = null;
    this.bannerText = '';
    this.statusText = '';
    this.won = false;
    this.lost = false;
    this.elapsed = 0;
    this.maxStress = 0;
    this.towerCrates = [];
    this.buildToolbar();
    this.buildLevelTabs();
    this.input = makeInput(canvas, this);
    this.resetLevel(0);
  }

  // ---- level setup ----

  resetLevel(i) {
    this.levelIndex = i;
    this.level = LEVELS[i];
    this.world = new World();
    this.world.setGround(this.level.terrain);
    this.truck = null;
    this.budget = this.level.budget;
    this.playing = false;
    this.particles = [];
    this.shake = 0;
    this.ghost = null;
    this.won = false;
    this.lost = false;
    this.elapsed = 0;
    this.maxStress = 0;
    this.towerCrates = [];
    this.drivePower = 1.6;
    // Anchor bolts are pinned joints the player builds from.
    for (const a of this.level.anchors) {
      this.world.addPoint(a.x, a.y, { pinned: true, mass: 1, radius: 5, kind: 'anchor' });
    }
    if (this.level.id === 'tower') this.buildTowerLevel();
    else if (this.level.truckStart) this.spawnTruckAtStart();
    this.setStatus(this.level.blurb);
    this.hideBanner();
    this.updateHud();
    this.updateLevelTabs();
  }

  buildTowerLevel() {
    this.towerCrates = buildTower(this.world, { spawnCrate });
  }

  spawnTruckAtStart() {
    if (!this.level.truckStart) return;
    this.truck = spawnTruck(this.world, this.level.truckStart.x, this.level.truckStart.y);
  }

  // ---- building ----

  resolveEndpoint(end) {
    if (end.point) return end.point;
    // Anchor or free spot: a fresh joint (pinned on an anchor).
    const pinned = !!end.anchor;
    return this.world.addPoint(end.x, end.y, { pinned, mass: 1, radius: 5, kind: pinned ? 'anchor' : 'joint' });
  }

  placeBeam(start, end, cost) {
    const a = this.resolveEndpoint(start);
    const b = this.resolveEndpoint(end);
    if (a === b) return;
    if (this.world.constraints.some((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a))) {
      this.setStatus('That beam is already there.');
      return;
    }
    if (cost > this.budget) { this.setStatus('Not enough budget for that beam!'); return; }
    this.budget -= cost;
    joinBeam(this.world, a, b, this.tool.material);
    audio.place();
    this.spawnDust((a.x + b.x) / 2, (a.y + b.y) / 2, 4, '#c9a86a');
    this.updateHud();
  }

  spawnAt(kind, x, y) {
    const cost = SPAWN_COST[kind] ?? 0;
    if (cost > this.budget) { this.setStatus('Not enough budget!'); return; }
    this.budget -= cost;
    if (kind === 'ball') spawnBall(this.world, x, y);
    else if (kind === 'crate') spawnCrate(this.world, x, y);
    else if (kind === 'wheel') spawnWheel(this.world, x, y);
    else if (kind === 'motor') spawnMotor(this.world, x, y);
    else if (kind === 'bomb') spawnBomb(this.world, x, y);
    audio.place();
    this.updateHud();
  }

  eraseAt(x, y) {
    let best = null; let bestD = 30;
    for (const c of this.world.constraints) {
      const mx = (c.a.x + c.b.x) / 2; const my = (c.a.y + c.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { bestD = d; best = { type: 'constraint', c }; }
    }
    for (const c of this.world.circles) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < c.r + 10 && d < bestD + 10) { best = { type: 'circle', c }; break; }
    }
    if (!best) return;
    if (best.type === 'constraint') {
      this.world.constraints = this.world.constraints.filter((c) => c !== best.c);
      this.spawnDust((best.c.a.x + best.c.b.x) / 2, (best.c.a.y + best.c.b.y) / 2, 6, '#8a8f96');
    } else {
      this.world.removeCircle(best.c);
      this.spawnDust(best.c.x, best.c.y, 8, '#8a8f96');
    }
    audio.click();
  }

  // ---- play / scoring ----

  setPlaying(on) {
    this.playing = on;
    document.getElementById('btn-play').textContent = on ? '❚❚ Pause' : '▶ Drive!';
    document.getElementById('btn-play').classList.toggle('playing', on);
  }

  togglePlay() {
    if (this.won || this.lost) { this.resetLevel(this.levelIndex); return; }
    audio.unlock();
    this.setPlaying(!this.playing);
    if (this.playing) this.setStatus('Physics live! Hold on tight…');
  }

  // One fixed step of everything: physics, bombs, truck, particles.
  stepGame(dt) {
    this.elapsed += dt;
    // A won level freezes the world: the victory tableau stays put.
    if (this.won) { this.updateParticles(dt); return; }
    if (this.truck && this.playing) driveTruck(this.truck, this.drivePower);
    this.world.step(dt);
    // Stress meter: the hottest beam right now.
    let peak = 0;
    for (const c of this.world.constraints) peak = Math.max(peak, this.world.tensionOf(c));
    this.maxStress = Math.max(this.maxStress, peak);
    // Broken beams puff sawdust; hard hits thud.
    for (const c of this.world.broken) {
      this.spawnDust((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 10, '#b07a3e');
      audio.snap();
      this.shake = Math.max(this.shake, 5);
    }
    for (const hit of this.world.contacts) if (hit.hard) audio.thud();
    // Bombs: tick the fuse, then blow.
    for (const c of [...this.world.circles]) {
      if (c.kind !== 'bomb') continue;
      c.fuse -= dt;
      if (c.fuse <= 0) {
        this.world.explode(c.x, c.y, 190, 16);
        this.spawnExplosion(c.x, c.y);
        this.world.removeCircle(c);
        audio.boom();
        this.shake = 16;
      }
    }
    // Motors spin nearby wheels.
    for (const c of this.world.circles) {
      if (c.kind !== 'motor') continue;
      for (const w of this.world.circles) {
        if (w.kind === 'wheel' && Math.hypot(w.x - c.x, w.y - c.y) < 70) w.angVel += 2.4 * dt;
      }
    }
    this.updateParticles(dt);
    this.shake = Math.max(0, this.shake - dt * 22);
    this.checkGoals();
  }

  // Run N fixed steps at once (screenshot scenes use this).
  runSteps(n) {
    for (let i = 0; i < n; i++) this.stepGame(1 / 60);
  }

  checkGoals() {
    if (this.won || this.lost) return;
    if (this.truck) {
      const cx = this.truck.points.reduce((s, p) => s + p.x, 0) / 4;
      const cy = this.truck.points.reduce((s, p) => s + p.y, 0) / 4;
      if (this.level.goalX && cx > this.level.goalX) {
        this.won = true;
        const earned = 500 + this.budget * 5 + Math.max(0, Math.round((this.level.par - this.elapsed) * 10));
        this.score += earned;
        this.showBanner('CROSSED!', `+${earned} points — budget left $${this.budget}`);
        audio.win();
        this.setStatus(`Crossed in ${this.elapsed.toFixed(1)}s! Score ${this.score}.`);
        this.setPlaying(false);
      } else if (cy > 640 || this.truck.points.some((p) => p.y > 700)) {
        this.lost = true;
        this.showBanner('SPLASH!', 'The truck went swimming. Rebuild and try again.');
        audio.lose();
        this.setStatus('The truck fell in. Press Space to rebuild.');
        this.setPlaying(false);
      }
    }
    if (this.level.id === 'tower' && this.towerCrates.length > 0) {
      const topY = Math.min(...this.towerCrates.flat().map((p) => p.y));
      if (topY > this.level.toppleY) {
        this.won = true;
        const earned = 600 + this.budget * 5;
        this.score += earned;
        this.showBanner('TOPPLED!', `Tower down below the line — +${earned} points`);
        audio.win();
        this.setStatus('Tower toppled! Score ' + this.score + '.');
        this.setPlaying(false);
      }
    }
  }

  // ---- particles ----

  spawnDust(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x, y, vx: (rng() - 0.5) * 120, vy: -rng() * 90,
        life: 0.7, maxLife: 0.7, color, size: 2 + rng() * 3,
      });
    }
  }

  spawnExplosion(x, y) {
    const colors = ['#ff9a3d', '#ffd23d', '#ff5a3d', '#5a5a5a', '#ffb84d'];
    for (let i = 0; i < 42; i++) {
      const a = rng() * Math.PI * 2;
      const sp = 60 + rng() * 320;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.9, maxLife: 0.9, color: colors[i % colors.length], size: 3 + rng() * 5,
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 500 * dt; p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  // ---- HUD / toolbar ----

  buildToolbar() {
    const bar = document.getElementById('toolbar');
    for (const t of TOOLS) {
      const b = document.createElement('button');
      b.className = 'tool';
      b.id = 'tool-' + t.id;
      b.innerHTML = `${t.label}<small>${t.price} · key ${t.key}</small>`;
      b.onclick = () => { audio.unlock(); this.selectTool(t.id); };
      bar.appendChild(b);
    }
    const play = document.createElement('button');
    play.className = 'tool action';
    play.id = 'btn-play';
    play.textContent = '▶ Drive!';
    play.onclick = () => this.togglePlay();
    bar.appendChild(play);
    const reset = document.createElement('button');
    reset.className = 'tool action';
    reset.textContent = '↺ Reset';
    reset.onclick = () => this.resetLevel(this.levelIndex);
    bar.appendChild(reset);
    this.selectTool('wood');
  }

  buildLevelTabs() {
    const tabs = document.getElementById('level-tabs');
    LEVELS.forEach((lv, i) => {
      const b = document.createElement('button');
      b.id = 'tab-' + lv.id;
      b.textContent = lv.name;
      b.onclick = () => { audio.unlock(); this.resetLevel(i); };
      tabs.appendChild(b);
    });
  }

  updateLevelTabs() {
    LEVELS.forEach((lv, i) => {
      document.getElementById('tab-' + lv.id).classList.toggle('active', i === this.levelIndex);
    });
  }

  selectTool(id) {
    this.tool = TOOLS.find((t) => t.id === id) || TOOLS[0];
    for (const t of TOOLS) {
      document.getElementById('tool-' + t.id).classList.toggle('active', t.id === this.tool.id);
    }
    audio.click();
  }

  setStatus(text) {
    this.statusText = text;
    document.getElementById('stat-status').textContent = text;
  }

  showBanner(main, sub) {
    const b = document.getElementById('banner');
    b.innerHTML = `${main}<small>${sub}</small>`;
    b.classList.remove('hidden');
  }

  hideBanner() { document.getElementById('banner').classList.add('hidden'); }

  updateHud() {
    document.getElementById('stat-budget').textContent = `Budget $${this.budget}`;
    document.getElementById('stat-score').textContent = `Score ${this.score}`;
    const stress = document.getElementById('stat-stress');
    stress.textContent = `Stress ${Math.round(this.maxStress * 100)}%`;
    stress.classList.toggle('hot', this.maxStress > 0.8);
  }

  // ---- main loop ----

  draw() {
    renderer.draw({
      world: this.world, level: this.level, truck: this.truck,
      particles: this.particles, shake: this.shake, ghost: this.ghost,
    });
  }

  loop = (t) => {
    requestAnimationFrame(this.loop);
    const dt = 1 / 60;
    if (this.playing) this.stepGame(dt);
    this.updateHud();
    this.draw();
  };
}

const game = new Game();
window.__timberfall = game; // handy for play-testing in the console

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  document.title = 'TIMBERFALL shot: ' + shot;
  if (applyShot(game, shot)) {
    game.updateHud();
    game.draw();
  }
} else {
  requestAnimationFrame(game.loop);
}
