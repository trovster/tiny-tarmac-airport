![Tiny Tarmac: At the Airport, a red truck loaded with suitcases beside an airliner, with more going up a conveyor belt into its hold](public/assets/img/og-image.jpg)

# Tiny Tarmac: At the Airport

> **Chaos at the airport.**

[![Play Tiny Tarmac: At the Airport](play-the-game.svg)](https://tiny-tarmac-airport.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac/airport/)

The truck from [Tiny Tarmac](https://github.com/trovster/tiny-tarmac) and [Tiny Tarmac 2](https://github.com/trovster/tiny-tarmac-2) has a new job. The airport has lost its luggage, the mail is late and there are small planes waiting for a tow. Between you and them are buses, tankers, a baggage train and a great many cones.

Follow the arrow: white means something to pick up, yellow means somewhere to take it. Stop in the yellow ring. There are three kinds of job.

- **Suitcases.** Five have fallen about the airport. Pick them up in any order, up to five at a time, and take them to the conveyor belt, which carries them up into the airliner.
- **Air mail.** Stop behind the mail plane while five packages come down its ramp. Each has the number and colour of its terminal, and there are five terminals.
- **Towing.** Stop in front of the plane in its hangar to hitch it up, then pull it to the end of the runway. It lets go there and takes off. It cuts the corners behind you, so leave room for the wings.

A hard knock throws your top suitcase or package on to the road, or breaks the plane loose, and you have to go back for it. Whatever you flatten goes on the bill: a cone is £5, a sign £100, a lamppost £250 and a bent wing £500.

There are three stars a shift: finish it, beat the bot's time, and lose nothing. There are five shifts, and finishing one opens the next.

| Shift | Jobs |
| --- | --- |
| Lost Luggage | Suitcases, first thing in the morning |
| Air Mail | Air mail, then suitcases |
| Wing It | A tow, air mail and another tow, at sunset |
| Red Eye | Suitcases, a tow and air mail, at night |
| Christmas | Presents, a tow, suitcases and another tow, in the snow |

## Controls

| | Keyboard | Touch |
| --- | --- | --- |
| Steer | ← → or A D | Pads, bottom left (or a thumbstick, in the pause menu) |
| Drive / brake and reverse | ↑ ↓ or W S | Pedals, bottom right |
| Handbrake | Space | Pedal |
| Horn | H | Tap the screen |
| Lights on or off | L | – |
| Reset to the nearest road | R | Button |
| Pause / mute | P or Escape / M | Buttons |

It plays on iPhones, iPads and desktops, and works offline once it has loaded.

## Development

```bash
npm install
npm run dev          # http://localhost:5173/
npm test             # the airport, the truck, the three jobs, the traffic and the bot
npm run build
node tests/play.mjs  # the bot works every shift and reports its time
```

`?unlock` opens every shift, `?shift=3` starts one, and `?touch=1` shows the touch controls on a desktop.

Three.js, TypeScript and Vite; every model is built in code. The simulation draws nothing, so the tests replay whole shifts:

- `src/world/Airport.ts` is the map, one character for each 10 m tile, with the walls, bays, signs, lampposts and cones.
- `src/game/Shift.ts` has the shifts and the rules, `Tow.ts` the planes behind the truck, `Traffic.ts` everyone else, and `Bot.ts` the driver who sets the times to beat and plays behind the title.
- `src/world/Scenery.ts`, `Buildings.ts` and `Planes.ts` draw the airport, and `src/models.ts` the truck, the traffic and what they carry.

Where the suitcases fall and where the mail goes comes from each shift's `seed`. After changing a seed or the map, run `node tests/play.mjs` and set the shift's `par` a little above the bot's time.

See `docs/artwork.md` to regenerate the icons, logo and launch images (`npm run artwork`).
