# Ah Zombie Life

**Play it: https://ahzombielife.pages.dev**

![Holding the gas station](public/img/cover.jpg)

A co-op zombie shooter for one to four players, in the browser. It began in 2014 as a school project about collecting survivors.
Twelve years later the bus runs again. The original is still here, untouched: [/2014](https://ahzombielife.pages.dev/2014/).

- **Campaign**: chapter one, ten levels, ending with Big Green. Rescue, carry, hold out, escort, drive the bus, fight the boss
- **Survival**: the Bus Depot. Endless rounds, doors, wall guns, a mystery crate, perks, an upgrade bench, a trap, and a way out
- Four characters, 11 guns with three upgrades each, 6 perks, 7 kinds of zombie and a boss
- Online with a link or a code, up to four controllers on one screen, or both at once. Computer team mates fill in
- Keyboard and mouse, controller, or phone. Installs as an app, and plays offline alone or on one screen

## Controls

| | Keyboard | Controller | Phone |
| --- | --- | --- | --- |
| Move, aim | WASD, mouse | Sticks | Thumbs |
| Shoot | Left click | Right trigger | Push the right thumb out |
| Use, revive, buy | E | X | Use |
| Reload, swap | R, Tab | X, Y | Buttons |
| Grenade, power | G, Q | Right bumper, left bumper | Buttons |
| Hit, dash | V, Space | B, A | Buttons |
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
| `src/map.js` | Town blocks and the Bus Depot |
| `src/sim.js`, `src/bots.js` | The game itself, and computer players |
| `src/view.js`, `src/models.js` | The 3D picture, and every model, built in code |
| `src/game.js`, `src/hud.js`, `src/input.js` | Menus and the main loop, what is drawn on top, controls |
| `src/net.js`, `src/world.js` | The connection, and making movement smooth |
| `tools/make_sounds.py` | Makes all sounds, music and voices |

`npm test` has computer players finish every level, and tries every door, gun and machine in the depot.
