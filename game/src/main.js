// main.js — boot, frame loop, and the match state machine. Phases:
// title → kickoff → play ⇄ goal / dead-ball → halftime → kickoff → play
// → fulltime. The human plays the Red Kites (team 0); the Blue Herons
// (team 1) are AI. The human's player auto-switches to the Kite nearest
// the ball, or to the carrier when the Kites have it.

import { VIEW, PITCH, MATCH, PLAYER, TEAMS } from './config.js';
import { createInput } from './input.js';
import { createTeams, placeFormation, allPlayers, nearestPlayer, moveControlled, clearPossession, drawPlayer, tryTrap, tryPickup } from './players.js';
import { createBall, placeBall, giveBall, kickPass, kickShot, kickLoose, updateBall, drawBall } from './ball.js';
import { drawPitch, goalMouth } from './pitch.js';
import { createCrowd, updateCrowd, drawCrowd, makeConfetti, updateConfetti, drawConfetti } from './crowd.js';
import { updateAI } from './ai.js';
import { drawScoreboard, drawBanner, drawTitle, drawFullTime, formatClock } from './scoreboard.js';
import { applyShot } from './shots.js';
import { unlockAudio, playKick, playWhistle, playCheer, playClick, setCrowdBed } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  phase: 'title',       // title | kickoff | play | goal | deadball | halftime | fulltime
  phaseT: 0,
  clock: MATCH.totalSeconds,
  half: 1,
  score: [0, 0],
  scorers: [],
  attackRight: true,    // team 0 (Kites) attack right this half
  kickoffTeam: 0,
  teams: createTeams(),
  ball: createBall(),
  controlled: null,
  crowd: createCrowd(20261208),
  particles: [],
  banner: null,         // { title, sub, alpha }
  moveTarget: null,     // mouse click waypoint for the controlled player
  frozen: false,        // ?shot= scenes render one frozen frame
  now: 0,               // match time in seconds, for cooldowns
};

const input = createInput(canvas);
window.addEventListener('keydown', unlockAudio, { once: false });
canvas.addEventListener('mousedown', unlockAudio);

function resetMatch() {
  state.score = [0, 0];
  state.scorers = [];
  state.clock = MATCH.totalSeconds;
  state.half = 1;
  state.attackRight = true;
  state.kickoffTeam = 0;
  state.particles = [];
  state.banner = null;
  state.moveTarget = null;
  clearPossession(state.teams);
  startKickoff(0);
}

function startKickoff(team) {
  state.kickoffTeam = team;
  state.phase = 'kickoff';
  state.phaseT = 0;
  placeFormation(state.teams, state.attackRight);
  clearPossession(state.teams);
  placeBall(state.ball, PITCH.cx, PITCH.cy);
  const fw = state.teams[team].find((p) => p.role === 'FW');
  // The forward stands just behind the ball, on their own half.
  const ownSide = ((team === 0) === state.attackRight) ? -1 : 1;
  fw.x = PITCH.cx + ownSide * 26;
  fw.y = PITCH.cy - 8;
  giveBall(state.ball, fw);
  fw.hasBall = true;
  state.controlled = team === 0 ? fw : nearestPlayer(state.teams[0], PITCH.cx, PITCH.cy);
  state.banner = { title: 'KICK OFF', sub: `${TEAMS[0].name} vs ${TEAMS[1].name}`, alpha: 1 };
  playWhistle(1);
}

function minuteMark() {
  const elapsed = MATCH.totalSeconds - state.clock;
  return Math.max(1, Math.floor((elapsed / MATCH.totalSeconds) * 90) + 1);
}

function onGoal(scoringTeam, goalX) {
  const scorer = state.teams[scoringTeam].find((p) => p.role === 'FW');
  state.score[scoringTeam]++;
  state.scorers.push(`${TEAMS[scoringTeam].short} ${scorer.num} — ${minuteMark()}'`);
  state.concededTeam = 1 - scoringTeam; // the conceding team kicks off again
  state.phase = 'goal';
  state.phaseT = 0;
  state.crowd.roar = 1;
  state.crowd.excitement = 1;
  state.particles = makeConfetti(goalX, PITCH.cy, 110);
  state.banner = {
    title: 'GOAL!',
    sub: `${TEAMS[scoringTeam].name} — ${state.score[0]} : ${state.score[1]}`,
    alpha: 1,
  };
  playCheer();
  playWhistle(1);
}

