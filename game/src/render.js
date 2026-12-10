// Drawing only: the game's state in, pixels out. The playfield is a fixed
// 1280x720 logical area; the map is one ASCII cell per grid tile and the right
// panel carries everything the judge must read at a glance: seed, region,
// quest, clue, gear and the message log.
import { MAP_W, MAP_H, T, PALETTE, FONT, CREDITS, REGION_NAMES } from './config.js';
import { regionAt } from './map.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const CELL_W = 12;
const CELL_H = 19;
const MAP_X = 8;
const MAP_Y = 8;
const PANEL_X = 928;
const PANEL_W = 344;

const GLYPH_COLOR = {
  [T.WALL]: PALETTE.wall,
  [T.FLOOR]: PALETTE.floor,
  [T.SCREE]: PALETTE.scree,
  [T.PINE]: PALETTE.pine,
  [T.BOULDER]: PALETTE.boulder,
  [T.STREAM]: PALETTE.stream,
  [T.CHASM]: PALETTE.chasm,
  [T.ICE]: PALETTE.ice,
  [T.THORN]: PALETTE.thorn,
  [T.RUBBLE]: PALETTE.rubble,
  [T.SNOWDRIFT]: PALETTE.snow,
  [T.DOOR]: PALETTE.door,
  [T.HOME]: PALETTE.home,
  [T.RELIC]: PALETTE.relic,
  [T.SHRINE]: PALETTE.shrine,
  [T.BEAST]: PALETTE.beast,
  [T.WOLF]: PALETTE.wolf,
  [T.GOAT]: PALETTE.goat,
};

function glyphColor(glyph) {
  return GLYPH_COLOR[glyph] ?? PALETTE.text;
}

