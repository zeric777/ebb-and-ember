// Keyboard and mouse. Held keys are read as a state; presses are queued and taken once.
const MOVES = { KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump' };
const PRESSES = { KeyE: 'use', KeyM: 'chart', Tab: 'chart', KeyR: 'whistle', KeyT: 'bell', Escape: 'pause', KeyP: 'pause', Space: 'jump', KeyC: 'look', KeyN: 'mute' };

export function createInput(canvas) {
  const held = { forward: false, back: false, left: false, right: false, sprint: false, jump: false };
  const presses = new Set();
  const mouse = { dx: 0, dy: 0, wheel: 0, dragging: false };

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const move = MOVES[event.code], press = PRESSES[event.code];
    if (!move && !press) return;
    event.preventDefault();
    if (move) held[move] = true;
    if (press && !event.repeat) presses.add(press);
  });
  window.addEventListener('keyup', (event) => {
    const move = MOVES[event.code];
    if (move) held[move] = false;
  });
  function release() {
    for (const k in held) held[k] = false;
    mouse.dragging = false;
  }
  window.addEventListener('blur', release);
  canvas.addEventListener('pointerdown', () => {
    mouse.dragging = true;
  });
  window.addEventListener('pointerup', () => {
    mouse.dragging = false;
  });
  window.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== canvas && !mouse.dragging) return;
    mouse.dx += event.movementX;
    mouse.dy += event.movementY;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    mouse.wheel += Math.sign(event.deltaY);
  }, { passive: false });

  return {
    held, release,
    axisX: () => (held.right ? 1 : 0) - (held.left ? 1 : 0),
    axisY: () => (held.forward ? 1 : 0) - (held.back ? 1 : 0),
    pressed(name) {
      return presses.delete(name);
    },
    clear: () => presses.clear(),
    takeMouse() {
      const taken = { ...mouse };
      mouse.dx = 0;
      mouse.dy = 0;
      mouse.wheel = 0;
      return taken;
    },
    grab() {
      try {
        const asked = canvas.requestPointerLock?.();
        asked?.catch?.(() => {});
      } catch {
        // Without pointer lock, dragging with the mouse still turns the camera.
      }
    },
  };
}
