# Ah Zombie Life

**Play it: https://ahzombielife.pages.dev**

![Holding the gas station](public/img/cover.jpg)

A co-op zombie shooter for one to four players, in the browser. It began in 2014 as a school project about collecting survivors.
Twelve years later the bus runs again. The original is still here, untouched: [/2014](https://ahzombielife.pages.dev/2014/).

- **Campaign**: two chapters, twenty levels in twenty different places. *Twelve Years Later* gets the bus out of town; *Closing Time* is a dead shopping mall in the snow, with the mall Santa at the end. Most are long routes that run left to right, with stops, gates and a side job worth going back for
- **Survival**: fourteen maps, all loops with no way out: Bus Depot, Night Freight (you live on a train, stations come to you), The Summit (a gondola over a chasm), Three O'Clock (one square in three different years), Layover (an airport with moving floors), Splashdown (a lazy river), Last Stop (a bus you can ride), Blackout Station (trains), Screamland (a roller coaster), Harvest Farm, Lost Cruise (the ship rolls), Overtime (ice and a Zamboni), The Rock (tides and a lighthouse) and Site Zero (teleporters). Endless rounds, doors, wall guns, a mystery box, perks, an upgrade bench, traps, and three parts to find on each
- **June**, on the radio from a fire lookout tower, tells you what is going on
- 20 characters to unlock, each with two special moves, ten levels, and a choice of which move to sharpen
- Everybody starts with a pistol and $500. Kills (and only kills) earn money for guns and ammo off the gun boards, a mystery box and an ammo locker, on every campaign level too. Your guns and money carry on to the next level
- 15 guns with three upgrades each, 9 perks, 10 kinds of zombie and two bosses
- Online with a link or a code, up to four controllers on one screen, or both at once. Computer team mates fill in
- Keyboard and mouse, controller, or phone. On a phone the game can aim and shoot for you. Installs as an app, and plays offline alone or on one screen

## Controls

| | Keyboard | Controller | Phone |
| --- | --- | --- | --- |
| Move, aim | WASD, mouse | Sticks | Thumbs |
| Shoot | Left click | Right trigger | Right thumb, or by itself |
| Use, revive, buy | E | X | Use |
| Reload, swap | R, Tab | X, Y | Buttons |
| Grenade | G | Right bumper | Button |
| First move, second move | Q, C | Left bumper, left trigger | Buttons |
| Hit, dash | V, Space | B, A | By itself, button |
| Point at something, chat, menu | Z, Enter, Esc | Start for the menu | Top right |

## Run it at home

Needs [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm run dev        # then open http://localhost:1004

## Deploy (Cloudflare free plan)

The game is a Worker called `ah-zombie-life`, and `pages/` is a tiny Pages project that gives it the `ahzombielife.pages.dev` address.
Once both are connected to this repo, **`git push` to `master` deploys**. By hand:

    npm install
    npx wrangler login
    npm run deploy                         # the game
    npx wrangler pages deploy --cwd pages  # only if pages/ changed

First time, in the Cloudflare dashboard under Workers & Pages:

1. Create a **Worker** from this repo, named `ah-zombie-life`. Build command `npm run build`, deploy command `npx wrangler deploy`.
2. Then a **Pages** project from this repo, named `ahzombielife`. Root directory `pages`, output directory `public`, no build command.

## How it works

One player's browser runs the game (`src/sim.js`) and sends the others 15 snapshots a second through a room on Cloudflare
(`worker/index.js`). If that player leaves, somebody else's browser picks up from the last copy.

| File | What's in it |
| --- | --- |
| `src/data.js` | Characters, guns, perks, zombies. Every number worth tuning |
| `src/levels.js`, `src/steps.js` | The levels, and the kinds of mission they are made of. Start here to add one |
| `src/mall.js` | Chapter two: its levels, settings and the siege hall |
| `src/routes.js`, `src/map.js` | The long routes and the freight yard, then town blocks and the Bus Depot |
| `src/arenas.js`, `src/rides.js`, `src/scenery.js` | The other survival maps, everything on them that moves, and their models |
| `src/icons.js` | The perk pictures |
| `src/moves.js` | All the special moves |
| `src/sim.js`, `src/bots.js` | The game itself, and computer players |
| `src/view.js`, `src/models.js` | The 3D picture, and every model, built in code |
| `src/game.js`, `src/hud.js`, `src/input.js` | Menus and the main loop, what is drawn on top, controls |
| `src/net.js`, `src/world.js` | The connection, and making movement smooth |
| `tools/make_sounds.py` | Makes all sounds, music and voices |

Every push reaches everybody, installed copies too. The game compares itself with `/version.json` when it opens, when you come back to it and every five minutes, and reloads on the menus, in a lobby or between levels, never in the middle of one.

`npm test` has computer players finish every level, and tries every door, gun and machine on every survival map, checks that no place there has only one way in, buys every gun on every level, and checks the arrows from thousands of spots.

To add sounds without redoing the old ones: `python3 tools/make_sounds.py MODEL_DIR fx2 voice music new`. The Santa music uses Shchedryk by Mykola Leontovych (1916).
