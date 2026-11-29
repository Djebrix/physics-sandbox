// input.js — mouse + keyboard for the yard: place parts, drag bodies, rotate
// the ghost, rope drawing, right-click delete, and the keyboard shortcuts.
import { nearestBody, removeBody, spawnPart, spawnRope } from './world.js';
import { ghostFor } from './toolbar.js';

export function createInput(canvas, world, hooks) {
  const state = {
    tool: 'select',
    mouseX: 0, mouseY: 0,
    ghostAngle: 0,
    dragging: null,       // body being dragged
    dragOffset: { x: 0, y: 0 },
    ropeStart: null,      // {x,y} of rope drag start
    placing: false,
    downPos: null,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function pickBody(point) {
    let best = null, bestScore = Infinity;
    for (const body of world.bodies) {
      const d = Math.hypot(body.x - point.x, body.y - point.y);
      const reach = (body.kind === 'circle' ? body.radius : Math.hypot(body.hw, body.hh)) + 14;
      if (d > reach) continue;
      // nearest centre wins, but a small part clicked dead-on beats a big neighbour
      const score = d - reach * 0.25;
      if (score < bestScore) { bestScore = score; best = body; }
    }
    return best;
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    state.downPos = p;
    hooks.audio?.ensure();
    if (event.button === 2) {
      const body = pickBody(p);
      if (body && !body.fixed) { removeBody(world, body); hooks.onDelete?.(body); }
      return;
    }
    if (state.tool === 'select') {
      const body = pickBody(p);
      if (body) {
        state.dragging = body;
        state.dragOffset = { x: body.x - p.x, y: body.y - p.y };
        hooks.onSelectBody?.(body);
      } else {
        hooks.onSelectBody?.(null);
      }
    } else if (state.tool === 'rope') {
      state.ropeStart = p;
    } else if (state.tool === 'delete') {
      const body = pickBody(p);
      if (body && !body.fixed) { removeBody(world, body); hooks.onDelete?.(body); }
    } else {
      state.placing = true;
      const body = spawnPart(world, state.tool, p.x, p.y, state.ghostAngle);
      if (body) { hooks.onPlace?.(body); state.dragging = body; state.dragOffset = { x: 0, y: 0 }; }
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    state.mouseX = p.x; state.mouseY = p.y;
    if (state.dragging) {
      const body = state.dragging;
      const targetX = p.x + state.dragOffset.x, targetY = p.y + state.dragOffset.y;
      // spring-drag: the body follows the mouse with a soft spring
      body.vx += (targetX - body.x) * 0.12;
      body.vy += (targetY - body.y) * 0.12;
      body.vx *= 0.82; body.vy *= 0.82;
      body.angularVelocity *= 0.8;
    }
  });

  canvas.addEventListener('mouseup', (event) => {
    const p = canvasPoint(event);
    if (state.tool === 'rope' && state.ropeStart) {
      const moved = Math.hypot(p.x - state.ropeStart.x, p.y - state.ropeStart.y);
      if (moved > 25) {
        spawnRope(world, state.ropeStart.x, state.ropeStart.y, p.x, p.y);
        hooks.onPlace?.(null);
      }
      state.ropeStart = null;
    }
    state.dragging = null;
    state.placing = false;
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    state.ghostAngle += event.deltaY > 0 ? 0.15 : -0.15;
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const k = event.key.toLowerCase();
    if (k === ' ') { event.preventDefault(); hooks.onTogglePause?.(); }
    else if (k === 'g') hooks.onToggleGravity?.();
    else if (k === 'w') hooks.onWindGust?.();
    else if (k === 'f') hooks.onFireRockets?.();
    else if (k === 'escape') hooks.onSelectBody?.(null);
    else if (k === 'delete' || k === 'backspace') {
      const sel = hooks.selectedBody?.();
      if (sel && !sel.fixed) { removeBody(world, sel); hooks.onDelete?.(sel); hooks.onSelectBody?.(null); }
    }
  });

  return {
    state,
    setTool(tool) { state.tool = tool; state.dragging = null; state.ropeStart = null; },
    ghost() {
      if (state.tool === 'select' || state.tool === 'delete' || state.tool === 'rope') return null;
      return ghostFor(state.tool, state.mouseX, state.mouseY, state.ghostAngle);
    },
    dragLine() {
      if (state.tool === 'rope' && state.ropeStart) {
        return { x1: state.ropeStart.x, y1: state.ropeStart.y, x2: state.mouseX, y2: state.mouseY };
      }
      return null;
    },
    pickBody,
  };
}

/** Convert a key press (1..9, 0) to a tool id, or null. */
export function toolForKey(key) {
  const map = { '1': 'select', '2': 'plank', '3': 'block', '4': 'ball', '5': 'wheel', '6': 'rope', '7': 'rocket', '8': 'weight', '9': 'anchor', '0': 'delete' };
  return map[key] || null;
}

export { nearestBody };