function onOutOfPlay(kind) {
  const ball = state.ball;
  // Who last touched it decides: a goal kick if the attackers touched it
  // last, a corner if the defenders did.
  const lastTouch = ball.lastTouch;
  const attacksLeft = !state.attackRight; // team 0 attacks left this half?
  const goalSide = kind === 'out-left' ? 'left' : 'right';
  const defendingTeam = goalSide === 'left'
    ? (state.attackRight ? 0 : 1)
    : (state.attackRight ? 1 : 0);
  const attackingTeam = 1 - defendingTeam;
  const gx = goalSide === 'left' ? PITCH.x0 : PITCH.x1;
  if (lastTouch === attackingTeam) {
    // Goal kick: the defending goalkeeper takes it.
    const gk = state.teams[defendingTeam].find((p) => p.role === 'GK');
    placeBall(ball, gx + (goalSide === 'left' ? 90 : -90), PITCH.cy + 60);
    giveBall(ball, gk);
    gk.hasBall = true;
    gk.x = ball.x; gk.y = ball.y;
    state.banner = { title: 'GOAL KICK', sub: `${TEAMS[defendingTeam].name} to restart`, alpha: 1 };
  } else {
    // Corner: the attacking forward takes it from the corner arc.
    const fw = state.teams[attackingTeam].find((p) => p.role === 'FW');
    const cy2 = ball.y < PITCH.cy ? PITCH.y0 + 16 : PITCH.y1 - 16;
    placeBall(ball, gx + (goalSide === 'left' ? 16 : -16), cy2);
    giveBall(ball, fw);
    fw.hasBall = true;
    fw.x = ball.x; fw.y = ball.y;
    state.banner = { title: 'CORNER', sub: `${TEAMS[attackingTeam].name} to swing it in`, alpha: 1 };
  }
  state.phase = 'deadball';
  state.phaseT = 0;
  state.controlled = nearestPlayer(state.teams[0], ball.x, ball.y);
}

function onThrowIn(top) {
  const ball = state.ball;
  const throwingTeam = 1 - ball.lastTouch;
  const taker = nearestPlayer(state.teams[throwingTeam], ball.x, ball.y);
  const y = top ? PITCH.y0 + 10 : PITCH.y1 - 10;
  const x = Math.max(PITCH.x0 + 30, Math.min(PITCH.x1 - 30, ball.x));
  placeBall(ball, x, y);
  giveBall(ball, taker);
  taker.hasBall = true;
  taker.x = x; taker.y = y;
  state.banner = { title: 'THROW-IN', sub: `${TEAMS[throwingTeam].name} ball`, alpha: 1 };
  state.phase = 'deadball';
  state.phaseT = 0;
  state.controlled = throwingTeam === 0 ? taker : nearestPlayer(state.teams[0], x, y);
}

// Which team scores when the ball crosses a goal line.
function scorerForGoal(kind) {
  // Team 0 attacks right when attackRight; the left goal is attacked by
  // the team going left, so a 'goal-left' is scored by the left-attacker.
  if (kind === 'goal-left') return state.attackRight ? 1 : 0;
  return state.attackRight ? 0 : 1;
}

function switchControl() {
  const ball = state.ball;
  const kites = state.teams[0];
  if (ball.owner && ball.owner.team === 0) {
    state.controlled = ball.owner;
    return;
  }
  const nearest = nearestPlayer(kites, ball.x, ball.y);
  if (!state.controlled) { state.controlled = nearest; return; }
  const dNow = Math.hypot(state.controlled.x - ball.x, state.controlled.y - ball.y);
  const dNew = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
  if (nearest !== state.controlled && dNew < dNow - 30) state.controlled = nearest;
}