/** Wrap `text` to `width` characters, word by word. */
function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function cell(x, y, ch, color, bold) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 'bold ' : ''}16px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, MAP_X + x * CELL_W + CELL_W / 2 - 4.5, MAP_Y + y * CELL_H + CELL_H / 2 + 1);
  }

  function text(x, y, str, color, font, align) {
    ctx.fillStyle = color;
    ctx.font = font ?? `15px ${FONT}`;
    ctx.textAlign = align ?? 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
    ctx.textAlign = 'left';
  }

  function panel(width, x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function drawMap(game) {
    const { map, player, enemies, gear } = game;
    const dark = regionAt(player.x, player.y) === map.darkRegion && !gear.has('lantern');
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        let glyph = map.grid[y][x];
        let color = glyphColor(glyph);
        if (glyph === T.CHASM) {
          // A chasm reads as a black cut with a faint edge.
          ctx.fillStyle = '#05070a';
          ctx.fillRect(MAP_X + x * CELL_W, MAP_Y + y * CELL_H, CELL_W, CELL_H);
          color = '#2c3442';
        }
        if (dark && Math.max(Math.abs(x - player.x), Math.abs(y - player.y)) > 2) {
          continue; // unseen in the dark hollow
        }
        cell(x, y, glyph, color, glyph === T.RELIC || glyph === T.SHRINE || glyph === T.BEAST);
      }
    }
    // Gear glints.
    for (const spot of map.gearSpots) {
      if (dark && Math.max(Math.abs(spot.x - player.x), Math.abs(spot.y - player.y)) > 2) continue;
      cell(spot.x, spot.y, T.GEAR, PALETTE.gear, true);
    }
    // The quest beast, when it is the quest.
    if (game.beast) {
      cell(game.beast.x, game.beast.y, T.BEAST, PALETTE.beast, true);
    }
    for (const e of enemies) {
      if (dark && Math.max(Math.abs(e.x - player.x), Math.abs(e.y - player.y)) > 2) continue;
      cell(e.x, e.y, e.kind === 'wolf' ? T.WOLF : T.GOAT, e.kind === 'wolf' ? PALETTE.wolf : PALETTE.goat, true);
    }
    cell(player.x, player.y, '@', PALETTE.player, true);
  }

  function drawPanel(game) {
    const { map, player, gear } = game;
    const region = regionAt(player.x, player.y);
    const regionName = region >= 0 ? REGION_NAMES[region] : 'The rock between';
    let y = 30;
    text(PANEL_X, y, 'WHEN THE MOUNTAIN CALLS', PALETTE.gold, `bold 15px ${FONT}`);
    y += 26;
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.beginPath();
    ctx.moveTo(PANEL_X, y);
    ctx.lineTo(PANEL_X + PANEL_W, y);
    ctx.stroke();
    y += 24;
    text(PANEL_X, y, `SEED ${map.seed}`, PALETTE.text, `bold 15px ${FONT}`);
    y += 22;
    text(PANEL_X, y, `REGION ${region >= 0 ? region + 1 : '?'} / 9 - ${regionName}`, PALETTE.text, `15px ${FONT}`);
    if (region === map.darkRegion && !gear.has('lantern')) {
      y += 20;
      text(PANEL_X, y, 'DARK - you need a Lantern', PALETTE.bad, `bold 14px ${FONT}`);
    }
    y += 28;
    text(PANEL_X, y, 'QUEST', PALETTE.muted, `bold 13px ${FONT}`);
    y += 20;
    for (const line of wrap(map.quest.title, 34)) {
      text(PANEL_X, y, line, game.questDone ? PALETTE.good : PALETTE.text, `15px ${FONT}`);
      y += 19;
    }
    y += 6;
    text(PANEL_X, y, game.questDone ? 'DONE - head back to the cairn (H)' : 'NOT DONE', game.questDone ? PALETTE.good : PALETTE.clue, `bold 13px ${FONT}`);
    y += 28;
    text(PANEL_X, y, 'CLUE (always true)', PALETTE.muted, `bold 13px ${FONT}`);
    y += 20;
    for (const line of wrap(map.clue, 34)) {
      text(PANEL_X, y, line, PALETTE.clue, `14px ${FONT}`);
      y += 18;
    }
    y += 14;
    text(PANEL_X, y, 'GEAR', PALETTE.muted, `bold 13px ${FONT}`);
    y += 20;
    const gearNames = [...gear].map((g) => g[0].toUpperCase() + g.slice(1));
    text(PANEL_X, y, gearNames.length > 0 ? gearNames.join(' | ') : 'nothing yet - search the pass', gearNames.length > 0 ? PALETTE.gold : PALETTE.dim, `14px ${FONT}`);
    y += 20;
    if (gear.has('torch')) text(PANEL_X, y, `Torch uses left: ${player.torchUses}`, PALETTE.dim, `13px ${FONT}`);
    y += 28;
    const hpBar = '#'.repeat(Math.max(0, player.hp)) + '-'.repeat(Math.max(0, 10 - player.hp));
    text(PANEL_X, y, `HP ${hpBar} ${player.hp}/10`, PALETTE.text, `15px ${FONT}`);
    y += 22;
    text(PANEL_X, y, `Rations ${player.rations}    Turns ${game.turns}`, PALETTE.text, `15px ${FONT}`);
    y += 28;
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.beginPath();
    ctx.moveTo(PANEL_X, y);
    ctx.lineTo(PANEL_X + PANEL_W, y);
    ctx.stroke();
    y += 22;
    text(PANEL_X, y, 'LOG', PALETTE.muted, `bold 13px ${FONT}`);
    y += 20;
    for (const line of game.messages.slice(-5)) {
      for (const wrapped of wrap(line, 34)) {
        text(PANEL_X, y, wrapped, PALETTE.text, `13px ${FONT}`);
        y += 17;
      }
    }
  }

  function drawEncounter(game) {
    const enc = game.encounter;
    const boxX = 150;
    const boxY = 120;
    const boxW = 640;
    const boxH = 400;
    panel(0, boxX, boxY, boxW, boxH);
    ctx.fillStyle = 'rgba(13,17,23,0.92)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = PALETTE.gold;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    let y = boxY + 36;
    text(boxX + 24, y, 'ENCOUNTER - CHOOSE', PALETTE.gold, `bold 17px ${FONT}`);
    y += 34;
    text(boxX + 24, y, enc.title, PALETTE.text, `16px ${FONT}`);
    y += 26;
    const terrainNote = enc.terrain === 'ledge'
      ? 'Ground: LEDGE - fighting here is 15% harder.'
      : enc.terrain === 'narrow'
        ? 'Ground: NARROW PASS - no room to step around.'
        : 'Ground: OPEN - fighting here is 10% easier.';
    text(boxX + 24, y, terrainNote, PALETTE.muted, `14px ${FONT}`);
    y += 40;
    for (const option of enc.options) {
      const disabled = option.disabled;
      const color = disabled ? PALETTE.dim : PALETTE.text;
      text(boxX + 24, y, `[${option.key}] ${option.label}`, disabled ? PALETTE.dim : PALETTE.gold, `bold 16px ${FONT}`);
      y += 22;
      text(boxX + 52, y, disabled ? `${option.detail} (${option.disabledReason})` : option.detail, color, `14px ${FONT}`);
      y += 32;
    }
    text(boxX + 24, boxY + boxH - 20, 'Press 1-4. The choice changes how this ends.', PALETTE.muted, `13px ${FONT}`);
  }

  function drawTitle(game) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, 1280, 720);
    const mountain = [
      '               /\\',
      '              /  \\      /\\',
      '             / /\\ \\    /  \\',
      '            / /  \\ \\  / /\\ \\',
      '           /_/    \\_\\/ /  \\_\\',
      '          ~~~~~~~~~~~~~~~~~~~~~',
    ];
    let y = 120;
    ctx.font = `16px ${FONT}`;
    for (const line of mountain) {
      text(640, y, line, PALETTE.dim, `16px ${FONT}`, 'center');
      y += 20;
    }
    y += 30;
    text(640, y, 'WHEN THE MOUNTAIN CALLS', PALETTE.gold, `bold 44px ${FONT}`, 'center');
    y += 56;
    text(640, y, 'An ASCII roguelike - nine regions, one adventurer, one quest.', PALETTE.text, `18px ${FONT}`, 'center');
    y += 44;
    text(640, y, `SEED ${game.map.seed}`, PALETTE.muted, `bold 16px ${FONT}`, 'center');
    y += 30;
    text(640, y, `QUEST: ${game.map.quest.title}`, PALETTE.text, `18px ${FONT}`, 'center');
    y += 30;
    for (const line of wrap(game.map.clue, 62)) {
      text(640, y, line, PALETTE.clue, `16px ${FONT}`, 'center');
      y += 24;
    }
    y += 30;
    text(640, y, 'Move: arrows / HJKL / YUBN | Wait: . | Eat ration: E | New mountain: N', PALETTE.muted, `15px ${FONT}`, 'center');
    y += 26;
    text(640, y, 'Gear opens the way: Rope crosses chasms, Crampons grip ice, Torch burns thorns, Lantern lights the dark.', PALETTE.muted, `15px ${FONT}`, 'center');
    y += 44;
    text(640, y, 'Press ENTER to begin', PALETTE.gold, `bold 20px ${FONT}`, 'center');
    y += 60;
    text(640, y, CREDITS, PALETTE.dim, `13px ${FONT}`, 'center');
  }

  function drawOver(game) {
    const won = game.phase === 'won';
    const boxX = 240;
    const boxY = 130;
    const boxW = 800;
    const boxH = 420;
    ctx.fillStyle = 'rgba(13,17,23,0.88)';
    ctx.fillRect(0, 0, 1280, 720);
    panel(0, boxX, boxY, boxW, boxH);
    ctx.strokeStyle = won ? PALETTE.good : PALETTE.bad;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    let y = boxY + 64;
    text(640, y, won ? 'YOU CAME BACK DOWN' : 'THE MOUNTAIN KEEPS YOU', won ? PALETTE.good : PALETTE.bad, `bold 34px ${FONT}`, 'center');
    y += 52;
    const region = regionAt(game.player.x, game.player.y);
    const regionName = region >= 0 ? `${REGION_NAMES[region]} (region ${region + 1}/9)` : 'between regions';
    for (const line of wrap(won ? game.outcome : `You died - ${game.outcome}.`, 62)) {
      text(640, y, line, PALETTE.text, `17px ${FONT}`, 'center');
      y += 26;
    }
    y += 20;
    text(640, y, `Turns: ${game.turns}    Regions visited: ${game.visited.size}/9    Gear found: ${game.gear.size}`, PALETTE.text, `16px ${FONT}`, 'center');
    y += 28;
    text(640, y, `Last ground: ${regionName}`, PALETTE.muted, `15px ${FONT}`, 'center');
    y += 28;
    text(640, y, game.questDone ? 'Quest: DONE' : `Quest: ${game.map.quest.title} - unfinished`, game.questDone ? PALETTE.good : PALETTE.bad, `15px ${FONT}`, 'center');
    y += 56;
    text(640, y, 'Press ENTER for a new mountain', PALETTE.gold, `bold 18px ${FONT}`, 'center');
    y += 48;
    text(640, y, CREDITS, PALETTE.dim, `13px ${FONT}`, 'center');
  }

  function drawFooter() {
    text(MAP_X, 712, 'Arrows/HJKL move | . wait | E eat | 1-4 in encounters | N new mountain', PALETTE.dim, `13px ${FONT}`);
    text(1272, 712, CREDITS, PALETTE.dim, `12px ${FONT}`, 'right');
  }

  function draw(game, screen) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, 1280, 720);
    if (screen === SCREEN_TITLE) {
      drawTitle(game);
      return;
    }
    // The map panel backing.
    ctx.fillStyle = '#0a0d12';
    ctx.fillRect(0, 0, 920, 700);
    drawMap(game);
    drawPanel(game);
    drawFooter();
    if (game.encounter) drawEncounter(game);
    if (screen === SCREEN_OVER) drawOver(game);
  }

  return { draw };
}
