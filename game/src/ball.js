// ball.js — the ball: its position, its height above the ground (a shot
// rises, a pass travels flat), friction, post bounces, and the goal test.
// The ball's shadow stays on the ground so a rising shot reads at speed.

import { PITCH, GOAL, BALL } from './config.js';
import { playBounce } from './audio.js';

export function createBall() {
  return {
    x: PITCH.cx, y: PITCH.cy, z: 0,
    vx: 0, vy: 0, vz: 0,
    owner: null,        // the player dribbling it, or null when loose
    receiver: null,     // the team-mate a pass is travelling to
    lastTouch: 0,       // team index of the last player to touch it
    spin: 0,
  };
}

export function placeBall(ball, x, y) {
  ball.x = x; ball.y = y; ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.owner = null; ball.receiver = null;
}

export function giveBall(ball, player) {
  ball.owner = player;
  ball.receiver = null;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.lastTouch = player.team;
}

// A pass: the ball travels flat towards a lead point ahead of the receiver,
// so a good pass meets a runner in stride.
export function kickPass(ball, from, target, leadX, leadY) {
  const tx = target.x + leadX, ty = target.y + leadY;
  const dx = tx - ball.x, dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.maxSpeed, BALL.passSpeed + dist * BALL.passSpeedPerPx);
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = 0;
  ball.owner = null;
  ball.receiver = target;
  ball.lastTouch = from.team;
}

// A shot: the ball rises (vz) as it flies at the goal, so it reads as a
// rising shot, and it can still dip under the crossbar.
export function kickShot(ball, from, goalX, goalY, power) {
  const dx = goalX - ball.x, dy = goalY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.maxSpeed, BALL.shootSpeed * (0.55 + power * 0.65) + dist * BALL.shootSpeedPerPx);
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = 130 + power * 260; // the rise: higher power, higher arc
  ball.owner = null;
  ball.receiver = null;
  ball.lastTouch = from.team;
}

export function kickLoose(ball, from, angle, speed) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = 40;
  ball.owner = null;
  ball.receiver = null;
  ball.lastTouch = from.team;
}

// Returns 'goal-left' / 'goal-right' when the ball crosses a goal line
// inside the mouth and under the bar, 'out-left' / 'out-right' past the
// goal line outside the mouth, 'throw-top' / 'throw-bottom' past a
// touchline, or null while the ball stays in play.
export function updateBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner.
    const p = ball.owner;
    ball.x = p.x + Math.cos(p.facing) * 20;
    ball.y = p.y + Math.sin(p.facing) * 20;
    ball.z = 0;
    ball.spin += dt * 6;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= BALL.gravity * dt;
  if (ball.z <= 0) { ball.z = 0; if (ball.vz < -120) playBounce(); ball.vz = 0; }

  const drag = Math.exp(-(ball.z > 0 ? BALL.airDrag : BALL.friction) * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 4) { ball.vx = 0; ball.vy = 0; }
  ball.spin += dt * Math.hypot(ball.vx, ball.vy) * 0.02;

  const { x0, y0, x1, y1, cy } = PITCH;
  const inMouth = Math.abs(ball.y - cy) < GOAL.halfHeight;

  // Post bounces: the two posts of each goal are hard circles.
  for (const gx of [x0, x1]) {
    for (const py of [cy - GOAL.halfHeight, cy + GOAL.halfHeight]) {
      const dx = ball.x - gx, dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < BALL.radius + 4 && d > 0.01 && ball.z < GOAL.crossbar) {
        const nx = dx / d, ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx; ball.vy -= 2 * dot * ny;
          ball.vx *= BALL.bounce; ball.vy *= BALL.bounce;
          ball.x = gx + nx * (BALL.radius + 5);
          ball.y = py + ny * (BALL.radius + 5);
          playBounce();
        }
      }
    }
  }

  // Goal lines.
  if (ball.x < x0 - 4 && inMouth && ball.z < GOAL.crossbar) return 'goal-left';
  if (ball.x > x1 + 4 && inMouth && ball.z < GOAL.crossbar) return 'goal-right';
  if (ball.x < x0 - 4) return 'out-left';
  if (ball.x > x1 + 4) return 'out-right';
  // Touchlines: the ball stops dead on the line and the match takes a
  // throw-in (main.js places it); it does not bounce back into play.
  if (ball.y < y0) { ball.y = y0; ball.vy = 0; return 'throw-top'; }
  if (ball.y > y1) { ball.y = y1; ball.vy = 0; return 'throw-bottom'; }
  return null;
}

export function drawBall(ctx, ball) {
  // Where the ball is drawn: at its owner's feet while dribbled, else at
  // its own position (updateBall keeps the two in sync while play runs,
  // but frozen screenshot scenes only set the owner).
  const bx = ball.owner ? ball.owner.x + Math.cos(ball.owner.facing) * 20 : ball.x;
  const byGround = ball.owner ? ball.owner.y + Math.sin(ball.owner.facing) * 20 : ball.y;
  // Shadow on the ground, shrinking and fading as the ball rises.
  const heightScale = 1 - Math.min(0.45, ball.z / 320);
  const shadowAlpha = 0.35 * heightScale;
  ctx.fillStyle = `rgba(0,0,0,${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(bx, byGround, BALL.radius * (0.9 + 0.3 * heightScale), BALL.radius * 0.55 * (0.9 + 0.3 * heightScale), 0, 0, Math.PI * 2);
  ctx.fill();

  // The ball itself, lifted by its height and drawn bigger as it rises.
  const by = byGround - ball.z * 0.55;
  const r = BALL.radius * (1 + Math.min(0.35, ball.z / 500));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 1.5; ctx.stroke();
  // Pentagons that spin with the ball, so it reads at speed.
  ctx.fillStyle = '#1c1c1c';
  const a = ball.spin;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(ang) * r * 0.55, by + Math.sin(ang) * r * 0.55, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(bx, by, r * 0.24, 0, Math.PI * 2); ctx.fill();
  // A faint motion trail when the ball is flying.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - (ball.vx / speed) * 34, by - (ball.vy / speed) * 34);
    ctx.stroke();
  }
}
