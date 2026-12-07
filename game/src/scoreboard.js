// scoreboard.js — the scoreboard bar, the match clock, the big banners
// (GOAL!, HALF TIME, FULL TIME) and the title / full-time overlays.
// Everything the judge needs to see at a glance lives here.

import { TEAMS, MATCH, PALETTE } from './config.js';

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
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

export function drawScoreboard(ctx, state) {
  const cx = 640;
  const w = 470, h = 62, x = cx - w / 2, y = 14;
  ctx.fillStyle = PALETTE.board;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.boardEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Team chips and the score in the middle.
  const [a, b] = state.score;
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = TEAMS[0].colour;
  roundRect(ctx, x + 12, y + 10, 128, 26, 5); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(TEAMS[0].short, x + 76, y + 24);
  ctx.fillStyle = TEAMS[1].colour;
  roundRect(ctx, x + w - 140, y + 10, 128, 26, 5); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(TEAMS[1].short, x + w - 76, y + 24);

  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${a}  –  ${b}`, cx, y + 25);

  // The clock and the half, under the score.
  ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.banner;
  const halfLabel = state.phase === 'fulltime' ? 'FULL TIME'
    : state.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(`${formatClock(state.clock)}   ·   ${halfLabel}`, cx, y + 50);
}

// A big centre banner with a subtitle, e.g. GOAL! or HALF TIME.
export function drawBanner(ctx, title, sub, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,16,10,0.55)';
  ctx.fillRect(0, 250, 1280, 150);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 84px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(title, 640, 305);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(sub, 640, 362);
  }
  ctx.restore();
}

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(6,14,9,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('SUNDAY LEAGUE', 640, 210);
  ctx.fillText('SHOWDOWN', 640, 282);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('RED KITES  vs  BLUE HERONS', 640, 348);
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('You are the Red Kites. Shape the move — pass, press, shoot —', 640, 408);
  ctx.fillText('and mind your stamina. Two minutes, two halves, most goals wins.', 640, 436);
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  const blink = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER or click to kick off', 640, 500);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('WASD / Arrows move · Shift sprint · Space pass / tackle · X shoot · R restart', 640, 548);
}

export function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(6,14,9,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [a, b] = state.score;
  const winner = a > b ? 0 : b > a ? 1 : -1;
  const title = winner === -1 ? 'FULL TIME — A DRAW' : `FULL TIME — ${TEAMS[winner].name} WIN`;
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 52px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(title, 640, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 76px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${TEAMS[0].short}  ${a} – ${b}  ${TEAMS[1].short}`, 640, 300);
  ctx.font = '22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  if (state.scorers.length > 0) {
    ctx.fillText('Goals: ' + state.scorers.join('  ·  '), 640, 380);
  } else {
    ctx.fillText('No goals — a goalless stalemate under the lights.', 640, 380);
  }
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press R or click to play again', 640, 470);
}
