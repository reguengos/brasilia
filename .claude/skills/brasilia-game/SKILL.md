---
name: brasilia-game
description: How to change, test and publish Brasilia, the single-file HTML canvas strategy game in this repository (the Americas from 1200 to 1750, native peoples first, European colonizers from 1492; Portuguese and English text). Use this skill for any work on this game's index.html, even small requests like "add a city", "the AI is too aggressive", "fix this message", "add a people", "new historical event", "change the map or islands", "balance combat", "the Spanish are too strong", "online multiplayer doesn't sync" or "publish the new version". Also use it when the user only names the game (Brasilia, the Americas game, "the Aztec/Inca game", "the civ game") rather than the file.
---

# Brasilia: working on the game

Brasilia is a turn-based strategy game in one file, `index.html`, with no build step and no dependencies. It was made from the engine of the sister game Lusitania (`../lusitania`), so most mechanics are shared; the map, peoples, events and texts are new. In-game text is bilingual: European Portuguese (pt-PT) and English, switched by the player. It has two modes:
- **Solo:** the player against the computer, saved in the browser's localStorage (`SAVEK`, currently `brasilia-save-v1`).
- **Online:** real players take turns through the claude.ai artifact database. Every people nobody picked is played by the computer.

The README describes the game for players. This skill covers how the code is organized and how to change it safely. Edit `index.html` directly: it is the only source.

## Where things are

The script is split by comment headers like `/* ---------- combat ---------- */`. Search for a header rather than trusting line numbers. In file order:

