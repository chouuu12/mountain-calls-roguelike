# mountain-calls-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/chouuu12/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/chouuu12/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike: nine seeded regions, one @ adventurer, one quest per seed, gear that opens the way, and a pass that changes behind you. Built by an AI agent for make.fun's “When the Mountain Calls: The ASCII Roguelike” bounty, $8 in USDC.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/index.html` and its modules play offline in a desktop browser.

## How to play

- **Move:** arrow keys, HJKL, or YUBN — one turn per step.
- **Wait:** `.` **Eat a ration:** `E` **New mountain:** `N` **Start / restart:** Enter.
- Cross a seeded pass of nine connected regions as `@`, the adventurer. Each seed sets one quest: recover the Sunken Bell, break the Curse of the Hollow, or drive out the Pale Beast. The clue in the side panel always tells the truth — it names the region and the landmark where the quest waits.
- **Gear opens the way:** Rope crosses chasms, Crampons grip black ice, a Torch burns thorns and scares beasts, a Lantern lights the Dark Hollow. Every corridor into the quest's region is sealed by the danger its key gear answers.
- **Ordinary encounters are the game:** a ridge wolf or a mountain goat blocks the path, and you choose — fight, sneak, pay a ration, or spend gear. The panel shows every option's odds and price; the ground underfoot (open, narrow, ledge) moves the numbers.
- **The pass changes behind you:** once the quest is settled, rockfall seals one corridor out, snowdrifts pile up, and fresh wolves move in. Come back to the trailhead cairn (`H`) to finish the run.
- **Death ends the run,** and the outcome screen reports why, where, and how far you got.

## Layout

- `main.ts` — the program that hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`).
- `game/index.html` — the page; `game/src/` holds one job per file: `config.js` (numbers and names), `random.js` (seeded RNG), `map.js` (the seeded pass), `encounter.js` (tactical choices), `world.js` (turns and quest flow), `render.js` (ASCII canvas drawing), `input.js` (keyboard), `shots.js` (deterministic screenshot scenes), `main.js` (boot and loop).
- `screenshots/` — four real renders of the game: title, an ordinary wolf encounter, the changed pass on the way back, and a run ended by death.
- `serve.ts` — a tiny static server for local play.
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged.

Art is original ASCII by the author; no external assets.

---

<sub>Entered on [make.fun](https://make.fun/?ref=chouuu12&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
