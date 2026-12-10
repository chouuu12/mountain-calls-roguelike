// The game's rules and state, with no drawing and no browser in it. One key
// press is one turn: the adventurer moves, then the mountain answers. Every
// action is written to the action log, so two runs of the same seed and the
// same keys produce the same log, byte for byte.
import { MAP_W, MAP_H, T, PLAYER_MAX_HP, START_RATIONS, TORCH_USES, GEAR, REGION_NAMES } from './config.js';
import { createRandom, rollInt } from './random.js';
import { generateMap, regionAt, tilePassable, tileRefusal } from './map.js';
import { encounterOptions, encounterTitle, resolveEncounter } from './encounter.js';

export const PHASE_OUT = 'out';
export const PHASE_RETURN = 'return';
export const PHASE_WON = 'won';
export const PHASE_DEAD = 'dead';

/** Terrain underfoot where the encounter happens: ledge, narrow corridor, or open ground. */
function terrainAt(map, x, y) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const g = map.grid[y + dy]?.[x + dx];
    if (g === T.CHASM || g === T.ICE) return 'ledge';
  }
  if (regionAt(x, y) === -1) return 'narrow';
  return 'open';
}

function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y) ?? null;
}

function gearSpotAt(state, x, y) {
  return state.map.gearSpots.find((g) => g.x === x && g.y === y) ?? null;
}

