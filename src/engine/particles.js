// Small square particles for hits, explosions and trails.
export function burst(list, rng, x, y, { n = 8, speed = 60, life = 0.5, colors = ['#f4f1e6'], size = 1, gravity = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2);
    const s = rng.range(speed * 0.3, speed);
    list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color: rng.pick(colors), size, gravity });
  }
  if (list.length > 300) list.splice(0, list.length - 300);
}

export function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function drawParticles(ctx, list, ox = 0, oy = 0) {
  for (const p of list) {
    ctx.fillStyle = p.color;
    const s = p.life / p.max > 0.5 ? p.size : Math.max(1, p.size - 1);
    ctx.fillRect(Math.round(p.x - ox), Math.round(p.y - oy), s, s);
  }
}
