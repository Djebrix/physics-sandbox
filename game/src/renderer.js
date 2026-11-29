// renderer.js — draws the yard, the parts, the ropes, the ghost preview and
// the particles on one canvas. All art is drawn code, no image files.
import { bodyCorners } from './physics.js';

const SKY_TOP = '#7fb2dd';
const SKY_BOTTOM = '#cfe6f5';

export function drawWorld(ctx, world, view, particles) {
  const { width, height } = view;
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, SKY_TOP); sky.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
  // sun and clouds
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(width - 130, 84, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  drawCloud(ctx, 180, 90, 1); drawCloud(ctx, 620, 60, 0.7); drawCloud(ctx, 980, 130, 0.85);
  // distant hills
  ctx.fillStyle = '#8fb573';
  ctx.beginPath(); ctx.moveTo(0, 640);
  ctx.quadraticCurveTo(300, 560, 640, 640); ctx.quadraticCurveTo(1000, 570, 1280, 640);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  drawGround(ctx, world);
  drawGapSign(ctx, world);
  for (const rope of world.ropes) drawRope(ctx, rope);
  for (const body of world.bodies) drawBody(ctx, body);
  drawParticles(ctx, particles);
  if (view.ghost) drawGhost(ctx, view.ghost);
  if (view.dragLine) drawDragLine(ctx, view.dragLine);
  if (view.selected) drawSelection(ctx, view.selected);
}

function drawCloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 28 * s, y - 8 * s, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 56 * s, y, 24 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, world) {
  ctx.lineCap = 'round';
  for (const seg of world.ground) {
    const isTop = seg.y1 === 640 && seg.y2 === 640;
    ctx.strokeStyle = isTop ? '#5d4630' : '#4a3826';
    ctx.lineWidth = isTop ? 14 : 10;
    ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
    if (isTop) {
      ctx.strokeStyle = '#7fae5a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1 - 8); ctx.lineTo(seg.x2, seg.y2 - 8); ctx.stroke();
    }
  }
  // pit shading under the gap
  ctx.fillStyle = 'rgba(40,28,16,.35)';
  ctx.fillRect(430, 640, 220, 80);
  // tower height line: a tower must stand above this line to pass
  ctx.strokeStyle = 'rgba(255,217,138,.9)'; ctx.lineWidth = 2; ctx.setLineDash([10, 6]);
  ctx.beginPath(); ctx.moveTo(60, 460); ctx.lineTo(420, 460); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#7a5a10'; ctx.textAlign = 'left';
  ctx.fillText('TOWER LINE — build above this', 64, 452);
}

function drawGapSign(ctx, world) {
  void world;
  ctx.save();
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#4a3826';
  ctx.textAlign = 'center';
  ctx.fillText('— BRIDGE GAP —', 540, 668);
  ctx.fillText('LAUNCH RAMP →', 1150, 492);
  ctx.restore();
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
  if (body.kind === 'circle') {
    const r = body.radius;
    ctx.fillStyle = body.color;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
    if (body.label === 'wheel') {
      ctx.fillStyle = '#c9cdd6';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a8f9a'; ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke();
      }
    } else if (body.label === 'ball' || body.label === 'weight') {
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.35, 0, Math.PI * 2); ctx.fill();
    }
    if (body.label === 'weight') {
      ctx.fillStyle = '#fff'; ctx.font = `bold ${r}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('5t', 0, 1);
    } else if (body.label === 'bomb') {
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(8, -r - 10, 14, -r - 6); ctx.stroke();
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.arc(14, -r - 6, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    const w = body.hw * 2, h = body.hh * 2;
    ctx.fillStyle = body.color;
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
    roundRect(ctx, -body.hw, -body.hh, w, h, 4); ctx.fill(); ctx.stroke();
    if (body.label === 'plank') {
      ctx.strokeStyle = 'rgba(90,55,15,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-body.hw + 6, 0); ctx.lineTo(body.hw - 6, 0); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.arc(-body.hw + 10, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(body.hw - 10, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (body.label === 'rocket') {
      ctx.fillStyle = '#d84a4a';
      ctx.beginPath(); ctx.moveTo(0, -body.hh - 12); ctx.lineTo(-9, -body.hh + 2); ctx.lineTo(9, -body.hh + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e6fb0';
      ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath(); ctx.moveTo(-body.hw, body.hh); ctx.lineTo(-body.hw - 6, body.hh + 10); ctx.lineTo(-body.hw + 6, body.hh + 4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(body.hw, body.hh); ctx.lineTo(body.hw + 6, body.hh + 10); ctx.lineTo(body.hw - 6, body.hh + 4); ctx.closePath(); ctx.fill();
      if (body.thrustOn) {
        ctx.fillStyle = '#ffb02e';
        ctx.beginPath(); ctx.moveTo(-8, body.hh + 6); ctx.lineTo(0, body.hh + 34); ctx.lineTo(8, body.hh + 6); ctx.closePath(); ctx.fill();
      }
    } else if (body.label === 'anchor') {
      ctx.fillStyle = '#ffe9bd'; ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⚓', 0, 1);
    } else {
      // block: rivets + shade band
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.fillRect(-body.hw + 3, -body.hh + 3, w - 6, 8);
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      for (const [rx, ry] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath(); ctx.arc(rx * (body.hw - 6), ry * (body.hh - 6), 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawRope(ctx, rope) {
  const pa = ropePoint(rope, 'A'), pb = ropePoint(rope, 'B');
  if (!pa || !pb) return;
  ctx.strokeStyle = '#3d2c14'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(pa.x, pa.y);
  const sag = Math.max(6, Math.hypot(pb.x - pa.x, pb.y - pa.y) * 0.04);
  ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag, pb.x, pb.y);
  ctx.stroke();
}

export function ropePoint(rope, which) {
  const body = which === 'A' ? rope.bodyA : rope.bodyB;
  const local = which === 'A' ? rope.localA : rope.localB;
  const anchor = which === 'A' ? rope.anchorA : rope.anchorB;
  if (!body) return anchor;
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + local.x * c - local.y * s, y: body.y + local.x * s + local.y * c };
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(ghost.x, ghost.y); ctx.rotate(ghost.angle);
  ctx.fillStyle = ghost.color;
  if (ghost.kind === 'circle') { ctx.beginPath(); ctx.arc(0, 0, ghost.radius, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.fillRect(-ghost.hw, -ghost.hh, ghost.hw * 2, ghost.hh * 2); }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  if (ghost.kind === 'circle') { ctx.beginPath(); ctx.arc(0, 0, ghost.radius, 0, Math.PI * 2); ctx.stroke(); }
  else { ctx.strokeRect(-ghost.hw, -ghost.hh, ghost.hw * 2, ghost.hh * 2); }
  ctx.restore();
}

function drawDragLine(ctx, line) {
  ctx.save();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
  ctx.beginPath(); ctx.moveTo(line.x1, line.y1); ctx.lineTo(line.x2, line.y2); ctx.stroke();
  ctx.restore();
}

function drawSelection(ctx, body) {
  ctx.save();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]);
  ctx.translate(body.x, body.y); ctx.rotate(body.angle);
  if (body.kind === 'circle') { ctx.beginPath(); ctx.arc(0, 0, body.radius + 6, 0, Math.PI * 2); ctx.stroke(); }
  else { ctx.strokeRect(-body.hw - 6, -body.hh - 6, body.hw * 2 + 12, body.hh * 2 + 12); }
  ctx.restore();
  if (body.label === 'rocket') {
    ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('press F to fire', body.x, body.y - 44);
  }
}

export { bodyCorners };
