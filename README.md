# nano133 Cocos Creator starter

A small Cocos Creator 3 web game that sells looks (cosmetics) for Nano (XNO) with the nano133 kit
([`@nano133/nanoterra`](https://www.npmjs.com/package/@nano133/nanoterra)). It is the model for a Cocos Creator game,
as the [nano133 Unity starter](https://github.com/nano133-com/nano-unity-starter) is for a Unity game, the
[nano133 Unreal starter](https://github.com/nano133-com/nano-unreal-starter) is for an Unreal game and the
[nano133 game starter](https://github.com/nano133-com/nano-game-starter) is for a three.js game.

The money goes straight from the player's wallet to the creator's address. No server holds a key. nano133 takes no cut.

**What it is good for today:** a Cocos Creator 3.8.8 project, built for the web (the `web-mobile` build) on Windows
from the command line. Another Cocos Creator version, a build made in the editor's window and a build on macOS are
not tested. The mini-game platforms (WeChat and others) are out of scope: they are not open web pages.

**What was checked, and what was not.** In headless Chrome 159, at a phone's size upright (390 × 844) and on its side
(844 × 390), an iPad's (820 × 1180) and a desktop's (1280 × 800): the game starts in about 2 seconds, the shop opens,
and a look shows on the character. Not checked: a real phone, Safari or another WebKit browser, and a real payment.

**What went wrong while we built it, and each fix:** [`LEARNED.md`](LEARNED.md).

## How it fits together

In a web build the game is a canvas inside a web page. The nano133 kit is JavaScript, and it runs in that page, over
the canvas. The game and the page tell each other a few facts, and no more.

```
the browser
  the page (the engine's own: index.html of the web-mobile build)
    the canvas            Cocos Creator: the game (JavaScript, WebGL; the starter's build has no WebAssembly)
    over the canvas       the kit: the Looks sheet, the pay sheet, the sign-in sheet   (web/src/client)
    between them          one line each way   (the game's half: cocos/assets/scripts/NanoPage.ts; the page's half: the kit)

Cloudflare
  a Worker                serves the build from its own static files, and adds the shop to the game's page
                          the kit's shop, sign-in and admin on a database (D1)          (web/src/worker)
```

A Cocos Creator game script is TypeScript, and it runs in the same page as the kit. So the game's half of the bridge
is one TypeScript file, with no second language. The kit still runs in the page, not in the game: the page has the
shop, the sign-in and the pay sheet, and the game holds no key.

| Folder | What | For your own game |
|---|---|---|
| `cocos/assets/scripts/NanoPage.ts` | The game's half of the bridge: it puts `window.nanoPage` on the page and sends the `nano-game` event | Copy it into your project |
| `cocos/assets/scripts/NanoBody.ts` | Draws the player's Nanoterra character. The kit builds it in the page (`web/src/client/body.ts`), and the game only draws it. | Copy it if your game shows that character |
| `cocos/assets/resources/NanoPaint.mtl` | The one material. It names the `builtin-standard` effect, so the build holds that shader (see `LEARNED.md`). | Copy it if your game makes its materials in code |
| `cocos/settings/v2/packages/engine.json` | The engine's modules (only the ones that the game uses) and `SUPPORT_JIT` off, which the page's security policy needs (see `LEARNED.md`) | Set the same flag in your project; choose your own modules |
| `cocos/build-web.json` | The settings of the web build from the command line | Copy it |
| `cocos/assets/scripts/StarterGame.ts` | The example game: a character on a small island. Tap to hop. | Read how it uses the bridge. Do not copy it. |
| `web/` | The Cloudflare Worker, and the kit's shop over the game's page | Copy the folder; set its names |

The scene file (`cocos/assets/scene/main.scene`) is empty. `StarterGame.ts` adds itself after the first scene
starts, and it makes the camera, the light and every shape in code, so that the whole game can be read in one file.
A game made in the editor keeps its own scene.

## The bridge: one line each way

```ts
// The game. Read the page's newest line when it changes:
import { NanoPage } from './NanoPage';

const stop = NanoPage.onChanged((line) => {
    // "body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0": NanoPage.color, word and flag read one word each
});

// The game, when something happened:
NanoPage.tell('worn body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0');
```

```ts
// The page. Its half of the bridge is the kit's: import { tellGame, onGame } from "@nano133/nanoterra/engine".
tellGame("body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0");
onGame("round", (w) => ({ result: Number(w.result) }), (round) => { /* show it */ });
```

Two rules keep this safe:

1. **A line never decides money.** The page's line says what to show. Anyone can type it in the browser's console
   (`window.nanoPage.set("...")`), so a look may never change a rule of the game, and the game never tells the
   page that something is paid. The server alone decides what a player owns.
2. **A line is short, plain text.** 255 characters to the game, 200 to the page, ASCII words with `key=value`. No
   JSON, no code, and nothing from a player's hand goes into it.

The game stops its own clock while the line says `sheet=1`: a player who reads the shop loses nothing.

**The player's character.** `GAME.character` in `web/src/shared/game.ts` is `"nanoterra"`: the player's body is the
kit's character, the one that a player has on Nanoterra. The kit builds it in the page (`@nano133/nanoterra/engine/body`)
and gives the game its shapes once and a pose each frame. `NanoBody.ts` moves each vertex by its bones in the script
(a dynamic mesh, with the colours on the vertices) and draws it. The kit's first body has 10,596 vertices and 28
bones. With `"own"` the game shows its own body, and a look gives it a colour and a hat.

**The kit from npm inside a game script.** It works: `npm install` in the project's root, then
`import … from '@nano133/nanoterra/engine'` in a script, built and ran in Chrome. The starter does not do it: its
game's half is `NanoPage.ts` alone, and the Cocos project has no npm package.

## Build it

On a computer with Cocos Creator 3.8.8 (Windows; no editor window and no Cocos account are needed):

```bat
powershell -ExecutionPolicy Bypass -File <this folder>\cocos\build.ps1 -Creator <the editor's folder>\CocosCreator.exe -Project <this folder>\cocos
```

`cocos/build.ps1` starts the editor with no window (`CocosCreator.exe --project … --build "configPath=…\build-web.json"`),
waits, and prints `WEBBUILD result=Succeeded exit=36 seconds=25`. Its own exit code is 0 for a good build and 1 for a
failed one. Use paths with no space in them.

**The editor itself ends a good build with exit code 36, not 0.** 32 means bad parameters, and 34 means a build
error. The script reads that for you. A build took 24 seconds, and 66 seconds after a change to an engine setting. The build is in `cocos/build/web-mobile`: 2.8 MB in
22 files. The engine is one file, `cocos-js/cc.js`, of 1.27 MB.

On macOS the program is `/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/MacOS/CocosCreator`, with the
same two parameters. We did not run the build on macOS.

Then the web side (Node 22.12 or newer; any computer):

```sh
cd web
npm install
npm run game        # copies ../cocos/build/web-mobile into the site's files
npm run check       # the type checks, the tests and the build
npm run up          # the game on this computer: it prints the address (usually http://127.0.0.1:8787)
```

[`web/README.md`](web/README.md) has the rest: a test player, how to put the game online, how to sell for real, the
admin.

## The Cocos splash screen

A build made with the free licence shows the Cocos splash screen before the game. Its removal is a form at Cocos.
We did not ask: the starter keeps the splash screen.

## Licence

MIT, for this repository's own files. Cocos Creator's engine, and the files that a Cocos Creator build writes, are
Cocos's: they are not in this repository.
