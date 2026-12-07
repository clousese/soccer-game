// config.js — every tunable number for Sunday League Showdown, in one place.
// The pitch, the teams, the clock, and the feel of the ball.

export const VIEW = { width: 1280, height: 720 };

// The pitch rectangle, in canvas pixels. Goals sit on the left/right edges.
export const PITCH = {
  x0: 70, y0: 112, x1: 1210, y1: 608,
  get cx() { return (this.x0 + this.x1) / 2; },
  get cy() { return (this.y0 + this.y1) / 2; },
  get w() { return this.x1 - this.x0; },
  get h() { return this.y1 - this.y0; },
};

// Goal mouth: half-height in pixels, and how deep the net is drawn.
export const GOAL = { halfHeight: 58, depth: 26, crossbar: 26 };

export const MATCH = {
  totalSeconds: 120,      // a full match lasts two real minutes
  halfSeconds: 60,        // halves of one minute; teams swap ends at half time
  goalCelebration: 2.6,   // seconds the GOAL! banner stays up
  deadBallPause: 0.9,     // pause after a throw-in / goal kick before play resumes
  kickoffPause: 1.0,
};

export const TEAMS = [
  {
    name: 'RED KITES', short: 'KITES', colour: '#d9382b', dark: '#8e1d13',
    trim: '#ffffff', numberColour: '#ffffff', attackDir: 1,
  },
  {
    name: 'BLUE HERONS', short: 'HERONS', colour: '#2b6fd3', dark: '#17457f',
    trim: '#ffffff', numberColour: '#ffffff', attackDir: -1,
  },
];

// Formation spots, as fractions of the pitch (attacking to the right).
// GK, two defenders, one midfielder, one forward — 5-a-side.
export const FORMATION = [
  { role: 'GK', num: 1, fx: 0.045, fy: 0.50 },
  { role: 'DF', num: 2, fx: 0.24, fy: 0.24 },
  { role: 'DF', num: 3, fx: 0.24, fy: 0.76 },
  { role: 'MF', num: 8, fx: 0.44, fy: 0.50 },
  { role: 'FW', num: 9, fx: 0.63, fy: 0.50 },
];

export const PLAYER = {
  radius: 15,
  baseSpeed: 168,        // pixels per second, jogging
  sprintMult: 1.48,      // sprinting is faster but drains stamina
  tiredMult: 0.78,       // below the tired line a player slows down
  accel: 1500,
  trapRadius: 26,        // a team-mate traps a pass inside this distance
  tackleRadius: 20,      // a defender wins the ball this close to the carrier
  tackleCooldown: 0.55,
  staminaMax: 100,
  staminaSprintDrain: 24, // per second while sprinting
  staminaRegen: 11,       // per second while not sprinting
  tiredBelow: 25,         // stamina under this means tired
};

export const BALL = {
  radius: 8,
  friction: 0.55,        // ground friction, per second (velocity *= e^-friction*dt)
  airDrag: 0.12,
  gravity: 620,          // pixels/s^2 pulling the ball's height back down
  passSpeed: 430,        // base pass speed; longer passes go faster
  passSpeedPerPx: 0.55,  // extra pass speed per pixel of distance
  shootSpeed: 640,       // base shot speed
  shootSpeedPerPx: 0.35, // extra shot speed per pixel to the goal
  maxSpeed: 950,
  bounce: 0.62,          // how much speed a post bounce keeps
};

export const AI = {
  pressRadius: 150,      // a defender starts pressing inside this range
  shootRange: 330,       // AI shoots when this close to the goal
  passWhenPressed: 46,   // an AI carrier passes when a defender is this close
  thinkEvery: 0.18,      // seconds between AI decisions
  dribbleSpeed: 0.82,    // AI dribbles a touch slower than a sprinting human
};

export const CROWD = {
  rowsTop: 3, rowsBottom: 3,
  dotGap: 13, dotRadius: 4.5,
  excitementDecay: 0.25, // per second
};

// Colours used by more than one module.
export const PALETTE = {
  grassA: '#3d8b37', grassB: '#35802f',
  line: 'rgba(255,255,255,0.92)',
  stand: '#12291a',
  board: 'rgba(10,18,12,0.88)',
  boardEdge: '#ffd75e',
  banner: '#ffd75e',
  text: '#ffffff',
  hint: 'rgba(255,255,255,0.75)',
};
