// players.js — the footballers: where they stand, how they move, their
// stamina, and how the human switches between them. Each player has a
// home spot in the formation and a job that pulls them back to it.

import { PITCH, FORMATION, PLAYER, TEAMS } from './config.js';
import { giveBall } from './ball.js';

let nextId = 1;

export function createPlayer(team, slot) {
  const spot = FORMATION[slot];
  return {
    id: nextId++,
    team, role: spot.role, num: spot.num,
    x: 0, y: 0, vx: 0, vy: 0,
    homeFx: spot.fx, homeFy: spot.fy,
    facing: team === 0 ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleAt: -9,
    targetX: 0, targetY: 0,
    hasBall: false,
  };
}

export function createTeams() {
  const teams = [[], []];
  for (let t = 0; t < 2; t++) {
    for (let s = 0; s < FORMATION.length; s++) teams[t].push(createPlayer(t, s));
  }
  return teams;
}

// Put both teams on their formation spots for a kick-off. `attackRight`
// says which way team 0 attacks this half; the other team mirrors.
export function placeFormation(teams, attackRight) {
  for (let t = 0; t < 2; t++) {
    const dir = (t === 0) === attackRight ? 1 : -1;
    for (const p of teams[t]) {
      const fx = dir === 1 ? p.homeFx : 1 - p.homeFx;
      p.x = PITCH.x0 + fx * PITCH.w;
      p.y = PITCH.y0 + p.homeFy * PITCH.h;
      p.vx = 0; p.vy = 0;
      p.facing = dir === 1 ? 0 : Math.PI;
      p.stamina = Math.min(PLAYER.staminaMax, p.stamina + 25);
    }
  }
}

export function allPlayers(teams) {
  return [...teams[0], ...teams[1]];
}

export function nearestPlayer(players, x, y) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Move a player towards a target point at up to `speed`, with smooth
// acceleration, and keep them inside the pitch (goalkeepers stay near
// their own goal unless they have the ball).
export function movePlayerTowards(p, tx, ty, speed, dt, clampToPitch = true) {
  const dx = tx - p.x, dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = Math.min(speed, dist * 6);
  const ax = (dx / dist) * want - p.vx;
  const ay = (dy / dist) * want - p.vy;
  const aLen = Math.hypot(ax, ay);
  const maxA = PLAYER.accel * dt;
  const scale = aLen > maxA ? maxA / aLen : 1;
  p.vx += ax * scale;
  p.vy += ay * scale;
  if (Math.hypot(p.vx, p.vy) > 4) p.facing = Math.atan2(p.vy, p.vx);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (clampToPitch) {
    p.x = Math.max(PITCH.x0 + 12, Math.min(PITCH.x1 - 12, p.x));
    p.y = Math.max(PITCH.y0 + 12, Math.min(PITCH.y1 - 12, p.y));
  }
}

// The human's movement: direct control with sprint and stamina.
export function moveControlled(p, moveX, moveY, sprint, dt) {
  const tired = p.stamina < PLAYER.tiredBelow;
  p.sprinting = sprint && p.stamina > 1 && (moveX !== 0 || moveY !== 0);
  let speed = PLAYER.baseSpeed * (tired ? PLAYER.tiredMult : 1);
  if (p.sprinting) speed *= PLAYER.sprintMult;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaSprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  if (moveX !== 0 || moveY !== 0) {
    p.vx += (moveX * speed - p.vx) * Math.min(1, 14 * dt);
    p.vy += (moveY * speed - p.vy) * Math.min(1, 14 * dt);
    p.facing = Math.atan2(moveY, moveX);
  } else {
    p.vx *= Math.max(0, 1 - 10 * dt);
    p.vy *= Math.max(0, 1 - 10 * dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(PITCH.x0 + 12, Math.min(PITCH.x1 - 12, p.x));
  p.y = Math.max(PITCH.y0 + 12, Math.min(PITCH.y1 - 12, p.y));
}

// Stamina ticks for AI players (they jog, so they recover slowly).
export function tickStamina(p, dt, working) {
  if (working) p.stamina = Math.max(0, p.stamina - 6 * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
}

// A team-mate traps a pass that arrives at their feet.
export function tryTrap(ball, teams) {
  if (!ball.receiver || ball.owner) return false;
  const r = ball.receiver;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (Math.hypot(ball.x - r.x, ball.y - r.y) < PLAYER.trapRadius && speed < 620) {
    giveBall(ball, r);
    r.hasBall = true;
    return true;
  }
  return false;
}

// Any outfield player can pick up a loose ball by running onto it.
export function tryPickup(ball, teams) {
  if (ball.owner || ball.z > 30) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 420) return null;
  let best = null, bestD = PLAYER.trapRadius;
  for (const p of allPlayers(teams)) {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    giveBall(ball, best);
    best.hasBall = true;
    return best;
  }
  return null;
}

export function clearPossession(teams) {
  for (const p of allPlayers(teams)) p.hasBall = false;
}

// Draw one player: a kit-coloured disc, a number, a direction tick, a
// stamina bar when tired, and a ring on the player the human controls.
export function drawPlayer(ctx, p, controlled, time) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 10, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Body: kit disc with a darker ring, white number.
  ctx.fillStyle = team.colour;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Shoulder stripe in the trim colour, so kits read at a glance.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius - 4, p.facing - 1.1, p.facing + 1.1); ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * (PLAYER.radius - 2), p.y + Math.sin(p.facing) * (PLAYER.radius - 2));
  ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER.radius + 6), p.y + Math.sin(p.facing) * (PLAYER.radius + 6));
  ctx.stroke();
  // Number.
  ctx.fillStyle = team.numberColour;
  ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Tired players get a small amber bar above their heads.
  if (p.stamina < PLAYER.tiredBelow) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 14, p.y - PLAYER.radius - 12, 28, 5);
    ctx.fillStyle = '#ffb02e';
    ctx.fillRect(p.x - 13, p.y - PLAYER.radius - 11, 26 * (p.stamina / PLAYER.tiredBelow), 3);
  }
  // The controlled player: a pulsing gold ring and a stamina bar.
  if (controlled) {
    const pulse = 3 + Math.sin(time * 5) * 1.2;
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius + 5 + pulse * 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 16, p.y + PLAYER.radius + 7, 32, 5);
    ctx.fillStyle = p.stamina < PLAYER.tiredBelow ? '#ffb02e' : '#7ee787';
    ctx.fillRect(p.x - 15, p.y + PLAYER.radius + 8, 30 * (p.stamina / PLAYER.staminaMax), 3);
  }
}
