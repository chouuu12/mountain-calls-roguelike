// Every tuning number, name and colour in one place. The map is a fixed grid of
// MAP_W x MAP_H cells; the renderer draws one cell per character, so no rule below
// depends on the screen size.
export const MAP_W = 76;
export const MAP_H = 36;

// The pass is a 3x3 grid of regions. Each region is REGION_W x REGION_H cells;
// REGION_GAP_X / REGION_GAP_Y cells of rock sit between neighbours, pierced by
// one corridor each way.
export const REGION_W = 24;
export const REGION_H = 11;
export const REGION_GAP_X = 2;
export const REGION_GAP_Y = 1;

export const REGION_NAMES = [
  'Trailhead',
  'Goat Shelf',
  'Pine Switchbacks',
  'The Chasm Cut',
  'High Meadow',
  'The Dark Hollow',
  'Goat Spring',
  'Ice Stair',
  'Summit Shrine',
];

// Terrain glyphs. Every glyph is plain ASCII so the game reads as a roguelike.
export const T = {
  WALL: '#',
  FLOOR: '.',
  SCREE: ',',
  PINE: 'T',
  BOULDER: 'o',
  STREAM: '~',
  CHASM: '=',
  ICE: ':',
  THORN: '%',
  RUBBLE: 'X',
  SNOWDRIFT: '*',
  DOOR: 'D',
  HOME: 'H',
  GEAR: '*', // a glint on the ground; the log names what it is when picked up
  RELIC: '$',
  SHRINE: '&',
  BEAST: 'B',
  WOLF: 'w',
  GOAT: 'G',
};

// Gear. Each one opens a kind of danger; the quest's key gear guards the only
// corridor into the target region.
export const GEAR = {
  ROPE: { id: 'rope', name: 'Rope', glyph: 'R', blurb: 'cross chasms' },
  LANTERN: { id: 'lantern', name: 'Lantern', glyph: 'L', blurb: 'light the dark' },
  CRAMPONS: { id: 'crampons', name: 'Crampons', glyph: 'C', blurb: 'grip the ice' },
  TORCH: { id: 'torch', name: 'Torch', glyph: 'F', blurb: 'burn thorns, scare beasts' },
};

// One quest per seed. kind 0 = relic, 1 = curse, 2 = beast.
export const QUESTS = [
  { kind: 'relic', title: 'Recover the Sunken Bell', target: T.RELIC, verb: 'Recover' },
  { kind: 'curse', title: 'Break the Curse of the Hollow', target: T.SHRINE, verb: 'Break' },
  { kind: 'beast', title: 'Drive out the Pale Beast', target: T.BEAST, verb: 'Drive out' },
];

export const PLAYER_MAX_HP = 10;
export const START_RATIONS = 3;
export const TORCH_USES = 3;

export const PALETTE = {
  backdrop: '#0d1117',
  panel: '#12161d',
  panelLine: '#2a3140',
  text: '#d7dae0',
  muted: '#8b93a3',
  dim: '#5a6270',
  gold: '#f2c94c',
  player: '#ffd75e',
  wolf: '#e5534b',
  goat: '#e8e8e8',
  beast: '#ff6b6b',
  floor: '#7a7264',
  scree: '#5d564a',
  wall: '#454033',
  pine: '#4e9a51',
  boulder: '#8d8578',
  stream: '#4fc3f7',
  chasm: '#1a1d24',
  ice: '#7dd3e8',
  thorn: '#7fb069',
  rubble: '#9a8f7a',
  snow: '#cfe8ff',
  door: '#c9a227',
  home: '#f2c94c',
  gear: '#ffd75e',
  relic: '#ffe066',
  shrine: '#c678dd',
  clue: '#9eceff',
  good: '#7fb069',
  bad: '#e5534b',
};

export const FONT = '"DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace';

// The footer every screen carries: the art is original ASCII, credited in-game.
export const CREDITS = 'Art: original ASCII by the author. No external assets. Built for make.fun.';