| Section | What it holds |
|---|---|
| geography | Sinusoidal projection centred on 80°W: `MP(lon,lat)` gives map coordinates, `LONC`, `XMIN`, `LAT1`, `S`, `COLS` (119), `ROWS` (205): about 53°N to 76°S and 115°W to 29°W at the equator. Land polygons `AM` (the continent) and `ISL` (islands), `LAKES` (holes), `ISLETS` (single-tile islands), `MTN` (mountain lines; `h:1` = hills). Barriers: `ICEP` (Antarctica, terrain `ICE`) and `OLDP` (Europe and Africa, terrain `OLDW`) are neither land nor sea; `passable`, `enterCost` and `borders` refuse any `ter>=ICE`. Widening the frame eastward brings Iberia and Africa into view: keep it west of about 29°W. Climate: `andes(lat)`, `zone()`, distance to sea `DS`. `d2(t,lon,lat)` is the squared distance to use instead of raw lon/lat arithmetic. |
| rules | `FD` (each people: name, colour, leader, trait text, unique unit `uu`, starting techs; `eu:1` marks Europeans), `PLAY` (12 natives + esp, por, ing, fra), `ALLF` (adds ind, pur, zap, pac, com, hol), `END_Y` (1750), `ARRY`/`EUL` (European arrival year and landing), `RELN` (treasure names), `START` (starting cities as `[name,lon,lat]`), `NAMES`, `UT` (units), `BT` (buildings), `TECH` (a `y` field = earliest year it can be researched: horses 1520, gunpowder and artillery 1540), English getters, `NAME_EN`, `LBL_EN`. |
| state | Globals (`era` = 1200 or 1492), the `G` game state, helpers, and `newGame(pid, humans)`. Picking a European forces 1492; a 1492 start runs `hist1492()`, which replays 1200–1490 (Tenochtitlan, Triple Alliance, Inca expansion, Chimor) before turn 1. |
| territory, yields / treasures / visibility / pathfinding / combat / orders / turn processing | Game mechanics. Yields: `tileY`, `cityY`. Combat: `str` (all faction bonuses), `preview`, `attack`. Internally treasures are still called `relics`. |
| AI | `aiBuild`, `aiTarget`, `aiMil`, `aiSettler`/`findSite`, `aiDiplo`, `excom`/`blessing` (the Oracle of Pachacamac, id `pac`, replaces Lusitania's Pope; `devout(f)` = a native people), `aiTurn`. |
| historical events | `spawnFaction`, `spawnEuro` (European landing with units), `fleets()` (reinforcements every 6 turns), `pox()` (epidemics), `hist1492()`, and `events(prev, year)`. Each event is `if(hit(YEAR)){...}`. |
| end turn | `score`, `checkEnd`, `endTurn(force)`, `showNews`, `endModal`, `continueGame`. |
| save | `ser()` / `deser(d, me)`; `era` is saved. |
| online | `NET`, the lobby (`renderLobby`), turn sync (`netPush`, `netLoad`, `netSub`). |
| rendering / UI | Canvas drawing (native cities are stepped pyramids, European cities have battlements, treasures are gold suns), `LBL` region labels that change by year, side panels, modals, `act(a, v)` (every button is `data-a`/`data-v`), `startScreen`, `hint`, `advice`, `helpModal`/`helpModalEn`. |
| boot | Start-up, plus `window.__bra`, the test hooks the scripts below rely on (`setOpt(endless, reveal, era)`, `START`, `FD`, `ui`…). Keep it working. |

## Rules that are easy to break

- **Human players vs the local viewer.** `G.humans` lists every human people. `isH(f)` is the check for *game rules*: difficulty bonuses, AI behaviour toward humans, events that skip human peoples. `G.player` means only *the person looking at this screen*: fog, panels, toasts, the guide. Using `G.player` in a rule breaks online games.
- **Events must not take control away from a human.** Transfers of cities, renames that change behaviour, and European landings check `!isH(f)` (or skip if the human already holds that people).
- **Turn order.** `endTurn` processes `G.cur`, hands over to the next living human, and only after the last human runs the AI peoples, events and the year change.
- **Changing the map invalidates saves.** Tile indices change whenever the polygons, islets, `COLS`, `ROWS`, `LONC`, `XMIN` or `LAT1` change. Then bump `SAVEK` and the `v` number in `newGame` / `ser` / `deser` / `loadSave`.
- **Escape everything that reaches HTML** with `esc()`: saved state, online data and player names are untrusted.
- **Two languages.** UI text is `L('pt…','en…')`; chronicle entries are `log(()=>L(`pt…`,`en…`),imp)`. Data text (`FD`, `UT`, `BT`, `TECH`, `UDESC`, `TERN`) is Portuguese with English getters after `TBY`. Stored names stay Portuguese: show them through `fname()` / `trN()` / `relTx()` / `LBL_EN`. Never declare a local `L` in a function that calls `L()`.
- **Portuguese text.** People names are plural ("Espanhóis", "Mexicas") but renamed states are singular ("Império Inca"), so a verb after `${fname(f)}` is always wrong for someone. Write noun phrases or passives: "o santuário foi atacado por X", "Guerra de X contra Y".
- **Performance on a 24,395-tile map.** Never loop over all of `T` per unit per turn: walk outward from the unit with a BFS over `NB` (see `findSite`). `hd` uses precomputed `QX`/`QR`. `ring(t,r)` caches by `t*8+r`, so it is only valid for `r` ≤ 7. AI paths have a distance-scaled node budget and a shared per-faction memory of unreachable targets (`failed`, 4 turns); keep both or late-game turns climb past 2 seconds.
- **Online documents are capped at 256 KiB.** `netPush` writes 90,000-character chunks first, then the game document. Keep that order.

## Common changes

- **Add a city:** add `[name, lon, lat]` to a people's list in `START`. Independent towns go in `START.ind`; they need 3 hexes of space near the point, falling back to 2 hexes within a wider radius, otherwise they are skipped. `map.js` lists any skipped city.
- **Add a people:** an `FD` entry with a colour distinct from its neighbours, then `PLAY` (playable) or `ALLF` only (computer-only), `START` cities, `NAMES`, `NAME_EN`, and any trait in `str()`, `cityY()` or `tileY()` with matching trait text in both languages. Late peoples are created in an event with `spawnFaction` (natives) or `spawnEuro` (Europeans; also add to `ARRY`/`EUL` if playable).
- **Add a historical event:** `if(hit(YEAR)){...}` in `events`, logged with `log(..., true)`. Years advance by 5, so an event fires on the first turn on or after its year. If the event shapes the 1492 starting position, make sure `hist1492` covers it too.
- **Change the geography:** edit polygons (lon,lat pairs), `ISLETS` or `MTN`, check with `map.js`, bump the save version.
- **Balance:** combat in `str` and `dmgE`; European war aggression against natives in `aiDiplo` (×3); reinforcements in `fleets`; epidemics in `pox`.

To make many edits at once, put them in a patch file and run `scripts/apply-patch.js` (all or nothing; reports any edit not found exactly once).

## Testing

There's no test suite; these scripts are the checks. Run them from the repository root after every change. An exception means a bug.

```bash
S=.claude/skills/brasilia-game/scripts
node $S/sim.js index.html mex 110                         # full game from 1200; progress, ms per turn, save round trip
ERA=1492 node $S/sim.js index.html inc 52 fim "Pizarro"   # 1492 start; prints chronicle lines matching the pattern
ERA=1492 node $S/sim.js index.html esp 52                 # a European people
node $S/sim.js index.html tup 150 endless                 # endless El Dorado mode, with treasures
node $S/map.js index.html mex 1200 [lat1 lat2]            # ASCII map with a legend, optional latitude crop; lists skipped START cities
node $S/net-test.js index.html                            # two simulated online players through a mock artifact db
```

- `sim.js` lets the computer play the human people too, so it covers the whole engine. The full 1200 game should average under about 0.5 s per turn.
- `net-test.js` should print "all checks passed".
- For interface code, load the game with `scripts/headless.js` and call the hooks in `window.__bra.ui` (`act`, `clickTile`, `hint`, `advice`, `draw`). The DOM is stubbed, so this checks logic, not layout. Say so when reporting: layout and canvas changes still need a look in a real browser.

## Publishing

- **claude.ai artifact:** published as the artifact titled "Brasilia" (find it with `list_artifacts`; its slug starts with `21db6c86`). Online mode needs the `db` and `user` capabilities; keep them declared when republishing. If `publish_files` refuses `index.html` with a "more than one hard link" error, copy it to `dist/index.html`, publish that copy, then delete `dist/`.
- **GitHub:** the remote is `https://github.com/reguengos/brasilia`, branch `main`, served by GitHub Pages from the branch root at `https://reguengos.github.io/brasilia/` (solo mode only). Commit and push only when the user asks.
- **Static hosting:** serve `index.html` as it is. Solo mode works anywhere; online mode only on claude.ai.
