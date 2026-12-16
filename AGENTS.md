# AGENTS.md

Notes for an AI coding assistant (Claude Code, Codex, Cursor, Gemini and others) that helps a creator change this
game. The creator may not be a programmer: explain each change in plain words, and ask before anything that touches
money, sign-in or secrets.

## What this is

A Cocos Creator 3.8.8 game in TypeScript, built for the web (the `web-mobile` build: JavaScript and WebGL), and a
Cloudflare Worker (TypeScript) with a D1 database. The game sells **looks** (cosmetics) for Nano (XNO) with the
nano133 kit, the npm package `@nano133/nanoterra`. The money goes straight from the player's wallet to the creator's
address. The Worker holds **no key**: it only reads the Nano ledger to see that a payment came.

The kit is JavaScript. It runs in the web page, over the engine's canvas. The game's scripts are TypeScript in the
same page, but **the shop, the sign-in and the pay sheet stay in the page's code (`web/src/client`), never in the
game's scripts.**

| Path | What |
|---|---|
| `cocos/assets/scripts/NanoPage.ts` | The game's half of the bridge: it puts `window.nanoPage` on the page and sends the `nano-game` event. `NanoPage.onChanged`, `NanoPage.line`, `NanoPage.tell`, and the readers `word`, `color`, `flag`. It starts itself when a script imports it. A game uses it; a game seldom changes it. |
| `cocos/assets/scripts/StarterGame.ts` | The example game. `read` applies the page's line (the body's colour, the hat, the pause) and says the `worn` line back. It adds itself to the scene after the first scene starts. Safe to change. |
| `cocos/assets/scripts/NanoBody.ts` | Draws the body that the page gives (the kit's character): it moves each vertex by its two bones in the script and updates a dynamic mesh. It tells the page a `body` line (`ok=1` or `ok=0`). |
| `cocos/assets/resources/NanoPaint.mtl` | The one material: it names the `builtin-standard` effect. See "Never change". |
| `cocos/assets/scene/main.scene` | The scene. It is empty: the game makes the camera, the light and the shapes in code. |
| `cocos/settings/v2/packages/engine.json` | The engine's modules (`includeModules`) and `"flags": { "SUPPORT_JIT": false }`. See "Never change". |
| `cocos/build-web.json` | The settings of the command line build: `web-mobile`, no debug, no hash in the file names, no polyfills. |
| `cocos/package.json` | The project's name and its Cocos Creator version (`creator.version`). The Cocos project has no npm package. |
| `cocos/build/` | The build's result. Never commit it, nor the editor's work folders (`library`, `temp` and the others that `cocos/.gitignore` lists). |
| `*.meta` beside each file and folder of `cocos/assets` | The editor's ids of the assets. The editor makes one for a new file at the next build. Commit them; never write an id by hand over an existing one. |
| `web/` | The Worker and the page's shop. Its own README says how it fits together. |
| `web/looks.json` | The looks: `id`, `name`, `priceUsd`, `change` (`body`, optional `hat` and `hatColor`). A hat is one of the kit's four words: `cap`, `beanie`, `crown`, `tophat`. |
| `web/src/client/` | The page: `main.ts` (the keys over the canvas, the sheets), `admin.ts` (the admin's panel). The page's half of the bridge is the kit's (`@nano133/nanoterra/engine`). `body.ts` asks the kit for the player's Nanoterra character and hands it to the game (`NanoBody.ts` draws it). |
| `web/src/worker/` | The server. See "Never change". The shop, both sign-ins and the admin **are the package's**: these files only set them up on this game's tables and settings. `game.ts` serves the Cocos Creator build. |
| `web/src/shared/` | Code for both sides: the looks and the line of state (`looks.ts`), the game's name and its character (`game.ts`), the security headers (`security.ts`). |
| `web/migrations/` | The database tables. Add a new numbered file; never edit an applied one. |
| `web/public/game/` | A copy of the Cocos Creator build (`npm run game` writes it). Never commit it. |

## How to work

There are two builds. **Know which one a change needs before you start.**

| A change to | Needs | Time |
|---|---|---|
| `web/` only (a price, a colour, a sheet, the Worker) | `npm run check` in `web/`, then `npm run deploy` | Under a minute |
| `cocos/` (a script, the material, an engine setting) | The Cocos Creator build, then `npm run game` and `npm run check` in `web/` | 24 to 66 seconds for the build, then under a minute |

The Cocos Creator build, on a computer with Cocos Creator 3.8.8 (Windows; no editor window, no Cocos account):

```bat
CocosCreator.exe --project <this folder>\cocos --build "configPath=<this folder>\cocos\build-web.json"
```

**It is done when its exit code is 36.** 0 is not the sign of a good build here. 32 means bad parameters, and 34
means a build error. The log's last line of a good build is "build Task (web-mobile) Finished". The result is
`cocos/build/web-mobile`. We ran this build on Windows only. On macOS the program is
`/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/MacOS/CocosCreator`; that path was not run by us.

Give the build's settings as the JSON file (`configPath=`). The same settings as text in the command
(`"platform=web-mobile;debug=false"`) are read as text, and the build warns about them.

The game's page is the engine's own `index.html`, a file of the build. The Worker changes it as it goes out
(`web/src/worker/game.ts`): the shop's two lines, a nonce on the inline script, and the canvas's inline
`oncontextmenu` removed. Do not change the page in `web/public/game`: the next `npm run game` writes over it.

A game that has no computer with Cocos Creator can still change the web side: `npm run game -- --from <folder>`
takes a build from another folder.

## The bridge

One line of text each way. The page's line is the kit's words (`stateLine` in `web/src/shared/looks.ts`):

```
body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0
```

The game says what it shows now, in the same words, with the name `worn` in front:

```
worn body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0
```

- A new fact from the game to the page: `NanoPage.tell('name key=value')` in a game script, and `onGame("name", …)`
  in `web/src/client/main.ts`. At most 200 characters.
- A new fact from the page to the game: a new word in the page's line, and one `NanoPage.word` in a game script. At
  most 255 characters for the whole line.
- `web/test/page.test.ts` reads every `.ts` file under `cocos/assets` and fails when the words of the two sides
  differ. It looks for the words in single quotes (`'body'`, `'hat'`, `'hatcolor'`, `'sheet'`, the four hat words,
  `'nano-game'`, `'nano-page'`) and for the one template of the `worn` line. Keep those spellings.

The body is the second thing on the bridge, and it is a drawing and nothing more. With `GAME.character`
`"nanoterra"` (`web/src/shared/game.ts`), the page gives the kit's character to `window.nanoPage.body` and a pose
each frame to `window.nanoPage.pose`; `NanoBody.ts` draws it and the game's own body hides. With `"own"` the page
gives no body. Keep the collider, the speed and every rule the same for every body.

## Never change

- **The money path.** `web/src/worker` sets up the kit's shop on this game's tables. The server decides every price
  and what a player owns. Never let a line of the bridge, or anything from the page, say that something is paid.
- **A look changes how the character looks, and nothing else.** Anyone can type the page's line in the console.
- **Test mode.** `TEST_MODE` is `"on"` and `RECEIVE_ADDRESS` is an example address until the creator sets their own.
  Never turn test mode off for them, and never put an address in that they did not give you.
- **No seed, no secret words, no private key**, in any file or any chat. The game needs none.
- **The tests.** Never weaken one to make it pass. The kit's suites are the kit's rules about money and sign-in.
- **`"flags": { "SUPPORT_JIT": false }`** in `cocos/settings/v2/packages/engine.json`, and `polyfills` off in
  `cocos/build-web.json`. Without them the engine makes functions from text, and the page stops with an `EvalError`
  under the security policy (`LEARNED.md`).
- **The security policy has no `'unsafe-eval'` and no `'unsafe-inline'`** (`web/src/shared/security.ts`). Never add
  one to make an error go away: find what makes the function or the inline block. `'wasm-unsafe-eval'` is there
  already, for a game that turns on the engine's physics or Spine (they are WebAssembly).
- **`cocos/assets/resources/NanoPaint.mtl`.** A build holds only the shader effects that an asset names. Without this
  file a material made in code has no shader, and the game stops with an error.

## Before you say that it works

Run `npm run check` in `web/`. Then look at the game in a browser, as a phone first (portrait and landscape), then a
tablet, then a desktop: the keys "Shop" and "Sign in" show, "Shop" opens the looks, a look with a Wear key changes
the character. `<html data-game-worn>` holds what the game says that it shows, and `<html data-game-body>` holds
whether the game took the page's body. `web/README.md`, "Try a look on this computer", makes a test player.

Say what you checked and what you did not. This starter was checked in headless Chrome at four screen sizes. It was
not checked on a real phone, in Safari, or with a real payment: do not tell the creator that those work.
