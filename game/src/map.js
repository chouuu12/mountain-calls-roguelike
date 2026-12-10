// The seeded mountain: nine regions, the corridors between them, the dangers,
// the gear, the quest target and the true clue. Generation uses only the seeded
// random stream, so one seed always builds the same pass.
import { MAP_W, MAP_H, REGION_W, REGION_H, REGION_GAP_X, REGION_GAP_Y, REGION_NAMES, T, GEAR, QUESTS } from './config.js';
import { pick, rollInt, shuffled } from './random.js';

export const DARK_REGION = 5;

const LANDMARKS = [
  'where the trail begins',
  'where the goats graze the ledge',
  'among the old pines',
  'below the cut, where the rope hangs',
  'in the high grass, under open sky',
  'past the pines, where no light reaches',
  'by the spring, where the goats drink',
  'above the frozen stair',
  'beneath the shrine stones',
];

const QUEST_NOUNS = {
  relic: 'the Sunken Bell',
  curse: 'the Hollow Shrine',
  beast: 'the Pale Beast',
};

/** The rectangle of region `index` (0-8, row-major over the 3x3 grid). */
export function regionRect(index) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return {
    x0: col * (REGION_W + REGION_GAP_X),
    y0: row * (REGION_H + REGION_GAP_Y),
    w: REGION_W,
    h: REGION_H,
    cx: col * (REGION_W + REGION_GAP_X) + Math.floor(REGION_W / 2),
    cy: row * (REGION_H + REGION_GAP_Y) + Math.floor(REGION_H / 2),
  };
}

/** Which region holds cell (x, y); -1 for the rock between regions. */
export function regionAt(x, y) {
  for (let i = 0; i < 9; i += 1) {
    const r = regionRect(i);
    if (x >= r.x0 && x < r.x0 + r.w && y >= r.y0 && y < r.y0 + r.h) return i;
  }
  return -1;
}

function blankGrid() {
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill(T.WALL));
  return grid;
}

function carveRoom(grid, r) {
  for (let y = r.y0 + 1; y < r.y0 + r.h - 1; y += 1) {
    for (let x = r.x0 + 1; x < r.x0 + r.w - 1; x += 1) grid[y][x] = T.FLOOR;
  }
}

/** A straight corridor of floor between two points, with a door where it meets a region edge. */
function carveCorridor(grid, x0, y0, x1, y1) {
  let x = x0;
  let y = y0;
  const stepX = x1 > x0 ? 1 : -1;
  while (x !== x1) {
    if (grid[y][x] === T.WALL) grid[y][x] = T.FLOOR;
    x += stepX;
  }
  const stepY = y1 > y0 ? 1 : -1;
  while (y !== y1) {
    if (grid[y][x] === T.WALL) grid[y][x] = T.FLOOR;
    y += stepY;
  }
  if (grid[y1][x1] === T.WALL) grid[y1][x1] = T.FLOOR;
}

function scatter(random, grid, r, glyph, count) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 40) {
    guard += 1;
    const x = r.x0 + 2 + rollInt(random, r.w - 4);
    const y = r.y0 + 2 + rollInt(random, r.h - 4);
    if (grid[y][x] !== T.FLOOR) continue;
    // Keep the region centre clear: the quest target and the doors live there.
    if (Math.abs(x - r.cx) <= 1 && Math.abs(y - r.cy) <= 1) continue;
    grid[y][x] = glyph;
    placed += 1;
  }
}

function freeFloor(random, grid, r) {
  for (let guard = 0; guard < 200; guard += 1) {
    const x = r.x0 + 2 + rollInt(random, r.w - 4);
    const y = r.y0 + 2 + rollInt(random, r.h - 4);
    if (grid[y][x] === T.FLOOR) return { x, y };
  }
  return { x: r.cx, y: r.cy };
}