export function createGame(seed) {
  const map = generateMap(seed);
  const random = createRandom(seed ^ 0x9e3779b9);
  const state = {
    seed,
    map,
    player: { x: map.start.x, y: map.start.y, hp: PLAYER_MAX_HP, rations: START_RATIONS, torchUses: 0 },
    gear: new Set(),
    enemies: map.enemies.map((e) => ({ ...e })),
    phase: PHASE_OUT,
    questDone: false,
    turns: 0,
    messages: [],
    log: [],
    encounter: null,
    outcome: '',
    visited: new Set([0]),
    passChanged: false,
    beast: map.quest.kind === 'beast' ? { x: map.target.x, y: map.target.y, kind: 'beast', hp: 5, stance: 'ancient' } : null,
  };

  function say(text) {
    state.messages.push(text);
    if (state.messages.length > 6) state.messages.shift();
  }
  function record(text) {
    state.log.push(`T${String(state.turns).padStart(4, '0')} ${text}`);
  }

  function currentRegion() {
    return regionAt(state.player.x, state.player.y);
  }

  /** The pass changes behind the adventurer once the quest is settled. */
  function applyPassChange() {
    if (state.passChanged) return;
    state.passChanged = true;
    // Rockfall seals one corridor out of the quest's region — the way back
    // must go around, never through the same cut. The other corridors stay
    // open, so the return is a detour, not a trap.
    let nearest = null;
    let nearestDist = Infinity;
    for (const corridor of state.map.gateCorridors) {
      for (const tile of corridor.tiles) {
        const dist = Math.abs(tile.x - state.player.x) + Math.abs(tile.y - state.player.y);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = corridor;
        }
      }
    }
    for (const tile of nearest?.tiles ?? []) {
      state.map.grid[tile.y][tile.x] = T.RUBBLE;
    }
    // Snowdrifts pile up across the lower pass.
    let placed = 0;
    let guard = 0;
    while (placed < 6 && guard < 300) {
      guard += 1;
      const x = 2 + rollInt(random, MAP_W - 4);
      const y = 2 + rollInt(random, MAP_H - 4);
      if (state.map.grid[y][x] === T.FLOOR) {
        state.map.grid[y][x] = T.SNOWDRIFT;
        placed += 1;
      }
    }
    // Fresh wolves move into the changed pass.
    for (let i = 0; i < 2; i += 1) {
      const region = 1 + rollInt(random, 4);
      const r = { x0: (region % 3) * 26, y0: Math.floor(region / 3) * 12 };
      for (let guard2 = 0; guard2 < 60; guard2 += 1) {
        const x = r.x0 + 2 + rollInt(random, 20);
        const y = r.y0 + 2 + rollInt(random, 7);
        if (state.map.grid[y][x] === T.FLOOR && !enemyAt(state, x, y)) {
          state.enemies.push({ x, y, kind: 'wolf', hp: 3, stance: 'hungry' });
          break;
        }
      }
    }
    say('The pass has changed behind you: rockfall seals the high trail.');
    record('pass-changed rockfall snowdrifts wolves');
  }

  function finishQuest(how) {
    state.questDone = true;
    state.phase = PHASE_RETURN;
    say(how);
    say('Now get back to the trailhead cairn (H) - the pass has changed.');
    record('quest-done');
    applyPassChange();
  }

  function die(cause) {
    state.phase = PHASE_DEAD;
    state.outcome = cause;
    record(`died: ${cause}`);
    say(`You die - ${cause}`);
  }

  function win() {
    state.phase = PHASE_WON;
    state.outcome = `You carried ${map.quest.title.toLowerCase()} back down the mountain.`;
    record('won');
  }

  function moveEnemies() {
    for (const e of state.enemies) {
      if (e.kind === 'goat') {
        if (random() < 0.25) {
          const dx = rollInt(random, 3) - 1;
          const dy = rollInt(random, 3) - 1;
          const nx = e.x + dx;
          const ny = e.y + dy;
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          if (tilePassable(state.map.grid[ny]?.[nx], state.gear) && !enemyAt(state, nx, ny) && !(nx === state.player.x && ny === state.player.y)) {
            e.x = nx;
            e.y = ny;
          }
        }
        continue;
      }
      // A wolf stalks the adventurer while it is close, and stops one step short.
      const dx = state.player.x - e.x;
      const dy = state.player.y - e.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 6 || Math.max(Math.abs(dx), Math.abs(dy)) <= 1) continue;
      const stepX = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
      const stepY = Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy);
      const tries = stepX !== 0 ? [[stepX, 0], [0, Math.sign(dy)]] : [[0, stepY], [Math.sign(dx), 0]];
      for (const [sx, sy] of tries) {
        const nx = e.x + sx;
        const ny = e.y + sy;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        if (Math.max(Math.abs(state.player.x - nx), Math.abs(state.player.y - ny)) < 1) continue;
        if (tilePassable(state.map.grid[ny]?.[nx], state.gear) && !enemyAt(state, nx, ny) && state.map.grid[ny][nx] !== T.RELIC && state.map.grid[ny][nx] !== T.SHRINE) {
          e.x = nx;
          e.y = ny;
          break;
        }
      }
    }
  }

  function endTurn(cost) {
    state.turns += cost;
    const region = currentRegion();
    if (region >= 0) state.visited.add(region);
    moveEnemies();
  }

  function pickUpGear(spot) {
    const gear = GEAR[spot.gear.toUpperCase()];
    state.gear.add(spot.gear);
    if (spot.gear === 'torch') state.player.torchUses = TORCH_USES;
    state.map.gearSpots = state.map.gearSpots.filter((g) => g !== spot);
    say(`Picked up ${gear.name} - ${gear.blurb}.`);
    record(`pickup ${spot.gear}`);
  }

  function stepOnto(x, y) {
    const glyph = state.map.grid[y][x];
    const spot = gearSpotAt(state, x, y);
    if (spot) pickUpGear(spot);
    if (glyph === T.RELIC && state.map.quest.kind === 'relic') {
      state.map.grid[y][x] = T.FLOOR;
      finishQuest('You lift the Sunken Bell from the stones. It rings once, low.');
    } else if (glyph === T.SHRINE && state.map.quest.kind === 'curse') {
      state.map.grid[y][x] = T.FLOOR;
      finishQuest('You speak the breaking word. The curse lifts like fog off the hollow.');
    }
    if (state.phase === PHASE_RETURN && x === state.map.home.x && y === state.map.home.y) {
      win();
    }
  }

  function openEncounter(kind, enemy, x, y) {
    const terrain = terrainAt(state.map, x, y);
    state.encounter = {
      kind,
      enemy,
      x,
      y,
      terrain,
      stance: enemy.stance,
      title: encounterTitle(kind, enemy.stance),
      options: encounterOptions(kind, { gear: state.gear, rations: state.player.rations, torchUses: state.player.torchUses, terrain, stance: enemy.stance }),
    };
    record(`encounter ${kind} at (${x},${y}) terrain=${terrain} stance=${enemy.stance}`);
  }

  function move(dx, dy) {
    if (state.phase === PHASE_WON || state.phase === PHASE_DEAD || state.encounter) return;
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) return;
    const glyph = state.map.grid[ny][nx];

    // The Pale Beast holds its ground: stepping at it opens the quest encounter.
    if (state.beast && nx === state.beast.x && ny === state.beast.y) {
      openEncounter('beast', state.beast, nx, ny);
      return;
    }
    const enemy = enemyAt(state, nx, ny);
    if (enemy) {
      openEncounter(enemy.kind, enemy, nx, ny);
      return;
    }
    if (!tilePassable(glyph, state.gear)) {
      say(tileRefusal(glyph));
      record(`blocked ${glyph} at (${nx},${ny})`);
      return;
    }
    state.player.x = nx;
    state.player.y = ny;
    const cost = glyph === T.STREAM || glyph === T.SNOWDRIFT ? 2 : 1;
    record(`move (${nx},${ny}) ${glyph} cost=${cost}`);
    stepOnto(nx, ny);
    if (state.phase === PHASE_WON) return;
    endTurn(cost);
  }

  function chooseEncounter(key) {
    const enc = state.encounter;
    if (!enc) return;
    const ctx = { gear: state.gear, rations: state.player.rations, torchUses: state.player.torchUses, terrain: enc.terrain, stance: enc.stance };
    const result = resolveEncounter(random, enc.kind, key, ctx);
    for (const line of result.lines) say(line);
    record(`encounter ${enc.kind} choice=${key} damage=${result.damage} dead=${result.enemyDead} fled=${result.enemyFled} aside=${result.steppedAside}`);
    state.player.hp -= result.damage;
    state.player.rations -= result.rationsUsed;
    state.player.torchUses -= result.torchUsed;
    if (result.enemyDead || result.enemyFled) {
      if (enc.kind === 'beast') {
        state.beast = null;
        state.map.grid[enc.y][enc.x] = T.FLOOR;
        finishQuest('The Pale Beast is driven from the pass. The shrine stones stand quiet.');
      } else {
        state.enemies = state.enemies.filter((e) => e !== enc.enemy);
      }
    }
    if (result.steppedAside && enc.kind !== 'beast') {
      // The way opens: the creature gives ground to a neighbouring floor tile.
      const moved = shiftAside(enc.enemy);
      if (moved) {
        state.player.x = enc.x;
        state.player.y = enc.y;
      }
    } else if (result.steppedAside && enc.kind === 'beast') {
      const moved = shiftAside(enc.enemy);
      if (moved) {
        state.player.x = enc.x;
        state.player.y = enc.y;
      }
    }
    state.encounter = null;
    if (state.player.hp <= 0) {
      die(enc.kind === 'beast' ? 'mauled by the Pale Beast' : enc.kind === 'wolf' ? 'torn down by a ridge wolf' : 'butted off a ledge by a mountain goat');
      return;
    }
    endTurn(result.turnsCost);
  }

  function shiftAside(enemy) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = enemy.x + dx;
      const ny = enemy.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (!tilePassable(state.map.grid[ny][nx], state.gear)) continue;
      if (enemyAt(state, nx, ny) || (nx === state.player.x && ny === state.player.y)) continue;
      enemy.x = nx;
      enemy.y = ny;
      return true;
    }
    return false;
  }

  function wait() {
    if (state.phase === PHASE_WON || state.phase === PHASE_DEAD || state.encounter) return;
    record('wait');
    endTurn(1);
  }

  function eat() {
    if (state.phase === PHASE_WON || state.phase === PHASE_DEAD || state.encounter) return;
    if (state.player.rations <= 0) {
      say('No rations left.');
      return;
    }
    if (state.player.hp >= PLAYER_MAX_HP) {
      say('Already hale - save the ration.');
      return;
    }
    state.player.rations -= 1;
    state.player.hp = Math.min(PLAYER_MAX_HP, state.player.hp + 3);
    say('You eat a ration. +3 HP.');
    record('eat ration');
    endTurn(1);
  }

  function outcomeLines() {
    const region = currentRegion();
    const regionName = region >= 0 ? `${REGION_NAMES[region]} (region ${region + 1}/9)` : 'between regions';
    return {
      outcome: state.outcome,
      turns: state.turns,
      regionsVisited: state.visited.size,
      regionName,
      gearFound: state.gear.size,
      questDone: state.questDone,
    };
  }

  return {
    state,
    move,
    wait,
    eat,
    chooseEncounter,
    currentRegion,
    outcomeLines,
  };
}
