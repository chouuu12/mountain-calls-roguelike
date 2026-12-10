// Keyboard input. Arrow keys and HJKL/YUBN move (one turn each); digits answer
// an encounter; one-shot presses (confirm, eat, wait, new mountain) are queued
// as flags and taken once, so a press between two frames is never lost.
export const ACTION_CONFIRM = 1;
export const ACTION_EAT = 2;
export const ACTION_WAIT = 4;
export const ACTION_NEW = 8;

const MOVES = {
  ArrowUp: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyL: [1, 0],
  KeyY: [-1, -1], KeyU: [1, -1], KeyB: [-1, 1], KeyN: [1, 1],
};
const CONFIRM = new Set(['Space', 'Enter']);
const EAT = new Set(['KeyE']);
const WAIT = new Set(['Period', 'Numpad5']);
const NEW = new Set(['KeyR']);
const CHOICES = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4']);

export function createInput(target) {
  let actions = 0;
  let move = null;
  let choice = null;

  target.addEventListener('keydown', (event) => {
    if (MOVES[event.code]) {
      move = MOVES[event.code];
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (WAIT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_WAIT;
    } else if (NEW.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NEW;
    } else if (CHOICES.has(event.code)) {
      if (!event.repeat) choice = event.code.slice(-1);
    } else {
      return;
    }
    event.preventDefault();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The queued move, if any, cleared when taken. */
    takeMove() {
      const taken = move;
      move = null;
      return taken;
    },
    /** The queued encounter choice ('1'-'4'), if any, cleared when taken. */
    takeChoice() {
      const taken = choice;
      choice = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
