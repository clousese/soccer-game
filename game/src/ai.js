// ai.js — the brains of the other nine players (and of your team-mates).
// Three jobs: press the carrier when defending, shape a move when attacking
// (spread out, make runs, pass before the press arrives), and shoot when
// the angle is there. Goalkeepers hold their line and come out for loose
// balls. Decisions tick a few times a second; movement runs every frame.

import { PITCH, AI, PLAYER, BALL } from './config.js';
import { movePlayerTowards, nearestPlayer, tickStamina, allPlayers } from './players.js';
import { goalMouth, ownGoalMouth } from './pitch.js';
import { kickPass, kickShot, kickLoose } from './ball.js';
import { playKick } from './audio.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function nearestOpponent(p, teams) {
  let best = null, bestD = Infinity;
  for (const q of teams[1 - p.team]) {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) { bestD = d; best = q; }
  }
  return { player: best, dist: bestD };
}

// Pick the best team-mate to pass to: forward progress counts most, then
// openness (how far the nearest opponent is), then closeness.
function bestPassTarget(carrier, teams) {
  const mouth = goalMouth(carrier.team);
  const mates = teams[carrier.team].filter((q) => q !== carrier);
  let best = null, bestScore = -Infinity;
  for (const m of mates) {
    const forward = (m.x - carrier.x) * mouth.dir;
    const opp = nearestOpponent(m, teams);
    const dist = Math.hypot(m.x - carrier.x, m.y - carrier.y);
    const score = forward * 1.1 + opp.dist * 1.6 - dist * 0.45;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function aiPass(state, carrier) {
  const target = bestPassTarget(carrier, state.teams);
  if (!target) return;
  const lead = 0.22;
  kickPass(state.ball, carrier, target, target.vx * lead, target.vy * lead);
  carrier.hasBall = false;
  playKick(0.5);
}

function aiShoot(state, carrier) {
  const mouth = goalMouth(carrier.team);
  const spread = (Math.random() - 0.5) * 70;
  const aimY = PITCH.cy + spread;
  const dist = Math.hypot(mouth.x - carrier.x, aimY - carrier.y);
  const power = clamp(0.45 + (1 - dist / 700) * 0.5, 0.4, 1) * (carrier.stamina < PLAYER.tiredBelow ? 0.75 : 1);
  kickShot(state.ball, carrier, mouth.x, aimY, power);
  carrier.hasBall = false;
  playKick(power);
}

// The carrier's decision: shoot from range, pass under pressure, or
// dribble at the goal. Called a few times a second.
function thinkCarrier(state, carrier, now) {
  const ball = state.ball;
  // A goalkeeper who catches the ball distributes it at once — they never
  // dribble upfield.
  if (carrier.role === 'GK') {
    aiPass(state, carrier);
    return;
  }
  const mouth = goalMouth(carrier.team);
  const distGoal = Math.hypot(mouth.x - carrier.x, PITCH.cy - carrier.y);
  const press = nearestOpponent(carrier, state.teams);
  if (distGoal < AI.shootRange && Math.abs(carrier.y - PITCH.cy) < 190) {
    aiShoot(state, carrier);
    return;
  }
  if (press.dist < AI.passWhenPressed) {
    aiPass(state, carrier);
    return;
  }
  // Dribble: head for the goal, drifting away from the nearest defender.
  let tx = mouth.x;
  let ty = PITCH.cy + (carrier.y - PITCH.cy) * 0.4;
  if (press.player) {
    const away = Math.atan2(carrier.y - press.player.y, carrier.x - press.player.x);
    tx += Math.cos(away) * 40;
    ty += Math.sin(away) * 40;
  }
  carrier.targetX = clamp(tx, PITCH.x0 + 20, PITCH.x1 - 20);
  carrier.targetY = clamp(ty, PITCH.y0 + 20, PITCH.y1 - 20);
}

// A team-mate without the ball: push up and spread out when we attack,
// drop goalside and mark when we defend.
function thinkSupport(state, p, now) {
  const ball = state.ball;
  const mouth = goalMouth(p.team);
  const own = ownGoalMouth(p.team);
  const weHaveIt = ball.owner && ball.owner.team === p.team;
  const theyHaveIt = ball.owner && ball.owner.team !== p.team;
  const fx = p.homeFx;
  let tx, ty;
  if (weHaveIt) {
    // Shape the move: advanced spots, spread across the width.
    const attackFx = (p.team === 0) === (state.attackRight) ? fx : 1 - fx;
    tx = PITCH.x0 + attackFx * PITCH.w + mouth.dir * 70;
    ty = PITCH.y0 + p.homeFy * PITCH.h + (ball.y - PITCH.cy) * 0.25;
    // Forwards make runs in behind; midfielders hold the middle.
    if (p.role === 'FW') tx += mouth.dir * 90;
    if (p.role === 'MF') ty = PITCH.cy + (p.homeFy - 0.5) * 220;
  } else if (theyHaveIt) {
    // Drop goalside of the ball, between it and our goal.
    const t = 0.35 + (1 - p.homeFx) * 0.3;
    tx = ball.x + (own.x - ball.x) * t;
    ty = ball.y + (own.y - ball.y) * t * 0.7 + (p.homeFy - 0.5) * 120;
  } else {
    // Loose ball: hold a shape near home, ready to chase.
    const attackFx = (p.team === 0) === (state.attackRight) ? fx : 1 - fx;
    tx = PITCH.x0 + attackFx * PITCH.w;
    ty = PITCH.y0 + p.homeFy * PITCH.h;
  }
  p.targetX = clamp(tx, PITCH.x0 + 16, PITCH.x1 - 16);
  p.targetY = clamp(ty, PITCH.y0 + 16, PITCH.y1 - 16);
}

// Goalkeeper: stand on the line between the ball and the centre of our
// goal, a few yards out; rush a loose ball that comes close.
function thinkKeeper(state, p, now) {
  const ball = state.ball;
  const own = ownGoalMouth(p.team);
  const out = 34;
  const gx = own.x + own.dir * out;
  // Project the ball onto the goal line and stand there.
  const t = clamp((ball.x - own.x) / (PITCH.w * 0.9), -1, 1);
  const gy = PITCH.cy + clamp((ball.y - PITCH.cy) * 0.45, -70, 70);
  p.targetX = gx;
  p.targetY = gy;
  if (!ball.owner && Math.hypot(ball.x - p.x, ball.y - p.y) < 130 && Math.hypot(ball.vx, ball.vy) < 420) {
    p.targetX = ball.x;
    p.targetY = ball.y;
  }
}

// A defender's tackle: when close to the carrier and the cooldown is up,
// win the ball outright half the time, or knock it loose.
function tryTackle(state, p, now) {
  const ball = state.ball;
  if (!ball.owner || ball.owner.team === p.team) return;
  const carrier = ball.owner;
  const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
  if (d > PLAYER.tackleRadius + 6) return;
  if (now - p.tackleAt < PLAYER.tackleCooldown) return;
  p.tackleAt = now;
  const fresh = p.stamina > PLAYER.tiredBelow;
  if (Math.random() < (fresh ? 0.55 : 0.35)) {
    // Won it cleanly.
    carrier.hasBall = false;
    ball.owner = null;
    ball.receiver = null;
    ball.vx = 0; ball.vy = 0;
    p.hasBall = true;
    ball.owner = p;
    ball.lastTouch = p.team;
    playKick(0.3);
  } else {
    // Knocked loose: the ball squirts away from the tackle.
    const ang = Math.atan2(carrier.y - p.y, carrier.x - p.x) + (Math.random() - 0.5) * 1.2;
    carrier.hasBall = false;
    kickLoose(ball, carrier, ang, 260);
    playKick(0.4);
  }
}

export function updateAI(state, dt, now) {
  const ball = state.ball;
  for (let t = 0; t < 2; t++) {
    for (const p of state.teams[t]) {
      if (p === state.controlled) continue; // the human drives this one
      if (p.thinkAt === undefined) p.thinkAt = 0;
      if (now >= p.thinkAt) {
        p.thinkAt = now + AI.thinkEvery * (0.8 + Math.random() * 0.4);
        // The carrier decides what to do with the ball, goalkeeper included
        // (a keeper who catches it distributes it); everyone else thinks
        // about their position.
        if (ball.owner === p) thinkCarrier(state, p, now);
        else if (p.role === 'GK') thinkKeeper(state, p, now);
        else thinkSupport(state, p, now);
      }
      // Pressing: the nearest outfielders chase the carrier when we defend.
      let speed = PLAYER.baseSpeed * 0.92;
      let working = false;
      if (ball.owner && ball.owner.team !== p.team && p.role !== 'GK') {
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        const rank = state.teams[t].filter((q) => q.role !== 'GK')
          .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))
          .indexOf(p);
        if (d < AI.pressRadius * 1.6 && rank < 2) {
          p.targetX = ball.x;
          p.targetY = ball.y;
          speed = PLAYER.baseSpeed * 1.18;
          working = true;
        }
      }
      // Loose ball: the nearest player of each team chases it.
      if (!ball.owner && p.role !== 'GK') {
        const nearest = nearestPlayer(state.teams[t], ball.x, ball.y);
        if (nearest === p) {
          p.targetX = ball.x;
          p.targetY = ball.y;
          speed = PLAYER.baseSpeed * 1.15;
          working = true;
        }
      }
      // The AI carrier dribbles at a jog, not a sprint.
      if (ball.owner === p) {
        speed = PLAYER.baseSpeed * AI.dribbleSpeed;
        working = true;
      }
      if (p.stamina < PLAYER.tiredBelow) speed *= PLAYER.tiredMult;
      movePlayerTowards(p, p.targetX, p.targetY, speed, dt);
      tickStamina(p, dt, working);
      tryTackle(state, p, now);
    }
  }
}
