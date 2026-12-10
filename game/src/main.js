// Boot and the one loop: one key press is one turn, and the renderer paints
// what is there. The game moves between three screens: title, play and over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createGame, PHASE_WON, PHASE_DEAD } from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { ACTION_CONFIRM, ACTION_EAT, ACTION_NEW, ACTION_WAIT, createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
let game = createGame(seed);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(window);
  let screen = SCREEN_TITLE;

  function startGame() {
    game = createGame(seed);
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${seed}. ${game.state.map.quest.title}. ${game.state.map.clue}`);
  }

  function newMountain() {
    const fresh = Math.floor(Math.random() * 4294967296);
    game = createGame(fresh);
    screen = SCREEN_PLAY;
    announce(`A new mountain. Seed ${fresh}. ${game.state.map.quest.title}.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    const move = input.takeMove();
    const choice = input.takeChoice();

    if (actions & ACTION_NEW && screen !== SCREEN_TITLE) newMountain();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_PLAY) {
      if (game.state.encounter) {
        if (choice) {
          game.chooseEncounter(choice);
          if (game.state.phase === PHASE_DEAD) screen = SCREEN_OVER;
          else if (game.state.phase === PHASE_WON) screen = SCREEN_OVER;
        }
      } else {
        if (move) {
          game.move(move[0], move[1]);
          if (game.state.phase === PHASE_DEAD || game.state.phase === PHASE_WON) screen = SCREEN_OVER;
        }
        if (actions & ACTION_WAIT) game.wait();
        if (actions & ACTION_EAT) game.eat();
      }
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) newMountain();
    }
    renderer.draw(game.state, screen);
  }

  announce('When the Mountain Calls. Press Enter to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
