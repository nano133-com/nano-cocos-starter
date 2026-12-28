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
| `cocos/assets/scripts/NanoBody.ts` | Draws the body that the page gives (the kit's character): it moves each vertex by its two bones in the script and updates a dynamic mesh. It tells the page a `body` line (`ok=1` or `ok=0`). See "The player's character". |
| `cocos/assets/resources/NanoPaint.mtl` | The one material: it names the `builtin-standard` effect. See "Never change". |
| `cocos/assets/scene/main.scene` | The scene. It is empty: the game makes the camera, the light and the shapes in code. |
| `cocos/settings/v2/packages/engine.json` | The engine's modules (`includeModules`) and `"flags": { "SUPPORT_JIT": false }`. See "Never change". |
| `cocos/build-web.json` | The settings of the command line build: `web-mobile`, no debug, no hash in the file names, no polyfills. |
| `cocos/build.ps1` | The command line build with one result line (`WEBBUILD result=…`), and `-Check`: a check of the scripts' types with no build. See "How to work". |
| `cocos/package.json` | The project's name and its Cocos Creator version (`creator.version`). The Cocos project has no npm package. |
| `cocos/build/` | The build's result. Never commit it, nor the editor's work folders (`library`, `temp` and the others that `cocos/.gitignore` lists). "In a game of your own" lists what a build writes. |
| `*.meta` beside each file and folder of `cocos/assets` | The editor's ids of the assets. The editor makes one for a new file at the next build. Commit them; never write an id by hand over an existing one. |
| `web/` | The Worker and the page's shop. Its own README says how it fits together. |
| `web/looks.json` | The looks: `id`, `name`, `priceUsd`, `change` (`body`, optional `hat` and `hatColor`). A hat is one of the kit's four words: `cap`, `beanie`, `crown`, `tophat`. |
| `web/src/client/` | The page: `main.ts` (the keys over the canvas, the sheets), `pad.ts` (a game controller), `admin.ts` (the admin's panel). The page's half of the bridge is the kit's (`@nano133/nanoterra/engine`). `body.ts` asks the kit for the player's Nanoterra character and hands it to the game (`NanoBody.ts` draws it). |
| `web/src/worker/` | The server. See "Never change". The shop, both sign-ins and the admin **are the package's**: these files only set them up on this game's tables and settings. `game.ts` serves the Cocos Creator build. |
| `web/src/shared/` | Code for both sides: the looks and the line of state (`looks.ts`), the game's name and its character (`game.ts`), the security headers (`security.ts`), the passkey scheme (`scheme.ts`: the owner's passkeys for `/admin`; set the game's own domain in it once, before the first passkey, then never edit it). |
| `web/migrations/` | The database tables. Add a new numbered file; never edit an applied one. |
| `web/public/game/` | A copy of the Cocos Creator build (`npm run game` writes it). Never commit it. |

## How to work

There are two builds. **Know which one a change needs before you start.**

| A change to | Needs | Time |
|---|---|---|
| `web/` only (a price, a colour, a sheet, the Worker) | `npm run check` in `web/`, then `npm run deploy` | Under a minute |
| `cocos/` (a script, the material, an engine setting) | The check of the scripts (`build.ps1 -Check`), the Cocos Creator build, then `npm run game` and `npm run check` in `web/` | A second or two for the check, 25 to 66 seconds for the build, then under a minute |

The Cocos Creator build, on a computer with Cocos Creator 3.8.8 (Windows; no editor window, no Cocos account):

```bat
powershell -ExecutionPolicy Bypass -File "<this folder>\cocos\build.ps1" -Creator "<the editor's folder>\CocosCreator.exe" -Project "<this folder>\cocos"
```

**It is done when the line that it prints starts with `WEBBUILD result=Succeeded`** (the script's exit code is 0).
A path may have a space in it: keep the quotation marks. The script starts the editor itself:

```bat
CocosCreator.exe --project "<this folder>\cocos" --build "configPath=<this folder>\cocos\build-web.json;logDest=<this folder>\cocos\build.log"
```

The editor ends a good build with exit code 36. 0 is not the sign of a good build here. 32 means bad parameters, and
34 means a build error. The result is `cocos/build/web-mobile`. On macOS, start the editor with those two parameters
yourself (`README.md`, "Build it"): the exit code is the same. Close the editor's
window on the project first: we never ran the command with the project open in the editor. The top `README.md`,
"Build it", says how to find `CocosCreator.exe`, the times of a build, and the command for macOS.

**When the build fails.** `WEBBUILD result=Failed reason=…` means that nothing ran: the reason names what is missing
(the editor's program, the project's `assets` folder, `build-web.json`). `WEBBUILD result=Failed exit=34` means a
build error: read `build.log` in the project, from its end (the file keeps the lines of the earlier builds), for the
lines with ` - error: `. A syntax fault in a script and an import of a file that is not there both end that way, in
22 to 23 seconds:

```
error: [buildScriptCommand]SyntaxError: Could not load file:///C:/…/assets/scripts/StarterGame.ts: … Unexpected reserved word 'private'. (111:4)
error: [buildScriptCommand]ModuleNotFoundError: (i18n needed)resolve_error_module_not_found: {"specifier":"./NanoBodyy","parentURL":"file:///C:/…/assets/scripts/StarterGame.ts"}
error: run build task Build script failed!, progress: 22%
```

The log's last line, "build Task (web-mobile) Finished", is there after a failed build too: go by the `WEBBUILD`
line, never by that one.

**Check the scripts before the build.** The build does not check the types: a script with
`private hop: number = 'high';` built with `result=Succeeded`. The same script with `-Check` makes no build and
checks the types of every script under `assets`, in a second or two:

```bat
powershell -ExecutionPolicy Bypass -File "<this folder>\cocos\build.ps1" -Check -Creator "<the editor's folder>\CocosCreator.exe" -Project "<this folder>\cocos"
```

The scripts are good when the line is `WEBBUILD check=ok seconds=1` (exit code 0). With a fault it prints each one
as TypeScript says it, with the file, the line and `error TS`, and then `WEBBUILD check=Failed faults=1 seconds=1`
(exit code 1). It runs the editor's own TypeScript (`resources\app.asar.unpacked\node_modules\typescript` in the
editor's folder, 5.8.2) with Node.js, with the project's own `tsconfig.json`. Three things to know:

- The project needs one build before its first check. Its `tsconfig.json` extends `temp\tsconfig.cocos.json`, a file
  that the editor writes; without it the line is `WEBBUILD check=Failed reason=no temp\tsconfig.cocos.json …`.
- While it runs, a file `tsconfig.nano-check.json` is in the project's top folder; the script deletes it.
- It checks what the project's `tsconfig.json` asks. The editor's template has `"strict": false`; the starter has
  `"strict": true`.

Give the build's settings as the JSON file (`configPath=`). The same settings as text in the command
(`"platform=web-mobile;debug=false"`) are read as text, and the build warns about them.

The game's page is the engine's own `index.html`, a file of the build. The Worker changes it as it goes out
(`web/src/worker/game.ts`): the shop's two lines, a nonce on the inline script, the game's name (`GAME.name` in
`web/src/shared/game.ts`) as the title, and the canvas's inline `oncontextmenu` removed. Do not change the page in `web/public/game`: the next `npm run game` writes over it.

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
- `NanoPage.onChanged` calls the game's reader inside the page's own call (`window.nanoPage.set`), not in a frame of
  the engine. So a game that stops the engine for a sheet (`director.pause()`) still hears `sheet=0`: with the starter's game
  paused that way, the `worn` line still changed in the same call.
- `web/test/page.test.ts` reads every `.ts` file under the project's `assets` and fails when the words of the two
  sides differ. "In a game of your own" says exactly what it looks for.

The body is the second thing on the bridge, and it is a drawing and nothing more. With `GAME.character`
`"nanoterra"` (`web/src/shared/game.ts`), the page gives the kit's character to `window.nanoPage.body` and a pose
each frame to `window.nanoPage.pose`; `NanoBody.ts` draws it and the game's own body hides. With `"own"` the page
gives no body. Keep the collider, the speed and every rule the same for every body.

## A game controller

The page reads it, with the kit's `listenPad` (`web/src/client/pad.ts`), and the game asks the page. The engine's own
gamepad input (`Input.EventType.GAMEPAD_INPUT`) is not used: it does not know when a sheet is open, so one press would act
in the sheet and in the game.

- **In the game**, ask in `update`: `NanoPage.padDown('South')` is true while the button is held, and
  `NanoPage.padStick('left')` gives `x` and `y` from -1 to 1 (`y` is 1 when the stick points down). The names are the
  kit's, by place: South is A on an Xbox pad, East is B, West is X, North is Y; then `LeftShoulder`, `RightTrigger`,
  `DpadUp` and the others. For an action that comes once, compare with the last frame, as `StarterGame.ts` does for the
  hop (`padWas`). A stick is a speed: multiply it by `dt`.
- **`Start` is the page's.** It opens the keys at the top, and the game waits (`sheet=1`). Give it no use in the game.
- **While a sheet is open both answers are "nothing"**, and a button that is held when it closes counts only after it
  goes up. The game needs no check of its own.
- **A screen that you add over the game is a sheet too.** Call `sheetOpened({ root, back })` of
  `@nano133/nanoterra/input` when it shows, and the function that it gives when it goes. Then a controller moves in it,
  B closes it, and `main.ts` tells the game to wait: it counts the sheets (`sheetsOpen`), and no flag of yours is needed.
- **Safari takes two things only in the moment when the controller connects**, or at a finger or a key: the first sound,
  and the first screen wake lock. A later press of a controller does not count. For a game with sound or with rounds
  longer than the time that a tablet takes to dim, ask in `listenPad(…, { onConnect })`. The starter's game has neither.
- A browser shows a controller to a page only after a press on it. Say "press a button", never "move the stick".
- `NanoPage.ts` from before December 23, 2026 has no `padDown`: copy the new one.

## In a game of your own

The starter is a model. A game that exists already takes these things from the starter's `cocos` folder:

| Copy | To | What |
|---|---|---|
| `assets/scripts/NanoPage.ts` | a folder of scripts under the game's `assets` | The game's half of the bridge. It starts itself when a script imports it: the game calls nothing to start it. |
| `build-web.json` | the project's top folder | The settings of the web build |
| `build.ps1` | the project's top folder | The web build and the check of the scripts |
| `assets/resources/NanoPaint.mtl` | `assets/resources` (make the folder if the game has none) | One material of the `builtin-standard` effect. Only for a game that makes a material in code, or that shows the Nanoterra character and has no material of that effect of its own. |
| `assets/scripts/NanoBody.ts` | the same folder as `NanoPage.ts` | Only for a game that shows the Nanoterra character ("The player's character") |

And it sets one flag: `SUPPORT_JIT` (below).

**Copy each file without its `.meta` file.** A `.meta` file holds the editor's id of a file or a folder. The editor
makes a missing one at the next build: we saw it make `NanoPage.ts.meta`, `NanoBody.ts.meta`, `NanoPaint.mtl.meta`
and `resources.meta` in a project that got the files alone, and the game ran. Nothing in a game of your own names
the starter's ids, so a copied `.meta` file brings nothing. Never write an id by hand. After the build, commit the
new `.meta` files with the files.

**The `resources` folder.** The engine loads a file by its name (`resources.load('NanoPaint', Material, …)`) only
from a folder named `resources` at the top of `assets`: that folder is the engine's `resources` bundle. A new folder
needs nothing more than its name. At the next build the editor wrote `assets/resources.meta` with
`"isBundle": true` and `"bundleName": "resources"` itself, the build had `assets/resources` beside `assets/main`, and
the game loaded the material. A material that a scene or a component's slot names needs no `resources` folder.

**A game whose component is in the scene** (a game made in the editor) does not start as the starter's game does.
The starter loads `NanoPaint` first and adds its component in the answer, so its `onLoad` has the material. A
component that is in the scene runs `onLoad` and `start` before `resources.load` answers. Four things follow; lab
runs with a game made in the editor did each of them, and the game ran:

- **Build no hat and no `NanoBody` before `resources.load` answers.** Keep the hat's word and colour from the page's
  line, and build the hat and the body in the answer. `NanoBody.make` needs the material, and the node of the game's
  character.
- **Where the reader goes.** `NanoPage.onChanged(…)` and the first `read(NanoPage.line)` come after the game has made
  its character: in `onLoad` in the starter, at the end of `start` in a game that makes its character there. The
  reader tells the `worn` line, so `<html data-game-worn>` then means that the character is there.
- **Which material paints what.** The game's own shapes keep the game's own material (a look's `body` colour goes
  into that one). Each shape of a hat gets a copy of `NanoPaint.mtl`, as `part` does in `StarterGame.ts`
  (`paint.copy(basePaint)`), and the `NanoBody` gets `NanoPaint.mtl` as its `paint`.
- **A game that remembers pressed keys forgets them when `sheet=1` comes.** A sheet takes the focus from the canvas,
  so the key-up never reaches the engine. Clear the pressed keys and a held touch in the reader, and take no key-down
  and no touch-start while the sheet is open. The starter's game remembers no key (`update` clears its one wish to
  hop while a sheet is open).

**Do not copy** `assets/scripts/StarterGame.ts` (the example game: read `onLoad`, `read`, `buildHat`, `part` and
`showBody`, and write the same in the game's own script), the scene, `package.json`, `tsconfig.json` or the files in
`settings` (the next paragraph has the one flag). The starter's `engine.json` lists only the engine's modules that the
starter's game uses: a game with that list loses its physics, its sound and its 2D parts.

**`SUPPORT_JIT` off.** The page's security policy stops an engine that makes functions from text (`LEARNED.md`), and
this flag is what stops the engine from doing it. It is in the project's `settings/v2/packages/engine.json`, inside
the config that `globalConfigKey` names (`defaultConfig`): add `"flags": { "SUPPORT_JIT": false }` there, and keep
every other line of the file. A project whose file holds only its version line gets this whole file, with its own
`__version__` line kept:

```json
{
  "__version__": "1.0.12",
  "modules": {
    "configs": {
      "defaultConfig": {
        "name": "Default Config",
        "flags": {
          "SUPPORT_JIT": false
        }
      }
    },
    "globalConfigKey": "defaultConfig"
  }
}
```

At the next build the editor wrote its own list of the engine's modules into that file (`includeModules`, 31 names,
and `cache`) and kept the flag, and the game ran under the policy with no `EvalError`. A project with no `engine.json`
gets one at its first build (the editor writes the `settings` files then): make one build first, then add the part. `build-web.json`
turns the polyfills off, which the policy needs too.

**The `web` folder goes inside the Cocos Creator project, beside `assets`.** It finds the project itself
(`web/scripts/cocos-project.mjs`): the folder above it when that folder holds `assets` and `settings`, else
`../cocos` (the starter's own layout). `npm run game` then takes `<project>/build/web-mobile` and prints that folder,
and `test/page.test.ts` reads `<project>/assets`. Nothing in `web` needs a change for that. Two things that we saw
with `web` inside a project:

- The editor's build does not read it. A project with `web` and its `node_modules` inside (5,800 files) had its
  first build in 44 seconds (43 without `web`), and the log named no file of `web`.
- The project's `tsconfig.json` is the editor's, and it lists no files. So a plain `tsc -p <project>` also reads the
  `.ts` files of `web`, with the wrong settings: it printed 150 faults that are not faults. `build.ps1 -Check` reads
  `assets` only. And the three config files of `web` (`vite.config.ts`, `vite.admin.config.ts`, `vitest.config.ts`)
  name `web`'s own `tsconfig` file: without that line the web build read the project's `tsconfig.json`, and stopped
  with "Tsconfig not found … temp/tsconfig.cocos.json" in a copy of the project that had no `temp` folder.

**What `test/page.test.ts` asks of the game's scripts.** It does not run them. It reads every `.ts` file under
`assets` (any folder) as one text, and it looks for pieces of text. A quotation mark below is any of the three kinds:
`'`, `"` or `` ` ``.

1. Each of the eight words of the page's line and of the hats, as a whole text of its own between two quotation
   marks of one kind: `'body'`, `'hat'`, `'hatcolor'`, `'sheet'`, `'cap'`, `'beanie'`, `'crown'`, `'tophat'`
   (or `"body"`, and so on).
2. The `worn` line, as four pieces in this order: `worn body=` right after a quotation mark; then ` hat=`, then
   ` hatcolor=`, then ` sheet=`, each with its one space in front, and each right after a quotation mark or right
   after the `}` that ends a `${…}`. So a template string passes
   (`` `worn body=${a} hat=${b} hatcolor=${c} sheet=${d}` ``, or the starter's line in `read`, which leaves
   `hatcolor` out for no hat), and so does a line joined with `+`
   (`'worn body=' + a + ' hat=' + b + ' hatcolor=' + c + ' sheet=' + d`). A line built another way fails: from
   words with no space in front (`['worn', 'body=' + a].join(' ')`), or with the keys in another order.
3. The three names of the bridge: `nanoPage`, and `nano-game` and `nano-page` between quotation marks. The copied
   `NanoPage.ts` has them.

`NanoPage.ts` holds none of the pieces of 1 and 2 as the test wants them: the game's own script must. A game with no
bridge code fails all three. These cases only read the source for those
words: they guard no money, progress or account. When a worn look shows in your game, and the game waits while a sheet
is open, but one of these cases fails, delete that case ("Tests").

**What a build writes into a project.** `build.ps1` itself writes `build.log`, `build.out` and `build.err` in the
project's top folder. The editor writes the rest. We saw these in the starter's project, sent to the build computer
as git has it, after its first build:

- `build/web-mobile`: the build.
- `library` (427 files, 34 MB), `temp` (about 4 MB) and `profiles` (7 small files): the editor's work folders. It
  makes them again when they are gone. No `local` folder and no `native` folder came from a command line build.
- A `.meta` file beside each file and folder under `assets` that had none.
- `settings/v2/packages/engine.json`, written again: with the same words when it has its list of modules, and with
  the editor's own list added when it has none. The flag stays.

A project that the editor never opened also gets its other `settings` files, and `creator.version` and a `uuid` in
its `package.json`, at the first build. Keep `build`, `library`, `temp`, `profiles`, `local`, `native`, `build.log`,
`build.out` and `build.err` out of git (the editor's own `.gitignore` for a new project has `library`, `temp`,
`local`, `build` and `profiles`, with a `/` in front of each, and not the three files); commit the new `.meta` files
and `engine.json`. The `web` folder has
a `.gitignore` of its own for its files, the copy of the build (`web/public/game`) among them.

## The player's character

With `character: "nanoterra"` in `web/src/shared/game.ts`, the page builds the nano133 kit's character (the one a
player has on Nanoterra, or the kit's first body) and the game draws it. `web/src/client/body.ts` starts it in the
page; `NanoPage.ts` takes the bytes (`window.nanoPage.body` and `.pose`); `NanoBody.ts` draws them. With
`character: "own"` the page builds no body, and a `NanoBody` in the game never shows. `NanoBody.ts` imports
`./NanoPage`: keep the two files in one folder.

- **`NanoBody.make(parent, paint, height)`** makes a node `NanoBody` under `parent`, with a `MeshRenderer` that is off
  until the page gives a body, and two empty child nodes, `Head` and `Hand`. It answers the `NanoBody` component.
  - `paint`: a `Material` of the `builtin-standard` effect. The body is not drawn with it: `make` takes its effect
    (`paint.effectAsset`) and makes the body's own material from that, with the define `USE_VERTEX_COLOR`, because
    the body's colours are on its vertices. The starter gives `assets/resources/NanoPaint.mtl`, loaded by name
    (`resources.load`, in the last lines of `StarterGame.ts`). A material that a build does not hold has no shader
    (`LEARNED.md`).
  - `height`: the height that the kit's first body must have, in the units of `parent` (the node's own space, before
    that node's own scale). The script sizes the `NanoBody` node for it (`load`: the node's scale is `height` over the
    body's own height). The starter gives 2.17, the height of its own character; its `Character` node has a scale
    of 1, so that is the height on the screen too. For a character node with a scale, divide: a lab run gave 1.45 for
    a node of scale 1.5 and a height of 2.175 in the world.
- **`onShown`** (and **`shown`**): `onShown` is one function that the game sets
  (`body.onShown = (shown) => …`). `NanoBody` calls it with `true` when the page's body comes on the screen, and
  with `false` when a later body is refused. Before the first body `shown` is `false` and no call comes: show the
  game's own character until `true`. The body also tells the page (`body ok=1 toon=<vertices> ink=0 bones=<count>`,
  or `body ok=0 toon=0 ink=0 bones=0`), and the page keeps the newest on `<html data-game-body>`.
- **`moves(speed, inAir, speedUp)`**: call it each frame. The speed over the ground and the speed upward, in the
  same units as `height` a second (the units of `parent`, before its own scale: a speed in the world divided by that
  node's scale), and whether the character is in the air. They go to the page, for the kit's walk. A game with no
  jump gives `false` and `0`.
- **`head`**: a node at the middle of the head, with the head's turn and size. A hat hangs on it.
- **`hand`**: a node at the right hand's grip. It moves only when `body.ts` asks for the frame
  (`frames: ["hand"]` in `startBody`); the starter does not, so there it stays at the `NanoBody` node's own place.
- **Which way it faces.** The kit's character faces +z of the `NanoBody` node. The starter's own character faces +z
  too (its eyes are at z = 0.45 of its head), so `StarterGame.ts` turns nothing. Turn the `NanoBody` node for a
  character that faces another way.
- **How the game's own character hides.** `showBody` in `StarterGame.ts` turns off the `MeshRenderer` of each part of
  the own character (`ownParts`, a list made before the hat and the `NanoBody` exist). It does not turn off the
  character's node: the `NanoBody` node is a child of that node, and so is the hat.
- **The hat's size.** The starter's hats are made for a head that is a ball of size 1. The kit's head is 0.84 wide.
  `head` grows with the body's height (`NanoBody` sizes its whole node), so 0.84 is right at any height. `showBody`
  moves the hat's root under `head` with no offset and no turn, at size 0.84, and puts it back under the game's own
  head at size 1 when the body goes.
- **`head` in `body.ts`.** The kit puts the head's frame at the top of the head by default (`lift`, 0.3). The starter
  gives `head: { lift: 0 }`: the middle of the head, because its hats are made round the middle. The kit also takes
  `head: { scale: ... }`, which makes the frame larger; the starter does not use it, and sizes the hat in
  `showBody`. `ink: false` is there because the game's one material draws no ink line. A change in `body.ts` needs
  the web side's build only, not a Cocos Creator build.
- **One line is a fix.** `load` in `NanoBody.ts` turns the renderer on before it gives it the mesh. Never change that
  order: without it the first body does not show (`LEARNED.md`).

A body is a drawing and nothing more. Keep the collider, the speed and every rule the same for every body. Each
frame the script moves every vertex of the body by its two bones, on the processor; the limits are 96 bones and
90,000 vertices. The kit's first body has 10,596 vertices and 28 bones.

## Never change

- **The money path.** `web/src/worker` sets up the kit's shop on this game's tables. The server decides every price
  and what a player owns. Never let a line of the bridge, or anything from the page, say that something is paid.
- **A look changes how the character looks, and nothing else.** Anyone can type the page's line in the console.
- **Test mode.** `TEST_MODE` is `"on"` and `RECEIVE_ADDRESS` is an example address until the creator sets their own.
  Never turn test mode off for them, and never put an address in that they did not give you.
- **No seed, no secret words, no private key**, in any file or any chat. The game needs none. The two values named
  `seed` in `web/test/scheme.test.ts` are not one: they are the fixed test vectors of the passkey scheme, the same in
  the public starter (`web/README.md`, "Put it online").
- **The Nanoterra secret.** "Connect my game" keeps it in D1 (`meta`, row `nanoterra-pair`); set by hand it is a Cloudflare
  secret. Never print, show or copy it, and never log `env` after `withNanoterraPair`. That call comes before anything
  reads the two settings (`web/src/worker/index.ts`): keep it so.
- **The money, sign-in, wallet-key and saved-data tests** ("Tests", below). Never delete or weaken one to make a change
  pass.
- **`"flags": { "SUPPORT_JIT": false }`** in `cocos/settings/v2/packages/engine.json`, and `polyfills` off in
  `cocos/build-web.json`. Without them the engine makes functions from text, and the page stops with an `EvalError`
  under the security policy (`LEARNED.md`).
- **The security policy has no `'unsafe-eval'` and no `'unsafe-inline'`** (`web/src/shared/security.ts`). Never add
  one to make an error go away: find what makes the function or the inline block. `'wasm-unsafe-eval'` is there
  already, for a game that turns on the engine's physics or Spine (they are WebAssembly).
- **`cocos/assets/resources/NanoPaint.mtl`.** A build holds only the shader effects that an asset names. Without this
  file a material made in code has no shader, and the game stops with an error.

## Tests

Write a test only when a fault can lose money, lose a player's progress, or open an account. A look, a layout, words,
a sound or a new feature gets no test: play the game and look.

- Before a push or a deploy: `npm run check` in `web/`, then play the path that you changed, one time.
- Add no gate and no browser test script. At most, keep one short script that plays the game.
- After a change to money, sign-in or saved data, one fresh reviewer (a person, or an assistant that did not write the
  change) reads the diff.
- Never delete or weaken a money, sign-in, wallet-key or saved-data test to make a change pass. That holds for a test
  that you add, and for these in `web/test` (with `helpers.ts` and `wallet.ts`):
  - all of `kit.test.ts`, `api.test.ts` and `admin.test.ts` (payments, late payments, owned looks, sessions, and who
    opens `/admin`);
  - all of `purchases.test.ts` (a payment is found after the buyer closed the page; a new migration keeps every
    purchase);
  - all of `nanoterra.test.ts` (Sign in from Nanoterra) and `scheme.test.ts` (the address that a passkey gives; write
    new vectors only when you put your own domain in the scheme, once, before the first passkey);
  - in `page.test.ts`, the cases on the security policy, the security headers and the `/admin` page;
  - in `listing.test.ts`, the cases on the security headers, the creator's address and test mode.
- A change that breaks a test that guards none of the three: delete that test, do not repair it. The other cases of
  `page.test.ts` and `listing.test.ts` (game files, the line of state, the pictures) are of this kind.

## Before you say that it works

Run `npm run check` in `web/`. Then play the path that you changed in a browser, one time, at a phone's size first.
When the change reaches them, see that the keys "Shop" and "Sign in" show, that "Shop" opens the looks, and that a look
with a Wear key changes the character. Look at a tablet's and a desktop's size only when you changed the layout.
`<html data-game-worn>` holds what the game says that it shows, and `<html data-game-body>` holds
whether the game took the page's body. Wait for `data-game-worn` before a picture: `data-game-there` comes while a
game made in the editor still shows the Cocos splash screen (`web/README.md`, "For a browser that a program
drives"). `web/README.md`, "Try a look on this computer", makes a test player. A hat
that no look of `looks.json` uses still needs a look: type the page's line in the browser's console, as the same
part of `web/README.md` shows. Look at a picture of the first screen too, before any look is worn: `"ok":1` alone
does not prove that the body shows (`LEARNED.md`).

The page's keys ("Test mode", "Shop", "Sign in") sit at the top right, over the game. **Check that they cover none
of the game's own words** (a score, a clock), at a phone's width (390) and at a desktop's. A game that draws words
in the top right corner, or across the top of a narrow screen, must move them in its scripts: that needs a Cocos
Creator build, so look before the build. The keys reach 58 page pixels down (`web/src/client/style.css`: 10 from the
top, and 48 tall): start the game's words 70 page pixels down or more. For a signed-in player the third key shows
the address and is wider: at a phone's width the keys then go from the left edge to 10 pixels from the right one
(for a visitor they start at 103 of 390), so move the words at the top left too. The engine does not count page
pixels:

- The words of a 2D canvas (`Label`) are in the canvas's own units. `view.getVisibleSize()` is the screen in those
  units: 1280 × 2770 on a page of 390 × 844 with the default design size (1280 × 720). So 70 page pixels are
  `70 * view.getVisibleSize().height / window.innerHeight` units: 230 there.
- `screen.windowSize` is in the engine's screen pixels: the page's pixels times `screen.devicePixelRatio`. That
  number is the browser's pixel ratio, but 2 at most: on a phone with a ratio of 3 it said 2, and the window was
  780 × 1688.

The starter's hats (`buildHat` in `StarterGame.ts`) are made for a character whose face is at +z: the cap's brim is
at z = 0.5. Turn them for a character that faces another way.

**The engine hears a key only while its canvas has the focus** (`input.on(Input.EventType.KEY_DOWN, …)`; the canvas
is `#GameCanvas`, with a `tabindex`). A page gives the canvas no focus at the start, so the keys do nothing until a
click on the game. And a sheet of the page takes the focus; when it closes, the page gives the focus to the key that
opened it, and the space bar then presses that key: the Shop opens again. So a game with keys does what
`StarterGame.ts` does: `game.canvas?.focus()` at its start, and again a moment after it reads `sheet=0`
(`setTimeout(() => game.canvas?.focus(), 0)`: the same call in the reader itself comes too early, because the page
moves the focus after it). Check it with the keyboard alone: load the page, press the game's key with no click;
open the Shop, close it, press the key again.

Say what you checked and what you did not. This starter was checked in headless Chrome at four screen sizes, and its
controller with a stand-in in Chrome and in Playwright's WebKit. It was not checked on a real phone, with a real
controller, in Safari itself, or with a real payment: do not tell the creator that those work.
