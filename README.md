# Pepperwind Grand Prix 🏎️

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/skhalimon/makefun-pepperwind-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/skhalimon/makefun-pepperwind-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original top-down kart racer for the browser. Eight karts, three laps of
the Cloverleaf Coast Circuit, and a finish line you can cross first — if the
pack, the hairpins and a well-timed soap slick let you.

**Race craft, not just speed:**

- **Drift with intent** — hold Shift through a corner and release for a
  mini-boost; grass punishes, the dirt clover cut forgives a clean line.
- **Ride the slipstream** — tuck in close behind a rival on the tarmac and
  the wake charges up (watch the wind lines); hold it just over a second
  and it slingshots you past. AI drivers draft you right back.
- **Items that swing races** — glowing crates hand out pepper boosts, soap
  slicks that spin rivals exactly once, and bubble shields that pop to save
  you. Leaders draw defence, trailers draw speed, so comebacks are real.
- **A living pack** — seven named AI drivers with their own pace, lanes and
  item timing, gentle rubber-banding, kart-to-kart bumps and boost pads on
  corner exits.
- **Read the race at a glance** — lap counter, position, live standings,
  item slot, speedometer and a minimap with every kart on it.
- **Chase your best lap** — every crossing times the lap you just ran,
  the HUD keeps your quickest beside the race clock, and a new best
  gets called out as you cross the line.
- **Synthesized sound** — engine hum, countdown, pickup chimes, boost
  whoosh and spin slides, all WebAudio, no audio files.
- **Offline by design** — the whole game ships as static files with no
  network calls, so a downloaded copy races exactly like the hosted one.

## Controls

`W A S D` / arrow keys drive · `Shift` drift · `Space` (or click) use item ·
`P` pause · `R` restart · `M` mute

## Play

Static files, no build step, no network, no libraries. Serve `game/` with
any static server, or:

```sh
node serve.ts          # then open http://localhost:8080/
```

## Layout

- `game/index.html`, `game/style.css` — page, HUD, title and finish screens
- `game/src/track.js` — the circuit centreline, crates, pads, scenery
- `game/src/render.js` — all canvas drawing: road, karts, minimap
- `game/src/audio.js` — synthesized engine and effects
- `game/src/main.js` — physics, AI drivers, items, laps, positions
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json`
- `screenshots/` — the grid, the pack, a drift, the win

Screenshot poses are built in: `?shot=grid|race|drift|finish` stages each
scene deterministically.
