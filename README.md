# 14 Landmarks · 48 Missions · 8 Vehicles — Sagara Isles Open World

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Kinanty22/sagara-isles-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Kinanty22/sagara-isles-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world courier game on one island, entered in
[make.fun's best open world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).
Built with a hand-written WebGL renderer — no engine, no network requests, runs offline
from static files in a desktop browser.

## The island

- **14 named landmarks** — Cape Lantern Lighthouse, Sagara Sky Wheel, Mount Bara Volcano,
  Temple of the Tide, Pelangi Bridge, Meridian Spire, Garuda Bowl Stadium, Port Sagara
  Cranes, Night Market Arches, Fort Karang Castle, Star Hill Observatory, Tirta Waterfall,
  Palm Coast Windmills, Central Sky Station
- **48 courier missions** in 4 tiers (Local Run → Legendary Delivery), each with cargo,
  pickup and delivery landmarks, a countdown, route beacon and payout
- **8 vehicle types** — scooter, taxi, pickup, bus, sports car, jeep, speedboat, sky glider —
  plus 26 traffic vehicles on the ring boulevards and 90 pedestrians
- **6 districts**, a minimap and a full world map that match the terrain, day–night cycle
  with lit windows and a lighthouse beam, and clear / cloudy / rain weather
- Cross the island **on foot, by wheels, by boat or by glider**; level up as you deliver

## Controls

WASD move/drive · mouse drag camera · scroll zoom · E enter/leave vehicle ·
F pick up / deliver · Shift sprint/boost · Space brake · M world map · T skip time

## Run it

```
node serve.ts        # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in dossier
```

Source layout: `game/src/data.js` (landmarks, missions, vehicles), `world.js` (procedural
island), `render.js` (WebGL), `game.js` (gameplay), `hud.js` (maps + HUD), `main.js` (boot).

Made for [make.fun](https://make.fun) — join with referral `mjp730py`.
