// Keyboard + mouse input: WASD/arrows drive, Space drifts, E/F/click uses the item.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = { steer: 0, accelerate: false, brake: false, drift: false, useItem: false };
  const down = (codes) => codes.some((c) => keys.has(c));

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'KeyF') input.useItem = true;
    if (e.code === 'Enter') hooks.onConfirm();
    if (e.code === 'KeyR') hooks.onRestart();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'KeyM') hooks.onMute();
    if (hooks.onKey) hooks.onKey(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => {
    hooks.onPointer(e);
    input.useItem = true;
  });
  // Touch / mouse steer: hold left or right half while pressing.
  let pointerSteer = 0;
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons > 0) pointerSteer = e.clientX < window.innerWidth / 2 ? -1 : 1;
  });
  canvas.addEventListener('pointerup', () => { pointerSteer = 0; });

  return {
    poll() {
      input.steer = (down(['ArrowLeft', 'KeyA']) ? -1 : 0) + (down(['ArrowRight', 'KeyD']) ? 1 : 0) + pointerSteer;
      input.steer = Math.max(-1, Math.min(1, input.steer));
      input.accelerate = down(['ArrowUp', 'KeyW']);
      input.brake = down(['ArrowDown', 'KeyS']);
      input.drift = down(['Space', 'ShiftLeft', 'ShiftRight']);
      const snapshot = { ...input };
      input.useItem = false;
      return snapshot;
    },
  };
}