function bestPassTarget(carrier) {
  const mouth = goalMouth(carrier.team);
  let best = null, bestScore = -Infinity;
  for (const m of state.teams[carrier.team]) {
    if (m === carrier) continue;
    const forward = (m.x - carrier.x) * mouth.dir;
    let nearestOpp = Infinity;
    for (const q of state.teams[1 - carrier.team]) {
      nearestOpp = Math.min(nearestOpp, Math.hypot(q.x - m.x, q.y - m.y));
    }
    const dist = Math.hypot(m.x - carrier.x, m.y - carrier.y);
    const score = forward * 1.1 + nearestOpp * 1.6 - dist * 0.45;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function humanPass() {
  const p = state.controlled;
  const ball = state.ball;
  if (!p || ball.owner !== p) return;
  let target = bestPassTarget(p);
  // Clicking a team-mate passes straight to them.
  if (input.click) {
    const clicked = nearestPlayer(state.teams[0], input.click.x, input.click.y);
    if (clicked && clicked !== p && Math.hypot(clicked.x - input.click.x, clicked.y - input.click.y) < 34) {
      target = clicked;
    }
  }
  if (!target) return;
  kickPass(ball, p, target, target.vx * 0.22, target.vy * 0.22);
  p.hasBall = false;
  playKick(0.5);
}

function humanShoot() {
  const p = state.controlled;
  const ball = state.ball;
  if (!p || ball.owner !== p) return;
  const mouth = goalMouth(0);
  let aimX = mouth.x;
  let aimY = PITCH.cy + (Math.random() - 0.5) * 70;
  if (input.click) {
    // Clicking towards the goal shoots at the click point.
    const c = input.click;
    if ((state.attackRight && c.x > PITCH.x1 - 260) || (!state.attackRight && c.x < PITCH.x0 + 260)) {
      aimX = c.x; aimY = c.y;
    }
  }
  const dist = Math.hypot(aimX - p.x, aimY - p.y);
  const power = Math.max(0.4, Math.min(1, 0.45 + (1 - dist / 700) * 0.55)) * (p.stamina < PLAYER.tiredBelow ? 0.75 : 1);
  kickShot(ball, p, aimX, aimY, power);
  p.hasBall = false;
  playKick(power);
}

function humanTackle(now) {
  const p = state.controlled;
  const ball = state.ball;
  if (!p || !ball.owner || ball.owner.team === 0) return;
  const carrier = ball.owner;
  const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
  if (d > PLAYER.tackleRadius + 14) {
    // Lunge at the ball: a short burst of speed towards the carrier.
    const ang = Math.atan2(carrier.y - p.y, carrier.x - p.x);
    p.vx += Math.cos(ang) * 260;
    p.vy += Math.sin(ang) * 260;
    return;
  }
  if (now - p.tackleAt < PLAYER.tackleCooldown) return;
  p.tackleAt = now;
  if (Math.random() < 0.5) {
    carrier.hasBall = false;
    ball.owner = null; ball.receiver = null; ball.vx = 0; ball.vy = 0;
    p.hasBall = true;
    giveBall(ball, p);
    playKick(0.3);
  } else {
    const ang = Math.atan2(carrier.y - p.y, carrier.x - p.x) + (Math.random() - 0.5) * 1.2;
    carrier.hasBall = false;
    kickLoose(ball, carrier, ang, 260);
    playKick(0.4);
  }
}

function update(dt) {
  state.now += dt;
  const ball = state.ball;

  // The clock only runs while the ball is live.
  if (state.phase === 'play') {
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      if (state.half === 1) {
        state.phase = 'halftime';
        state.phaseT = 0;
        state.banner = { title: 'HALF TIME', sub: `${TEAMS[0].short} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].short} — teams swap ends`, alpha: 1 };
        playWhistle(1);
      } else {
        state.phase = 'fulltime';
        state.banner = null;
        playWhistle(2);
      }
    }
  }

  // Phase timers.
  state.phaseT += dt;
  if (state.phase === 'kickoff' && state.phaseT > MATCH.kickoffPause) {
    state.phase = 'play';
    state.banner = null;
  } else if (state.phase === 'goal' && state.phaseT > MATCH.goalCelebration) {
    state.banner = null;
    if (state.clock <= 0 && state.half === 2) { state.phase = 'fulltime'; }
    else startKickoff(state.concededTeam ?? 1);
  } else if (state.phase === 'deadball' && state.phaseT > MATCH.deadBallPause) {
    state.phase = 'play';
    state.banner = null;
  } else if (state.phase === 'halftime' && state.phaseT > 2.5) {
    state.half = 2;
    state.attackRight = !state.attackRight;
    state.clock = MATCH.halfSeconds;
    state.banner = null;
    startKickoff(1);
  }

  // Banner fade.
  if (state.banner) state.banner.alpha = Math.max(0, state.banner.alpha - dt * 0.55);

  if (state.phase === 'title' || state.phase === 'fulltime') {
    if (input.startPressed || input.restartPressed || input.click) {
      playClick();
      resetMatch();
      input.endFrame();
      return;
    }
  }

  if (state.phase !== 'play') {
    // Kick-off, goal celebration and dead-ball pauses: the players hold
    // still, but the crowd and the confetti keep moving.
    const nearGoal = Math.min(Math.abs(state.ball.x - PITCH.x0), Math.abs(state.ball.x - PITCH.x1)) < 220;
    updateCrowd(state.crowd, dt, nearGoal);
    state.particles = updateConfetti(state.particles, dt);
    setCrowdBed(state.crowd.excitement + state.crowd.roar);
    input.endFrame();
    return;
  }

  // --- live play ---
  input.poll();
  if (input.moveX !== 0 || input.moveY !== 0) state.moveTarget = null;

  // The human's player.
  const p = state.controlled;
  if (p) {
    if (state.moveTarget && input.moveX === 0 && input.moveY === 0) {
      const d = Math.hypot(state.moveTarget.x - p.x, state.moveTarget.y - p.y);
      if (d < 12) state.moveTarget = null;
      else {
        const ang = Math.atan2(state.moveTarget.y - p.y, state.moveTarget.x - p.x);
        moveControlled(p, Math.cos(ang), Math.sin(ang), input.sprint, dt);
      }
    } else {
      moveControlled(p, input.moveX, input.moveY, input.sprint, dt);
    }
  }

  // Mouse click: a waypoint, unless it is a pass or a shot.
  if (input.click && state.phase === 'play') {
    if (ball.owner === p && ball.owner) {
      const mate = nearestPlayer(state.teams[0], input.click.x, input.click.y);
      if (mate && mate !== p && Math.hypot(mate.x - input.click.x, mate.y - input.click.y) < 34) {
        humanPass();
      } else if ((state.attackRight && input.click.x > PITCH.x1 - 260) || (!state.attackRight && input.click.x < PITCH.x0 + 260)) {
        humanShoot();
      } else {
        state.moveTarget = { x: input.click.x, y: input.click.y };
      }
    } else if (!ball.owner) {
      state.moveTarget = { x: input.click.x, y: input.click.y };
    }
  }

  if (state.phase === 'play') {
    if (input.passPressed) {
      if (ball.owner === p) humanPass();
      else humanTackle(state.now);
    }
    if (input.shootPressed) humanShoot();
    if (input.restartPressed) resetMatch();
  }

  updateAI(state, dt, state.now);
  switchControl();

  // Ball physics and what the ball does at the lines.
  if (state.phase === 'play') {
    const event = updateBall(ball, dt);
    if (event === 'goal-left' || event === 'goal-right') {
      const gx = event === 'goal-left' ? PITCH.x0 : PITCH.x1;
      onGoal(scorerForGoal(event), gx);
    } else if (event === 'out-left' || event === 'out-right') {
      onOutOfPlay(event);
    } else if (event === 'throw-top' || event === 'throw-bottom') {
      onThrowIn(event === 'throw-top');
    }
    if (state.phase === 'play') {
      if (tryTrap(ball, state.teams)) state.controlled = ball.owner.team === 0 ? ball.owner : state.controlled;
      else if (tryPickup(ball, state.teams)) switchControl();
    }
  }

  // Crowd excitement swells when the ball is near either goal.
  const nearGoal = Math.min(Math.abs(ball.x - PITCH.x0), Math.abs(ball.x - PITCH.x1)) < 220;
  updateCrowd(state.crowd, dt, nearGoal);
  state.particles = updateConfetti(state.particles, dt);
  setCrowdBed(state.crowd.excitement + state.crowd.roar);
  input.endFrame();
}

function draw(time) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawPitch(ctx, time);
  drawCrowd(ctx, state.crowd, time);
  // Players, sorted so lower ones draw over higher ones.
  const players = [...allPlayers(state.teams)].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, p === state.controlled && state.phase !== 'title', time);
  drawBall(ctx, state.ball);
  drawConfetti(ctx, state.particles);
  drawScoreboard(ctx, state);
  if (state.banner && state.banner.alpha > 0) {
    drawBanner(ctx, state.banner.title, state.banner.sub, state.banner.alpha);
  }
  if (state.phase === 'title') drawTitle(ctx, state, time);
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
}

function frame(tms) {
  const time = tms / 1000;
  if (!state.frozen) {
    const dt = Math.min(0.05, Math.max(0.0001, time - (frame.last ?? time)));
    frame.last = time;
    update(dt);
  }
  draw(state.frozen ? 1.0 : time);
  // A debug handle for play-testing (read-only state, no network, no cheat).
window.__showdown = state;

requestAnimationFrame(frame);
}

// Staged screenshot scenes (?shot=kickoff|play|goal|end&seed=N).
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '1');
  state.phase = 'title';
  placeFormation(state.teams, true);
  applyShot(state, shot, seed);
  state.controlled = state.controlled || state.teams[0][4];
} else {
  placeFormation(state.teams, true);
  placeBall(state.ball, PITCH.cx, PITCH.cy);
  const fw = state.teams[0].find((p) => p.role === 'FW');
  giveBall(state.ball, fw);
  fw.hasBall = true;
  state.controlled = fw;
}

requestAnimationFrame(frame);
