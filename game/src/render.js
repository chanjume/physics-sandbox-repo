// render.js — draws the whole scene on one canvas: sky, hills, terrain,
// beams that blush red as they strain, wheels, the truck, bombs, dust and
// debris. Every material is drawn, never loaded: no image files, no network.

import { MATERIALS } from './parts.js';

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7fb6dd');
    g.addColorStop(0.55, '#a8cfe8');
    g.addColorStop(1, '#e8d9a8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Sun with a sleepy face, clouds, distant hills.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(1120, 90, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7e08a';
    ctx.beginPath(); ctx.arc(1120, 90, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffffcc';
    for (const [x, y, s] of [[180, 110, 1], [520, 70, 0.8], [860, 150, 1.2]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, 52 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * s, y + 6, 36 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8fb573';
    ctx.beginPath();
    ctx.moveTo(0, 560); ctx.quadraticCurveTo(320, 470, 640, 545);
    ctx.quadraticCurveTo(960, 610, 1280, 500); ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
    ctx.closePath(); ctx.fill();
  }

  function drawTerrain(ground) {
    for (const g of ground) {
      ctx.strokeStyle = '#5d7a45';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(g.x1, g.y1); ctx.lineTo(g.x2, g.y2); ctx.stroke();
      ctx.strokeStyle = '#7da05e';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(g.x1, g.y1 - 3); ctx.lineTo(g.x2, g.y2 - 3); ctx.stroke();
    }
  }

  function stressColor(c, tension) {
    const base = MATERIALS[c.material] || { color: '#888888', edge: '#444444' };
    if (tension < 0.45) return { fill: base.color, edge: base.edge };
    // Blush toward red as the beam nears its breaking point.
    const t = Math.min(1, (tension - 0.45) / 0.55);
    const mix = (a, b) => Math.round(a + (b - a) * t);
    const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    const [r1, g1, b1] = hex(base.color);
    const [r2, g2, b2] = [214, 60, 40];
    return {
      fill: `rgb(${mix(r1, r2)},${mix(g1, g2)},${mix(b1, b2)})`,
      edge: base.edge,
    };
  }

  function drawBeam(c, tension) {
    const { fill, edge } = stressColor(c, tension);
    const dx = c.b.x - c.a.x; const dy = c.b.y - c.a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len; const ny = dx / len;
    if (c.type === 'cable') {
      ctx.strokeStyle = '#2c2c2c';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
      return;
    }
    const half = c.material === 'steel' ? 4 : 6;
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(c.a.x + nx * half, c.a.y + ny * half);
    ctx.lineTo(c.b.x + nx * half, c.b.y + ny * half);
    ctx.lineTo(c.b.x - nx * half, c.b.y - ny * half);
    ctx.lineTo(c.a.x - nx * half, c.a.y - ny * half);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Wood grain, or a steel rivet line.
    if (c.material === 'wood') {
      ctx.strokeStyle = '#8a5a24';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo((c.a.x + c.b.x) / 2 - dx * 0.32, (c.a.y + c.b.y) / 2 - dy * 0.32);
      ctx.lineTo((c.a.x + c.b.x) / 2 + dx * 0.32, (c.a.y + c.b.y) / 2 + dy * 0.32);
      ctx.stroke();
    } else if (c.material === 'steel') {
      ctx.fillStyle = '#d7e2ea';
      ctx.beginPath(); ctx.arc(c.a.x, c.a.y, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(c.b.x, c.b.y, 2, 0, Math.PI * 2); ctx.fill();
    }
    // Joint bolts.
    ctx.fillStyle = '#3a2a14';
    ctx.beginPath(); ctx.arc(c.a.x, c.a.y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(c.b.x, c.b.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawCircleBody(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.kind === 'wheel') {
      ctx.fillStyle = '#22252a';
      ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a8f96';
      ctx.beginPath(); ctx.arc(0, 0, c.r - 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#22252a';
      ctx.lineWidth = 3;
      ctx.rotate(c.angle);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(c.r - 3, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-(c.r - 3), 0); ctx.stroke();
    } else if (c.kind === 'bomb') {
      ctx.fillStyle = '#1c1c1c';
      ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffcf3d';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -c.r); ctx.quadraticCurveTo(6, -c.r - 8, 10, -c.r - 6); ctx.stroke();
      const blink = Math.floor(c.fuse * 6) % 2 === 0;
      ctx.fillStyle = blink ? '#ff5a3d' : '#ffd23d';
      ctx.beginPath(); ctx.arc(10, -c.r - 6, 4, 0, Math.PI * 2); ctx.fill();
    } else if (c.kind === 'motor') {
      ctx.fillStyle = '#c98a2e';
      ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4d12';
      ctx.lineWidth = 2;
      ctx.rotate(c.angle);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(c.r, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-c.r, 0); ctx.stroke();
    } else {
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#00000055';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff44';
      ctx.beginPath(); ctx.arc(-c.r * 0.3, -c.r * 0.3, c.r * 0.35, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawTruck(truck) {
    const [a, b, c, d] = truck.points;
    ctx.fillStyle = '#d94f30';
    ctx.strokeStyle = '#7a2413';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Cab window and a crate of timber on the flatbed.
    ctx.fillStyle = '#bfe3f5';
    ctx.beginPath();
    ctx.moveTo((b.x + c.x) / 2 - 8, (b.y + c.y) / 2 + 4);
    ctx.lineTo((b.x + c.x) / 2 + 12, (b.y + c.y) / 2 + 4);
    ctx.lineTo((b.x + c.x) / 2 + 12, (b.y + c.y) / 2 - 10);
    ctx.lineTo((b.x + c.x) / 2 - 8, (b.y + c.y) / 2 - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b07a3e';
    ctx.fillRect((a.x + d.x) / 2 - 14, (a.y + d.y) / 2 - 12, 26, 10);
    for (const w of truck.wheels) drawCircleBody(w);
  }

  function drawAnchors(anchors) {
    for (const a of anchors) {
      ctx.fillStyle = '#4c5e70';
      ctx.beginPath(); ctx.arc(a.x, a.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d7e2ea';
      ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawFlag(flag, goalX) {
    if (!flag) return;    ctx.strokeStyle = '#2e6b34';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(flag.x, flag.y); ctx.lineTo(flag.x, flag.y - 64); ctx.stroke();
    ctx.fillStyle = '#2e9e44';
    ctx.beginPath();
    ctx.moveTo(flag.x, flag.y - 64); ctx.lineTo(flag.x + 34, flag.y - 54);
    ctx.lineTo(flag.x, flag.y - 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e6b34';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.fillText('GOAL', flag.x - 8, flag.y - 70);
    if (goalX) {
      ctx.strokeStyle = '#2e9e4466';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(goalX, flag.y); ctx.lineTo(goalX, flag.y - 90); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(ghost) {
    if (!ghost) return;
    ctx.strokeStyle = ghost.valid ? '#ffffffcc' : '#ff5a3dcc';
    ctx.lineWidth = 5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(ghost.x1, ghost.y1); ctx.lineTo(ghost.x2, ghost.y2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.fillText(ghost.label, (ghost.x1 + ghost.x2) / 2 + 8, (ghost.y1 + ghost.y2) / 2 - 8);
  }

  function draw(state) {
    ctx.save();
    if (state.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawSky();
    drawTerrain(state.level.terrain);
    drawAnchors(state.level.anchors);
    drawFlag(state.level.flag, state.level.goalX);
    if (state.level.toppleY) {
      ctx.strokeStyle = '#d94f30';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(0, state.level.toppleY); ctx.lineTo(W, state.level.toppleY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d94f30';
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.fillText('TOPPLE LINE — knock the tower below this', 24, state.level.toppleY - 8);
    }
    for (const c of state.world.constraints) drawBeam(c, state.world.tensionOf(c));
    for (const p of state.world.points) {
      if (p.kind === 'crate') {
        ctx.fillStyle = '#c98a2e';
        ctx.strokeStyle = '#7a4d12';
        ctx.lineWidth = 1.5;
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        ctx.strokeRect(p.x - 4, p.y - 4, 8, 8);
      }
    }
    for (const c of state.world.circles) {
      if (state.truck && state.truck.wheels.includes(c)) continue;
      drawCircleBody(c);
    }
    if (state.truck) drawTruck(state.truck);
    drawParticles(state.particles);
    drawGhost(state.ghost);
    ctx.restore();
  }

  return { draw };
}
