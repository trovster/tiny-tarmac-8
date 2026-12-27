![Tiny Tarmac: On the Farm, a red truck on a farm lane with a sheep riding on its hay bales, and the rest of the flock in the way](public/assets/img/og-image.jpg)

# Tiny Tarmac: On the Farm

> **Herd mentality.**

[![Play Tiny Tarmac: On the Farm](play-the-game.svg)](https://tiny-tarmac-farm.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac-farm/)

The truck from [Tiny Tarmac](https://github.com/trovster/tiny-tarmac) has moved to the country. The hay is still in the fields, the hens have got out and the tractors have broken down. Between you and them are tractors, a milk tanker, a combine harvester, a lot of mud and a great many sheep.

Follow the arrow: white means something to pick up, yellow means somewhere to take it. Stop in the yellow ring. There are three kinds of job.

- **Hay.** Five bales are out in the fields. Fetch them one at a time and take all five to the barn, where they fly up into the hayloft.
- **Hens.** Five have escaped. Come up fast and they flap and run, so creep up on them. They hop aboard, and you take them back to the henhouse.
- **Tractors.** Stop in front of a broken one, with your back to it, to hitch it up. Then tow it to the workshop. It cuts the corners behind you, so take them wide.

**Honk if you've lost a sheep.** Flocks wander on to the lanes and stand there. They won't move for a nudge, but hold the horn and they run for the nearest field. You can't hurt them.

**Mind the mud.** Crops slow you a bit. Wet mud, in gateways and in the lanes that never dry out, slows you a lot.

A hard knock throws off your top bale, lets a hen go, or breaks the tractor loose, and you have to go back for it. Whatever you flatten goes on the bill: a milk churn is £5, a sign £40, a gate £75, a scarecrow £100, a lamppost £250 and a dented tractor £500.

There are three stars a shift: finish it, beat the bot's time, and lose nothing. There are five shifts, and finishing one opens the next.

| Shift | Jobs |
| --- | --- |
| Morning Chores | Hay, first thing in the morning |
| Hen Party | Hens, then hay |
| Plough On | A tractor, hay and another tractor, at sunset |
| Owl Shift | Hens, a tractor and hay, at night |
| Christmas | Hay, a tractor, hens and another tractor, in the snow |

## Controls

| | Keyboard | Touch |
| --- | --- | --- |
| Steer | ← → or A D | Pads, bottom left (or a thumbstick, in the pause menu) |
| Drive / brake and reverse | ↑ ↓ or W S | Pedals, bottom right |
| Handbrake | Space | Pedal |
| Horn, to shift sheep | H, or hold the button or the road | The yellow button above the pedals, or hold the screen |
| Lights on or off | L | – |
| Reset to the nearest road | R | Button |
| Pause / mute | P or Escape / M | Buttons |

It plays on iPhones, iPads and desktops, and works offline once it has loaded.

## Development

```bash
npm install
npm run dev          # http://localhost:5173/
npm test             # the farm, the truck, the three jobs, the sheep, the traffic and the bot
npm run build
node tests/play.mjs  # the bot works every shift and reports its time
```

`?unlock` opens every shift, `?shift=3` starts one, and `?touch=1` shows the touch controls on a desktop.

Three.js, TypeScript and Vite; every model is built in code. The simulation draws nothing, so the tests replay whole shifts:

- `src/world/Farm.ts` is the map, one character for each 10 m tile, with the hedges, walls, gateways, mud, bays, signs, scarecrows and churns.
- `src/game/Shift.ts` has the shifts and the rules, `Flock.ts` the sheep, `Hen.ts` the hens, `Tow.ts` the tractors behind the truck, `Traffic.ts` everyone else, and `Bot.ts` the driver who sets the times to beat and plays behind the title.
- `src/world/Scenery.ts` and `Buildings.ts` draw the farm, `Critters.ts` everything with legs, and `src/models.ts` the truck, the traffic and what they carry.

Where the bales and hens are comes from each shift's `seed`. After changing a seed or the map, run `node tests/play.mjs` and set the shift's `par` a little above the bot's time.

See `docs/artwork.md` to regenerate the icons, logo and launch images (`npm run artwork`).
