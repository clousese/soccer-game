[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/clousese/soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/clousese/soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Sunday League Showdown

An original 2D soccer game for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600).

Red Kites vs Blue Herons, 5-a-side under the lights. You play the Kites: pass, press, shoot, and mind your stamina across two one-minute halves. Shape the move instead of chasing the ball — a pass travels to a runner in stride, a shot rises towards the top corner, and the crowd erupts when the ball crosses the line.

## How to play

Open `game/index.html` in desktop Chrome. It plays offline from its own files — no network requests, every sound synthesised in code.

- Move: WASD / Arrow keys. Sprint: Shift (drains stamina; tired players slow down and shoot weaker).
- Pass: Space, or click a team-mate to pass straight to them.
- Shoot: X, or click towards the goal.
- Tackle: Space while defending (lunges at the carrier when further away).
- Click anywhere else to send your player running there.
- R restarts the match; Enter kicks off from the title screen.

A match lasts two minutes. If the scores are level at full time it ends a draw; the team with more goals wins. Throw-ins, corners and goal kicks keep the ball live.

## Layout

- `game/index.html` — the page shell (canvas + scripts).
- `game/src/config.js` — pitch, teams, clock, speeds, and every tunable number.
- `game/src/rng.js` — a seeded generator so screenshot scenes are reproducible.
- `game/src/audio.js` — kicks, whistles and crowd cheers, synthesised with Web Audio.
- `game/src/input.js` — keyboard and mouse state.
- `game/src/pitch.js` — the pitch: stripes, markings, goals, stands.
- `game/src/ball.js` — ball physics, rising shots, post bounces, the goal test.
- `game/src/players.js` — the footballers: movement, stamina, switching, trapping.
- `game/src/ai.js` — pressing, passing, shooting and goalkeeping for both teams.
- `game/src/crowd.js` — the supporters, their excitement, and goal confetti.
- `game/src/scoreboard.js` — scoreboard, clock, banners, title and full-time screens.
- `game/src/shots.js` — deterministic staged scenes (`?shot=kickoff|play|goal|end`).
- `game/src/main.js` — boot, frame loop, and the match state machine.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## License

MIT — see [LICENSE](LICENSE).
