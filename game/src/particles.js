// particles.js — impact dust, rocket flame and collapse debris.
// Pure data: spawn, step, and let the renderer draw them.
export function createParticleSystem() {
  return { list: [] };
}

export function spawnBurst(system, x, y, count, color, speed = 160, size = 4) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    system.list.push({
      x, y,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      life: 0.5 + Math.random() * 0.5, maxLife: 1,
      size: size * (0.6 + Math.random() * 0.8),
      color,
    });
  }
  if (system.list.length > 600) system.list.splice(0, system.list.length - 600);
}

export function spawnFlame(system, x, y, dirX, dirY) {
  for (let i = 0; i < 3; i++) {
    system.list.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: -dirX * 140 + (Math.random() - 0.5) * 60,
      vy: -dirY * 140 + (Math.random() - 0.5) * 60,
      life: 0.35 + Math.random() * 0.25, maxLife: 0.6,
      size: 5 + Math.random() * 4,
      color: Math.random() < 0.5 ? '#ffb02e' : '#ff5a2e',
    });
  }
  if (system.list.length > 600) system.list.splice(0, system.list.length - 600);
}

export function spawnDust(system, x, y) {
  spawnBurst(system, x, y, 6, '#cbb98f', 70, 3);
}

export function stepParticles(system, dt) {
  for (const p of system.list) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    // flame particles are hot and rise; dust and debris settle back down
    if (p.color === '#ffb02e' || p.color === '#ff5a2e') p.vy -= 220 * dt;
    else p.vy += 300 * dt;
    p.vx *= (1 - 1.5 * dt);
  }
  system.list = system.list.filter((p) => p.life > 0);
}
