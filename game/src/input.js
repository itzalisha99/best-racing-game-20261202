// Monsoon Grand Prix — keyboard and mouse, and nothing else.
//
// The game listens once, on the window, and keeps a small map of which keys
// are held. The race code asks the map each tick; menus ask it when a key
// is pressed. Arrows and WASD both drive, so no player has to relearn.

// Keys the game cares about, by the browser's key name.
const DRIVE_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'];

export function makeInput() {
  const held = new Set();
  const pressed = new Set();
  const listeners = [];
  return {
    held, pressed,
    attach() {
      const down = (event) => {
        if (DRIVE_KEYS.includes(event.code)) event.preventDefault();
        if (!event.repeat) pressed.add(event.code);
        held.add(event.code);
      };
      const up = (event) => { held.delete(event.code); };
      const blur = () => { held.clear(); };
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
      window.addEventListener('blur', blur);
      listeners.push(['keydown', down], ['keyup', up], ['blur', blur]);
    },
    detach() {
      for (const [type, fn] of listeners) window.removeEventListener(type, fn);
      listeners.length = 0;
    },
    // True while the key is held down this tick.
    isDown(code) { return held.has(code); },
    // True only on the tick the key went down. Menus call this, then clear.
    wasPressed(code) { return pressed.has(code); },
    clearPressed() { pressed.clear(); },
  };
}

// The driving input for this tick, from whatever keys are held: steering
// left/right, throttle, brake, and the handbrake for a wet drift.
export function readDriveInput(input) {
  const left = input.isDown('ArrowLeft') || input.isDown('KeyA');
  const right = input.isDown('ArrowRight') || input.isDown('KeyD');
  const up = input.isDown('ArrowUp') || input.isDown('KeyW');
  const down = input.isDown('ArrowDown') || input.isDown('KeyS');
  return {
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    handbrake: input.isDown('Space'),
  };
}

// A click or tap position in canvas pixels, for the menu buttons.
export function canvasClick(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}
