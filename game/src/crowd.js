// crowd.js — the stands full of supporters. Each dot is one fan; the crowd
// has an excitement level that rises near the goal and erupts — waving,
// jumping and throwing confetti — when the ball crosses the line.

import { PITCH, CROWD } from './config.js';
import { mulberry32 } from './rng.js';

const FAN_COLOURS = [
  '#e84c3d', '#e84c3d', '#e84c3d',   // Kites red, the home end
  '#3d7de8', '#3d7de8',              // Herons blue
  '#f2e6c9', '#f2e6c9',              // neutrals
  '#ffd75e', '#7ec850', '#e88fd0', '#9b7ede',
];

export function createCrowd(seed) {
  const rng = mulberry32(seed);
  const dots = [];
  const { x0, x1, y0, y1 } = PITCH;
  const width = 1280;
  // Top stand and bottom stand, three rows each.
  for (let row = 0; row < CROWD.rowsTop; row++) {
    for (let x = 16; x < width - 16; x += CROWD.dotGap) {
      dots.push({
        x: x + (rng() - 0.5) * 6, y: 16 + row * 26 + (rng() - 0.5) * 8,
        colour: FAN_COLOURS[Math.floor(rng() * FAN_COLOURS.length)],
        phase: rng() * Math.PI * 2, size: CROWD.dotRadius * (0.8 + rng() * 0.5),
      });
    }
  }
  for (let row = 0; row < CROWD.rowsBottom; row++) {
    for (let x = 16; x < width - 16; x += CROWD.dotGap) {
      dots.push({
        x: x + (rng() - 0.5) * 6, y: y1 + 22 + row * 24 + (rng() - 0.5) * 8,
        colour: FAN_COLOURS[Math.floor(rng() * FAN_COLOURS.length)],
        phase: rng() * Math.PI * 2, size: CROWD.dotRadius * (0.8 + rng() * 0.5),
      });
    }
  }
  return { dots, excitement: 0.25, roar: 0 };
}

export function updateCrowd(crowd, dt, ballNearGoal) {
  // Excitement swells when the ball is near either goal, then fades.
  const target = ballNearGoal ? 0.85 : 0.25;
  crowd.excitement += (target - crowd.excitement) * Math.min(1, dt * 1.2);
  crowd.roar = Math.max(0, crowd.roar - dt * CROWD.excitementDecay);
}

export function drawCrowd(ctx, crowd, time) {
  const exc = crowd.excitement + crowd.roar;
  for (const dot of crowd.dots) {
    // Fans bounce in their seats; the bounce grows with excitement,
    // and a wave ripples along the stand when the crowd roars.
    const wave = Math.sin(time * 5 + dot.x * 0.045 + dot.phase) * exc * 5;
    const jump = Math.sin(time * 9 + dot.phase) * crowd.roar * 7;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + wave + jump, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Confetti thrown when a goal goes in: small bright rectangles that
// flutter down over the pitch and fade out.
export function makeConfetti(x, y, count) {
  const pieces = [];
  const colours = ['#ffd75e', '#e84c3d', '#3d7de8', '#7ec850', '#ffffff', '#e88fd0'];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 260;
    pieces.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 120,
      colour: colours[i % colours.length], life: 1.6 + Math.random() * 0.8,
      size: 4 + Math.random() * 5, spin: (Math.random() - 0.5) * 10,
    });
  }
  return pieces;
}

export function updateConfetti(pieces, dt) {
  for (const p of pieces) {
    p.vy += 260 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= (1 - 0.8 * dt);
    p.life -= dt;
  }
  return pieces.filter((p) => p.life > 0 && p.y < 730);
}

export function drawConfetti(ctx, pieces) {
  for (const p of pieces) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.translate(p.x, p.y);
    ctx.rotate(p.life * p.spin);
    ctx.fillStyle = p.colour;
    ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
    ctx.restore();
  }
}
