// Ordinary encounters: the tactical heart of the game. Every option names its
// odds and its price up front, and every option can change how the encounter
// ends - position, gear and the enemy's stance all move the numbers.
import { GEAR } from './config.js';

/**
 * The four choices for an encounter. `ctx` carries the gear the adventurer
 * holds, the rations and torch uses left, the terrain underfoot and the
 * enemy's stance. Each option states its chance and its cost, so the choice
 * is a decision, not a guess.
 */
export function encounterOptions(kind, ctx) {
  const { gear, rations, torchUses } = ctx;
  const ledge = ctx.terrain === 'ledge' ? -15 : 0;
  const open = ctx.terrain === 'open' ? 10 : 0;

  if (kind === 'wolf') {
    const fight = 65 + open + ledge + (ctx.stance === 'wary' ? 5 : 0) + (ctx.stance === 'cornered' ? -10 : 0);
    const sneak = 55 + (ctx.stance === 'hungry' ? -10 : 0) + (ctx.stance === 'wary' ? 10 : 0);
    return [
      { key: '1', label: 'Fight with your knife', detail: `${fight}% to kill it - lose and it bites for 2 HP`, chance: fight },
      { key: '2', label: 'Sneak past it', detail: `${sneak}% to slip by unseen - fail and it bites for 1 HP`, chance: sneak },
      { key: '3', label: 'Offer a ration', detail: 'It takes the food and leaves. Costs 1 ration.', chance: 100, disabled: rations <= 0, disabledReason: 'no rations left' },
      { key: '4', label: 'Brandish your torch', detail: 'Fire sends it fleeing. Costs 1 torch use.', chance: 100, disabled: !gear.has('torch') || torchUses <= 0, disabledReason: gear.has('torch') ? 'torch spent' : 'you carry no torch' },
    ];
  }

  if (kind === 'goat') {
    const shove = 70 + open + ledge;
    return [
      { key: '1', label: 'Shove past it', detail: `${shove}% to push through - fail and it butts you for 1 HP`, chance: shove },
      { key: '2', label: 'Wait it out', detail: 'It wanders off after 3 turns. Always works, costs time.', chance: 100 },
      { key: '3', label: 'Feed it a ration', detail: 'It eats happily and steps aside. Costs 1 ration.', chance: 100, disabled: rations <= 0, disabledReason: 'no rations left' },
      { key: '4', label: 'Tether it with rope', detail: 'Tie it to a pine and walk by. Needs Rope.', chance: 100, disabled: !gear.has('rope'), disabledReason: 'you carry no rope' },
    ];
  }

  // The Pale Beast: the quest itself. Driving it out ends the quest.
  const fight = 50 + (gear.has('torch') ? 15 : 0) + open + ledge;
  return [
    { key: '1', label: 'Fight the Pale Beast', detail: `${fight}% to drive it out - lose and it mauls you for 3 HP`, chance: fight },
    { key: '2', label: 'Drive it out with torchlight', detail: '90% - the light burns it. Costs 1 torch use.', chance: 90, disabled: !gear.has('torch') || torchUses <= 0, disabledReason: gear.has('torch') ? 'torch spent' : 'you carry no torch' },
    { key: '3', label: 'Sneak around it', detail: '40% to slip past - the beast stays, the quest waits.', chance: 40 },
    { key: '4', label: 'Lure it away with rations', detail: 'It follows the food out of the pass. Costs 1 ration.', chance: 100, disabled: rations <= 0, disabledReason: 'no rations left' },
  ];
}

/** A one-line read of the enemy for the panel header. */
export function encounterTitle(kind, stance) {
  if (kind === 'wolf') return `A ridge wolf - ${stance}. It blocks the path.`;
  if (kind === 'goat') return `A mountain goat - ${stance}. It will not move.`;
  return 'The Pale Beast - it guards the shrine stones. Drive it out.';
}

/**
 * Resolve one chosen option. `random` is the run's seeded stream, so the same
 * choices on the same seed always end the same way. Returns what happened:
 * damage taken, whether the enemy died, fled or stepped aside, what was
 * spent, and the lines for the message log.
 */
export function resolveEncounter(random, kind, key, ctx) {
  const out = { damage: 0, enemyDead: false, enemyFled: false, steppedAside: false, rationsUsed: 0, torchUsed: 0, turnsCost: 1, lines: [] };
  const roll = () => Math.floor(random() * 100) + 1;
  const options = encounterOptions(kind, ctx);
  const option = options.find((o) => o.key === key);
  if (!option || option.disabled) {
    out.lines.push('You hesitate - no such move.');
    return out;
  }
  const hit = roll() <= option.chance;
  const name = kind === 'wolf' ? 'The wolf' : kind === 'goat' ? 'The goat' : 'The Pale Beast';

  if (kind === 'wolf') {
    if (key === '1') {
      if (hit) { out.enemyDead = true; out.lines.push('Your knife finds its throat. The wolf falls.'); }
      else { out.damage = 2; out.lines.push('It twists aside and bites deep. -2 HP.'); }
    } else if (key === '2') {
      if (hit) { out.steppedAside = true; out.lines.push('You slip past while it sniffs the wind.'); }
      else { out.damage = 1; out.lines.push('It hears you - a snarl, a bite. -1 HP. It still blocks the way.'); }
    } else if (key === '3') {
      out.rationsUsed = 1; out.enemyFled = true;
      out.lines.push('It wolfs the ration down and trots off, tail low.');
    } else {
      out.torchUsed = 1; out.enemyFled = true;
      out.lines.push('The torch flares - the wolf yelps and flees into the dark.');
    }
  } else if (kind === 'goat') {
    if (key === '1') {
      if (hit) { out.steppedAside = true; out.lines.push('You shoulder past; it skitters aside, indignant.'); }
      else { out.damage = 1; out.lines.push('It plants its feet and butts you. -1 HP. It still blocks the way.'); }
    } else if (key === '2') {
      out.turnsCost = 3; out.steppedAside = true;
      out.lines.push('You wait. Three turns later it wanders off to graze.');
    } else if (key === '3') {
      out.rationsUsed = 1; out.steppedAside = true;
      out.lines.push('It eats from your hand, then steps aside with a snort.');
    } else {
      out.steppedAside = true;
      out.lines.push('You tether it to a pine with your rope. The way is open.');
    }
  } else {
    if (key === '1') {
      if (hit) { out.enemyDead = true; out.lines.push('Your knife finds pale flesh - the Beast shrieks and flees the pass!'); }
      else { out.damage = 3; out.lines.push('It mauls you and holds its ground. -3 HP.'); }
    } else if (key === '2') {
      if (hit) { out.torchUsed = 1; out.enemyDead = true; out.lines.push('Torchlight sears it - the Beast howls and melts into the mist.'); }
      else { out.torchUsed = 1; out.damage = 2; out.lines.push('It lunges through the flame, singed and furious. -2 HP.'); }
    } else if (key === '3') {
      if (hit) { out.steppedAside = true; out.lines.push('You ghost around it, unseen. The Beast still guards the stones.'); }
      else { out.damage = 2; out.lines.push('It smells you - a swipe of cold claws. -2 HP.'); }
    } else {
      out.rationsUsed = 1; out.enemyDead = true;
      out.lines.push('It follows the ration trail out of the pass, lured away for good.');
    }
  }
  return out;
}

export { GEAR };
