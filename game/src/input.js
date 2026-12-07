// input.js — keyboard and mouse state, kept in one place so the game logic
// never touches DOM events directly. WASD/arrows move, Shift sprints,
// Space passes (or tackles when defending), X shoots, R restarts, Enter
// starts. Clicking a team-mate passes to them; clicking towards goal shoots.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    moveX: 0, moveY: 0,          // -1..1 movement intent, normalised
    sprint: false,
    passPressed: false,          // edge-triggered: true for one frame
    shootPressed: false,
    restartPressed: false,
    startPressed: false,
    click: null,                 // { x, y } in canvas pixels, one frame
    mouse: { x: 0, y: 0 },
  };

  const down = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ') state.passPressed = true;
    if (k === 'x' || k === 's') state.shootPressed = true;
    if (k === 'r') state.restartPressed = true;
    if (k === 'Enter') state.startPressed = true;
  };
  const up = (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  };

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousedown', (e) => {
    state.click = toCanvas(e);
    state.mouse = state.click;
  });
  canvas.addEventListener('mousemove', (e) => { state.mouse = toCanvas(e); });
  window.addEventListener('blur', () => keys.clear());

  // Recompute the movement vector from the keys held this frame.
  state.poll = () => {
    let x = 0, y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    state.moveX = len > 0 ? x / len : 0;
    state.moveY = len > 0 ? y / len : 0;
    state.sprint = keys.has('Shift');
  };

  // Edge-triggered flags are consumed at the end of each frame.
  state.endFrame = () => {
    state.passPressed = false;
    state.shootPressed = false;
    state.restartPressed = false;
    state.startPressed = false;
    state.click = null;
  };

  return state;
}
