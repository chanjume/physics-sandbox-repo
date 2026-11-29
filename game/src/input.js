// input.js — mouse and keyboard for the sandbox: drag to lay beams between
// joints and anchors, click to drop parts, drag a loose piece to shove it,
// right tool for the job via hotkeys 1-0.

import { TOOLS, MAX_BEAM_LEN, MIN_BEAM_LEN, SNAP_RADIUS, MATERIALS } from './parts.js';

export function makeInput(canvas, game) {
  let dragStart = null;   // {x, y, point} when a beam drag begins
  let grabbed = null;     // point or circle being dragged by the hand
  let mouse = { x: 0, y: 0, down: false };

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }

  function snapTarget(x, y) {
    // Prefer an existing joint, then a level anchor, then a free point.
    const p = game.world.nearestPoint(x, y, SNAP_RADIUS);
    if (p) return { x: p.x, y: p.y, point: p };
    for (const a of game.level.anchors) {
      if (Math.hypot(a.x - x, a.y - y) < SNAP_RADIUS) return { x: a.x, y: a.y, anchor: a };
    }
    return { x, y, point: null };
  }

  function beamCost(len) {
    const m = MATERIALS[game.tool.material];
    return Math.ceil((len / 100) * m.cost);
  }

  canvas.addEventListener('mousedown', (e) => {
    game.audio.unlock();
    const p = pos(e);
    mouse = { ...p, down: true };
    const tool = game.tool;
    if (tool.kind === 'grab') {
      grabbed = game.world.nearestPoint(p.x, p.y, 30);
      if (!grabbed) {
        for (const c of game.world.circles) {
          if (Math.hypot(c.x - p.x, c.y - p.y) < c.r + 8) { grabbed = c; break; }
        }
      }
      return;
    }
    if (tool.kind === 'erase') {
      game.eraseAt(p.x, p.y);
      return;
    }
    if (tool.kind === 'spawn') {
      game.spawnAt(tool.spawn, p.x, p.y);
      return;
    }
    // Beam tool: start a drag from the snapped point.
    dragStart = snapTarget(p.x, p.y);
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = pos(e);
    mouse = { ...p, down: mouse.down };
    if (grabbed) {
      const target = grabbed.x !== undefined && grabbed.px !== undefined ? grabbed : null;
      if (target) {
        // Drag a body by pulling its previous position toward the cursor.
        const k = 0.35;
        grabbed.px += (p.x - grabbed.x) * k;
        grabbed.py += (p.y - grabbed.y) * k;
        grabbed.x += (p.x - grabbed.x) * k;
        grabbed.y += (p.y - grabbed.y) * k;
      }
      return;
    }
    if (dragStart && game.tool.kind === 'beam') {
      const end = snapTarget(p.x, p.y);
      const len = Math.hypot(end.x - dragStart.x, end.y - dragStart.y);
      const valid = len >= MIN_BEAM_LEN && len <= MAX_BEAM_LEN && game.budget >= beamCost(len);
      game.ghost = {
        x1: dragStart.x, y1: dragStart.y, x2: end.x, y2: end.y,
        valid, label: valid ? `$${beamCost(len)}` : (len > MAX_BEAM_LEN ? 'too long!' : len < MIN_BEAM_LEN ? 'too short' : 'no budget!'),
      };
    }
  });

  canvas.addEventListener('mouseup', (e) => {
    const p = pos(e);
    mouse.down = false;
    if (grabbed) { grabbed = null; return; }
    if (dragStart && game.tool.kind === 'beam') {
      const end = snapTarget(p.x, p.y);
      const len = Math.hypot(end.x - dragStart.x, end.y - dragStart.y);
      if (len >= MIN_BEAM_LEN && len <= MAX_BEAM_LEN) {
        game.placeBeam(dragStart, end, beamCost(len));
      }
      dragStart = null;
      game.ghost = null;
    }
  });

  canvas.addEventListener('mouseleave', () => {
    dragStart = null;
    grabbed = null;
    game.ghost = null;
    mouse.down = false;
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); game.togglePlay(); return; }
    if (e.key === 'r' || e.key === 'R') { game.resetLevel(); return; }
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) game.selectTool(tool.id);
  });

  return {
    toolList: TOOLS,
    mouse() { return mouse; },
  };
}
