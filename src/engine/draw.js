// Pixel drawing helpers. Everything is plain fillRect, so it stays crisp and
// also runs against the mock context in tests.

export function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function frame(ctx, x, y, w, h, color, t = 1) {
  rect(ctx, x, y, w, t, color);
  rect(ctx, x, y + h - t, w, t, color);
  rect(ctx, x, y, t, h, color);
  rect(ctx, x + w - t, y, t, h, color);
}

/** Filled pixel circle, drawn as horizontal spans. */
export function disc(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  const rr = Math.round(r);
  for (let dy = -rr; dy <= rr; dy++) {
    const half = Math.floor(Math.sqrt(rr * rr - dy * dy + rr * 0.8));
    ctx.fillRect(x0 - half, y0 + dy, half * 2 + 1, 1);
  }
}

/** Pixel circle outline; `dash` skips every other dot group. */
export function ring(ctx, cx, cy, r, color, { dash = 0, offset = 0 } = {}) {
  ctx.fillStyle = color;
  const n = Math.max(12, Math.round(r * 6));
  for (let i = 0; i < n; i++) {
    if (dash && Math.floor((i + offset) / dash) % 2) continue;
    const a = (i / n) * Math.PI * 2;
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
  }
}

/** Bresenham line of 1px dots. */
export function line(ctx, x0, y0, x1, y1, color, { every = 1 } = {}) {
  ctx.fillStyle = color;
  let x = Math.round(x0);
  let y = Math.round(y0);
  const xe = Math.round(x1);
  const ye = Math.round(y1);
  const dx = Math.abs(xe - x);
  const dy = -Math.abs(ye - y);
  const sx = x < xe ? 1 : -1;
  const sy = y < ye ? 1 : -1;
  let err = dx + dy;
  for (let i = 0; i < 2000; i++) {
    if (i % every === 0) ctx.fillRect(x, y, 1, 1);
    if (x === xe && y === ye) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

/**
 * Draw pixel art from strings. Each character maps to a colour in `colors`;
 * '.' is transparent. `flip` mirrors horizontally.
 */
export function sprite(ctx, rows, colors, x, y, { scale = 1, flip = false } = {}) {
  const ox = Math.round(x);
  const oy = Math.round(y);
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      ctx.fillStyle = colors[ch];
      const cx = flip ? row.length - 1 - c : c;
      ctx.fillRect(ox + cx * scale, oy + r * scale, scale, scale);
    }
  }
}

export function clear(ctx, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}
