# nano133 Cocos Creator starter

A small Cocos Creator 3 web game that sells looks (cosmetics) for Nano (XNO) with the nano133 kit
([`@nano133/nanoterra`](https://www.npmjs.com/package/@nano133/nanoterra)). It is the model for a Cocos Creator game,
as the [nano133 Unity starter](https://github.com/nano133-com/nano-unity-starter) is for a Unity game, the
[nano133 Unreal starter](https://github.com/nano133-com/nano-unreal-starter) is for an Unreal game and the
[nano133 game starter](https://github.com/nano133-com/nano-game-starter) is for a three.js game.

The money goes straight from the player's wallet to the creator's address. No server holds a key. nano133 takes no cut.

**A live game of ours on this engine:** [Lantern Drift](https://lantern-drift-proof.nano133.workers.dev). It uses the same kit and takes real Nano.

**What it is good for today:** a Cocos Creator 3.8.8 project, built for the web (the `web-mobile` build) on Windows
or macOS from the command line. Another Cocos Creator version and a build made in the editor's window are not
tested. The mini-game platforms (WeChat and others) are out of scope: they are not open web pages.

**What was checked, and what was not.** In headless Chrome 159, at a phone's size upright (390 × 844) and on its side
(844 × 390), an iPad's (820 × 1180) and a desktop's (1280 × 800): the game starts in about 2 seconds, the shop opens,
and a look shows on the character. A game controller was checked with a stand-in (a script in place of the browser's
pad), in Chrome and in Playwright's WebKit. Not checked: a real phone, a real controller, Safari itself, and a real
payment.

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
| `cocos/assets/scripts/StarterGame.ts` | The example game: a character on a small island. Tap to hop, or press A on a controller. | Read how it uses the bridge. Do not copy it. |
| `cocos/build.ps1` | The web build from the command line, and a check of the scripts with no build (`-Check`) | Copy it |
| `web/` | The Cloudflare Worker, and the kit's shop over the game's page | Copy the folder into your project, beside `assets`; set its names |

For a game that exists already, [`AGENTS.md`](AGENTS.md) has the whole list: "In a game of your own".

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

The game stops its own clock while the line says `sheet=1`: a player who reads the shop loses nothing. The engine
hears a key only while its canvas has the focus, so the game takes the focus at its start and after a sheet closes
(`StarterGame.ts`; `AGENTS.md`, "Before you say that it works").

**A game controller** works, with no engine code. The page reads it with the kit's `listenPad`
(`web/src/client/pad.ts`), and the game asks the page in `update`: `NanoPage.padDown('South')` for a button and
`NanoPage.padStick('left')` for a stick. A makes the character hop. Start opens the keys at the top and the game waits,
the D-pad or the left stick moves along them, A presses one, and B goes back, in the shop and the sign-in too. While a
sheet is open the game's two questions answer "nothing", so no press acts twice.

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
powershell -ExecutionPolicy Bypass -File "<this folder>\cocos\build.ps1" -Creator "<the editor's folder>\CocosCreator.exe" -Project "<this folder>\cocos"
```

`cocos/build.ps1` starts the editor with no window (`CocosCreator.exe --project … --build "configPath=…\build-web.json"`),
waits, and prints one line: `WEBBUILD result=Succeeded exit=36 seconds=25`. Its own exit code is 0 for a good build
and 1 for a failed one. A path may have a space in it: keep the quotation marks.

**The editor itself ends a good build with exit code 36, not 0.** 32 means bad parameters, and 34 means a build
error. The script reads that for you. The build is in `cocos/build/web-mobile`: 2.8 MB in 22 files. The engine is one
file, `cocos-js/cc.js`, of 1.27 MB.

Good to know about the build:

- **How long it takes**, on our build computer. The starter's game: 25 seconds; 43 seconds the first time in a new
  folder (the editor imports the project first); 66 seconds after a change to an engine setting. A game made in the
  editor, with every module of the engine (the editor's template `hello-3d-world`): 124 seconds the first time, 105
  seconds after a change to an engine setting, 25 seconds with no change.
- **Where `CocosCreator.exe` is.** Our build computer has the editor as an unpacked folder, with no Cocos Dashboard.
  So we cannot name the folder that Cocos Dashboard installs an editor in, and Cocos's manual does not name it. Find
  the program by search, in PowerShell:
  `Get-ChildItem C:\ -Recurse -Filter CocosCreator.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName`
  (2.6 seconds on the one folder that we gave it; a whole drive takes longer). The version of a program that it
  finds: `(Get-Item "<its path>").VersionInfo.ProductVersion`, which says `3.8.8` for ours. In Cocos Dashboard, the
  Installs tab lists the editors, and its Install Editor button adds a version (Cocos's manual, "Using Cocos
  Dashboard").
- **Close the editor's window on the project before the build.** We never ran the command with the project open in
  the editor, and Cocos's manual does not say what happens then.
- **When nothing ran,** the line says why: `WEBBUILD result=Failed reason=no editor at …`,
  `reason=no Cocos Creator project at …` or `reason=no build-web.json in …`.
- **A fault in a script that the build finds** (a syntax fault, an import of a file that is not there): the line is
  `WEBBUILD result=Failed exit=34 seconds=23 (read …\build.log)`, and `build.log` has lines with ` - error: `. The
  first one names the file and the place, for example
  `error: [buildScriptCommand]SyntaxError: Could not load file:///C:/…/assets/scripts/StarterGame.ts: … Unexpected reserved word 'private'. (111:4)`,
  and then `error: run build task Build script failed!, progress: 22%`. `build.log` keeps the lines of the earlier
  builds: read it from its end. Its last line, "build Task (web-mobile) Finished", is there after a failed build too.
- **A fault of a type is not a build fault.** A script with `private hop: number = 'high';` built with
  `result=Succeeded`. The check finds it, with no build, in a second or two:

  ```bat
  powershell -ExecutionPolicy Bypass -File "<this folder>\cocos\build.ps1" -Check -Creator "<the editor's folder>\CocosCreator.exe" -Project "<this folder>\cocos"
  ```

  It prints `WEBBUILD check=ok seconds=1` (exit code 0), or each fault as TypeScript says it and then
  `WEBBUILD check=Failed faults=1 seconds=1` (exit code 1):
  `…/assets/scripts/StarterGame.ts(49,13): error TS2322: Type 'string' is not assignable to type 'number'.` It runs
  the editor's own TypeScript (5.8.2) with Node.js, on the scripts under `assets`, with the project's own
  `tsconfig.json`. That file extends `temp\tsconfig.cocos.json`, which the editor writes: so a project needs one build
  before its first check (`check=Failed reason=no temp\tsconfig.cocos.json …`).
- **What is not a fault.** `build.err` has "GPU process exited unexpectedly" and a line about
  `mainBundleCompressionType` after a good build. Two more that came with a good build, each in one lab run:
  "Recovery window failed." with a `SyntaxError` about the editor's own `window.json` ("Unexpected end of JSON
  input"; that file is in the user's `.CocosCreator` folder, not in the project: leave it), and two lines "GPU state
  invalid after WaitForGetOffsetInRange". Go by the `WEBBUILD` line. Some faults of a game show only in the browser,
  never in the build: [`LEARNED.md`](LEARNED.md) has the ones that we met.

**On macOS** `build.ps1` does not run. Give the editor the same two parameters yourself:

```sh
C="<the editor's folder>/CocosCreator.app/Contents/MacOS/CocosCreator"
P="<this folder>/cocos"
"$C" --project "$P" --build "configPath=$P/build-web.json;logDest=$P/build.log"; echo "exit $?"
```

`exit 36` is a good build (14 seconds for the starter's game on an Apple silicon Mac, the first build in a new folder).
Cocos's manual gives the editor's folder as `/Applications/CocosCreator/Creator/<version>` (its example is for 3.0.0);
ours is a folder of our own. The editor does not start from a folder under `/private`, which holds the temporary ones
(`LEARNED.md`).

Then the web side (Node 22.19 or newer; any computer):

```sh
cd web
npm install
npm run game        # copies ../cocos/build/web-mobile into the site's files, and prints the folder that it took
npm run check       # the type checks, the tests and the build
npm run up          # the game on this computer: it prints the address (usually http://127.0.0.1:8787)
```

[`web/README.md`](web/README.md) has the rest: a test player, how to put the game online, how to sell for real, the
admin.

## The Cocos splash screen

A build made with the free licence shows the Cocos splash screen before the game. Its removal is a form at Cocos.
We did not ask: the starter keeps the splash screen.

## An older copy of this starter

A game made from an older copy of this starter does not get new tool versions by itself. Vite 8.3.0 to 8.3.6 has a
critical fault in its development server ([GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)). In `web/`, run this line, then
`npm run check`, then deploy:

```sh
npm install -D --save-exact vite@8.3.8 wrangler@4.177.0 miniflare@5.20261217.1 @cloudflare/workers-types@5.20261217.1
```

Wrangler 4.177.0 needs Node 22.19 or newer.

## Licence

MIT, for this repository's own files. Cocos Creator's engine, and the files that a Cocos Creator build writes, are
Cocos's: they are not in this repository.