export function generateMap(seed) {
  const random = (function () {
    // A fresh stream for the map, so later streams stay independent.
    let a = seed | 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  const grid = blankGrid();
  const rects = [];
  for (let i = 0; i < 9; i += 1) {
    const r = regionRect(i);
    rects.push(r);
    carveRoom(grid, r);
  }

  // Corridors: right and down neighbours, through the rock between regions.
  const corridors = [];
  for (let i = 0; i < 9; i += 1) {
    const r = rects[i];
    const col = i % 3;
    const row = Math.floor(i / 3);
    if (col < 2) {
      const n = rects[i + 1];
      carveCorridor(grid, r.x0 + r.w - 1, r.cy, n.x0, n.cy);
      grid[r.cy][r.x0 + r.w - 1] = T.DOOR;
      grid[n.cy][n.x0] = T.DOOR;
      corridors.push({ from: i, to: i + 1, x: r.x0 + r.w, y: r.cy, horizontal: true });
    }
    if (row < 2) {
      const n = rects[i + 3];
      carveCorridor(grid, r.cx, r.y0 + r.h - 1, n.cx, n.y0);
      grid[r.y0 + r.h - 1][r.cx] = T.DOOR;
      grid[n.y0][n.cx] = T.DOOR;
      corridors.push({ from: i, to: i + 3, x: r.cx, y: r.y0 + r.h, horizontal: false });
    }
  }

  // The quest: one kind per seed, one target region in the far half of the pass.
  const quest = QUESTS[seed % QUESTS.length];
  const targetRegion = 5 + (seed % 4);
  const targetRect = rects[targetRegion];

  // The key gear guards every corridor into the target region: without it the
  // region is sealed, so the gear genuinely opens the way.
  const keyGearId = ['rope', 'crampons', 'torch'][(seed >> 2) % 3];
  const keyGear = GEAR[keyGearId.toUpperCase()];
  const gateGlyph = keyGearId === 'rope' ? T.CHASM : keyGearId === 'crampons' ? T.ICE : T.THORN;
  const entries = corridors.filter((c) => c.to === targetRegion || c.from === targetRegion);
  const gateTiles = [];
  const gateCorridors = [];
  for (const entry of entries) {
    const tiles = [];
    if (entry.horizontal) {
      for (let dx = 0; dx < REGION_GAP_X; dx += 1) {
        grid[entry.y][entry.x + dx] = gateGlyph;
        tiles.push({ x: entry.x + dx, y: entry.y });
      }
    } else {
      for (let dy = 0; dy < REGION_GAP_Y; dy += 1) {
        grid[entry.y + dy][entry.x] = gateGlyph;
        tiles.push({ x: entry.x, y: entry.y + dy });
      }
    }
    gateTiles.push(...tiles);
    gateCorridors.push({ from: entry.from, to: entry.to, tiles });
  }

  // Interior character: pines, boulders, scree, a stream, an ice patch, thorns.
  for (let i = 0; i < 9; i += 1) {
    const r = rects[i];
    scatter(random, grid, r, T.PINE, 3 + rollInt(random, 3));
    scatter(random, grid, r, T.BOULDER, 2 + rollInt(random, 3));
    scatter(random, grid, r, T.SCREE, 6 + rollInt(random, 6));
  }
  // A chasm band across region 3, with gaps at both ends so it never seals the room.
  {
    const r = rects[3];
    for (let x = r.x0 + 4; x < r.x0 + r.w - 4; x += 1) {
      if (grid[r.cy][x] === T.FLOOR) grid[r.cy][x] = T.CHASM;
    }
  }
  // A stream winding through region 6.
  {
    const r = rects[6];
    let y = r.y0 + 2;
    for (let x = r.x0 + 3; x < r.x0 + r.w - 3; x += 1) {
      if (grid[y][x] === T.FLOOR) grid[y][x] = T.STREAM;
      if (random() < 0.3) y += random() < 0.5 ? 1 : -1;
      y = Math.max(r.y0 + 2, Math.min(r.y0 + r.h - 3, y));
    }
  }
  // Ice across region 7, thorns in region 2.
  {
    const r = rects[7];
    for (let x = r.x0 + 3; x < r.x0 + r.w - 3; x += 1) {
      if (grid[r.cy + 1][x] === T.FLOOR) grid[r.cy + 1][x] = T.ICE;
    }
  }
  scatter(random, grid, rects[2], T.THORN, 8);

  // Gear: the key gear waits at the trailhead; the rest lie deeper in the pass.
  const gearSpots = [];
  {
    const home = freeFloor(random, grid, rects[0]);
    gearSpots.push({ x: home.x, y: home.y, gear: keyGearId });
    const rest = shuffled(random, ['rope', 'lantern', 'crampons', 'torch'].filter((g) => g !== keyGearId));
    const homes = shuffled(random, [1, 2, 3, 4]);
    rest.forEach((gear, i) => {
      const spot = freeFloor(random, grid, rects[homes[i]]);
      gearSpots.push({ x: spot.x, y: spot.y, gear });
    });
  }

  // The quest target, at the heart of its region.
  const target = { x: targetRect.cx, y: targetRect.cy, kind: quest.kind };
  grid[target.y][target.x] = quest.target;

  // Ordinary inhabitants: wolves on the high ground, goats on the ledges.
  const enemies = [];
  const wolfRegions = shuffled(random, [2, 4, 6, 7, 8]).slice(0, 3 + (seed % 2));
  for (const ri of wolfRegions) {
    const spot = freeFloor(random, grid, rects[ri]);
    enemies.push({ x: spot.x, y: spot.y, kind: 'wolf', hp: 3, stance: pick(random, ['hungry', 'wary', 'cornered']) });
  }
  for (const ri of [1, 6]) {
    const spot = freeFloor(random, grid, rects[ri]);
    enemies.push({ x: spot.x, y: spot.y, kind: 'goat', hp: 2, stance: pick(random, ['territorial', 'skittish']) });
  }

  // The true clue: it names the target region and its landmark, and it is always right.
  const clue = `CLUE: ${QUEST_NOUNS[quest.kind]} waits in REGION ${targetRegion + 1} - ${REGION_NAMES[targetRegion]}, ${LANDMARKS[targetRegion]}.`;

  // Home cairn at the trailhead: finish the run by coming back here.
  const home = { x: rects[0].cx, y: rects[0].cy };
  grid[home.y][home.x] = T.HOME;

  return {
    seed,
    grid,
    quest,
    targetRegion,
    target,
    keyGear: keyGearId,
    keyGearName: keyGear.name,
    gateGlyph,
    gateTiles,
    gateCorridors,
    gearSpots,
    enemies,
    clue,
    home,
    start: { x: home.x, y: home.y - 1 },
    darkRegion: DARK_REGION,
  };
}

/** Can the adventurer step onto `glyph` with this gear? */
export function tilePassable(glyph, gear) {
  if (glyph === T.WALL || glyph === T.PINE || glyph === T.BOULDER || glyph === T.RUBBLE) return false;
  if (glyph === T.CHASM) return gear.has('rope');
  if (glyph === T.THORN) return gear.has('torch');
  if (glyph === T.ICE) return gear.has('crampons');
  return true;
}

/** Why a tile refuses the adventurer, for the message log. */
export function tileRefusal(glyph) {
  if (glyph === T.CHASM) return 'A chasm blocks the way - you need Rope to cross.';
  if (glyph === T.THORN) return 'Thorns choke the way - you need a Torch to burn through.';
  if (glyph === T.ICE) return 'Black ice seals the way - you need Crampons to grip it.';
  return 'Rock blocks the way.';
}
