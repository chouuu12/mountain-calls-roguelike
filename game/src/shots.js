// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the
// real rules forward from a fresh game with a scripted autopilot, so the frame
// is what a short game really looks like and the same seed always gives the
// same frame. No scene edits pixels by hand.
import { createGame, PHASE_RETURN, PHASE_DEAD, PHASE_WON } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { regionAt } from './map.js';

/** Breadth-first path over passable tiles (gear-aware) from `from` to `to`. */
function findPath(game, from, to) {
  const { map, gear } = game.state;
  const key = (x, y) => `${x},${y}`;
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  const passable = (x, y) => {
    if (x < 0 || y < 0 || x >= map.grid[0].length || y >= map.grid.length) return false;
    const g = map.grid[y][x];
    if (g === '#' || g === 'T' || g === 'o' || g === 'X') return false;
    if (g === '=' && !gear.has('rope')) return false;
    if (g === '%' && !gear.has('torch')) return false;
    if (g === ':' && !gear.has('crampons')) return false;
    return true;
  };
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let node = cur;
      while (node) {
        path.unshift(node);
        node = prev.get(key(node.x, node.y));
      }
      return path.slice(1);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!passable(nx, ny) || prev.has(key(nx, ny))) continue;
      // Never path through a creature: encounters need a chosen answer.
      if (game.state.enemies.some((e) => e.x === nx && e.y === ny)) continue;
      if (game.state.beast && game.state.beast.x === nx && game.state.beast.y === ny) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Walk the game along `path`, one turn per step, stopping at an encounter. */
function walkPath(game, path) {
  for (const step of path ?? []) {
    if (game.state.encounter || game.state.phase === PHASE_DEAD || game.state.phase === PHASE_WON) break;
    game.move(step.x - game.state.player.x, step.y - game.state.player.y);
  }
}

/** Walk toward `to`, collecting every gear glint on the way when reachable. */
function walkCollecting(game, to) {
  for (let round = 0; round < 4; round += 1) {
    const path = findPath(game, game.state.player, to);
    if (!path) return false;
    walkPath(game, path);
    if (game.state.encounter || game.state.phase !== 'out' && game.state.phase !== PHASE_RETURN) return true;
    if (game.state.player.x === to.x && game.state.player.y === to.y) return true;
  }
  return game.state.player.x === to.x && game.state.player.y === to.y;
}

/** Walk to every gear glint the pass lets the adventurer reach, key gear first. */
function collectGear(game) {
  const spots = [...game.state.map.gearSpots];
  spots.sort((a, b) => (a.gear === game.state.map.keyGear ? -1 : 0) - (b.gear === game.state.map.keyGear ? -1 : 0));
  for (const spot of spots) {
    const path = findPath(game, game.state.player, spot);
    if (!path) continue;
    walkPath(game, path);
    if (game.state.encounter) {
      // Pay the toll and carry on: a ration always buys the way past.
      game.chooseEncounter(game.state.player.rations > 0 ? '3' : '2');
    }
  }
}

/**
 * Stage the named scene and return the screen to draw. Seeds are chosen so
 * each scene shows what it must: start shows the title and the clue; play
 * shows an ordinary wolf encounter with its choices; return shows the pass
 * changed after the quest; end shows a run ended by death with its outcome.
 */
export function stageShot(name, game) {
  if (name === 'play') {
    // Walk to a wolf in the near half of the pass (no gate in the way) and
    // step at it: the encounter panel opens.
    const near = game.state.enemies.filter((e) => e.kind === 'wolf' && [2, 4].includes(regionAt(e.x, e.y)));
    const wolf = near[0] ?? game.state.enemies.find((e) => e.kind === 'wolf');
    if (wolf) {
      const next = { x: wolf.x, y: wolf.y };
      // Approach from a neighbouring tile, then step onto the wolf.
      const approach = findPath(game, game.state.player, { x: wolf.x - 1, y: wolf.y })
        ?? findPath(game, game.state.player, { x: wolf.x, y: wolf.y - 1 })
        ?? findPath(game, game.state.player, { x: wolf.x + 1, y: wolf.y });
      walkPath(game, approach);
      if (!game.state.encounter) game.move(next.x - game.state.player.x, next.y - game.state.player.y);
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'return') {
    // Finish the quest, then walk a few steps back: rubble, snowdrifts and
    // fresh wolves show the pass changed.
    collectGear(game);
    const target = game.state.map.target;
    if (game.state.map.quest.kind === 'beast') {
      // The beast is the target: step at it until it is driven out.
      for (let tries = 0; tries < 8 && game.state.beast; tries += 1) {
        if (game.state.encounter) {
          const torch = game.state.gear.has('torch') && game.state.player.torchUses > 0;
          game.chooseEncounter(torch ? '2' : '1');
          continue;
        }
        const beast = game.state.beast;
        const adj = findPath(game, game.state.player, { x: beast.x - 1, y: beast.y })
          ?? findPath(game, game.state.player, { x: beast.x, y: beast.y - 1 })
          ?? findPath(game, game.state.player, { x: beast.x + 1, y: beast.y });
        walkPath(game, adj);
        if (game.state.encounter) continue;
        game.move(beast.x - game.state.player.x, beast.y - game.state.player.y);
      }
    } else {
      walkCollecting(game, { x: target.x - 1, y: target.y });
      if (game.state.encounter) game.chooseEncounter('3');
      walkCollecting(game, target);
    }
    if (game.state.phase === PHASE_RETURN) {
      const home = game.state.map.home;
      const back = findPath(game, game.state.player, { x: home.x, y: home.y - 3 });
      walkPath(game, (back ?? []).slice(0, 6));
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    // Grind one wolf down by sneaking at it again and again: every failed
    // sneak costs 1 HP and the wolf stays, so the mountain ends the run.
    // The outcome screen then shows why.
    for (let round = 0; round < 200 && game.state.phase !== PHASE_DEAD && game.state.phase !== PHASE_WON; round += 1) {
      if (game.state.encounter) {
        game.chooseEncounter('2');
        continue;
      }
      const wolf = game.state.enemies.find((e) => e.kind === 'wolf');
      if (!wolf) break;
      const approach = findPath(game, game.state.player, { x: wolf.x - 1, y: wolf.y })
        ?? findPath(game, game.state.player, { x: wolf.x, y: wolf.y - 1 })
        ?? findPath(game, game.state.player, { x: wolf.x + 1, y: wolf.y })
        ?? findPath(game, game.state.player, { x: wolf.x, y: wolf.y + 1 });
      walkPath(game, approach);
      if (!game.state.encounter) game.move(wolf.x - game.state.player.x, wolf.y - game.state.player.y);
    }
    return { screen: SCREEN_OVER };
  }

  // start: the title screen over a fresh mountain.
  return { screen: SCREEN_TITLE };
}

export { regionAt };
