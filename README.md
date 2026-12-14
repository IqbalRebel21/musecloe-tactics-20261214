# Rootward — Moonlit Mangrove Tactics

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/IqbalRebel21/musecloe-tactics-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/IqbalRebel21/musecloe-tactics-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game in the browser: five wardens hold a
moonlit mangrove boardwalk against the Brine Husks across **3 campaign maps**
ending in a boss, the Drowned Warden.

## How it plays

- **Initiative turn order** — every unit acts in speed order on the rail at the
  top; fastest first, ties to the wardens.
- **Move + strike** — blue tiles are the move range (mud costs 2, deep water is
  blocked); red corners mark attack range without hiding the board.
- **Damage forecast** — hover any foe to see exact damage, hit chance, and why:
  roots cover −25% hit, high stump +1 range/+2 damage, flanking +2 damage,
  Rootwall −20% hit. Misses are explained in the log with the roll.
- **Five classes, five abilities** — Rootguard (Rootwall), Heron Archer
  (Piercing Reed), Firefly Alchemist (Glowburst cross AoE), Spearfisher
  (Hook & Drag), Mudmender (Mend), each on a 3-round cooldown.
- **Enemy AI** — husks pick their best reachable strike (kills first), prefer
  cover, and advance on the weakest warden they can reach.
- **Win / lose / restart** — clear each map to advance; lose all wardens and
  retry; beat the Warden to finish the campaign.

Controls: mouse click to move/strike · arrows + Enter · `1` ability ·
`Space` wait · `U` undo move · `R` restart · `M` sound.

## Run it

Static files, no build step, no network: open `game/index.html` in desktop
Chrome (or serve `game/` with any static server).

Hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

## Layout

- `game/index.html` + `game/styles.css` — page and HUD
- `game/src/data.js` — classes, foes, terrain, the 3 maps
- `game/src/engine.js` — battle state, movement, forecasts, combat, abilities, AI
- `game/src/render.js` — canvas board art and HUD panels
- `game/src/main.js` — input, turn flow, enemy sequencing
- `game/src/audio.js` — WebAudio synth SFX (no audio files)
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game

## License

MIT — see `LICENSE`.
