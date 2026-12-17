# What went wrong, and each fix

Each line is a fault that we met while we built this starter (Cocos Creator 3.8.8, December 2026), with its cause and
its fix. Read it before a change to the page, the bridge or the build.

## The page and the game

| What we saw | Cause | Fix |
|---|---|---|
| The engine stops when the page loads: "EvalError: Evaluating a string as JavaScript violates … 'unsafe-eval'". | A web build has the engine's constant `SUPPORT_JIT` on. The engine then makes functions from text (in its component scheduler, its deserializer and `instantiate`). The page's security policy refuses that, and it must. | `"flags": { "SUPPORT_JIT": false }` in `cocos/settings/v2/packages/engine.json`. The second place was the polyfill bundle: `"polyfills": { "asyncFunctions": false, "coreJs": false }` in `cocos/build-web.json`. The policy keeps no `'unsafe-eval'`. |
| The game stops at its first shape: "Cannot read properties of undefined (reading 'localSetLayout')". | The material was made in code from the effect's name alone (`builtin-standard`). A build holds only the shader effects that an asset names. | A material asset that names the effect, `cocos/assets/resources/NanoPaint.mtl`. The game loads it by name and copies it for each shape (`StarterGame.ts`). |
| The browser refuses an inline event handler on the canvas. | The engine's page has `oncontextmenu="…"` on its canvas. The policy allows no inline handler. | The Worker removes the attribute as the page goes out (`web/src/worker/game.ts`), and the shop's script adds a listener that does the same thing (`web/src/client/main.ts`). |
| The player's Nanoterra character does not show at the start; it shows after the player wears another look. The game says "body ok=1" all the time. | `NanoBody.ts` gave the mesh to a `MeshRenderer` that was off, and turned it on after. The engine then made no model for the first mesh. | Turn the renderer on before it gets the mesh (`load` in `NanoBody.ts`). Look at a picture of the first screen: the game's line alone does not show this fault. |
| On an upright phone the island does not fit across the screen. | The camera's field of view is the vertical one. A narrow screen then shows a narrow piece of the scene. | `fitCamera` in `StarterGame.ts` opens the view wider on a narrow screen, to 80 degrees at most. |
| A 404 for `/favicon.ico` in the console. | The engine's page names no icon. | None: it is not a fault. The starter has no page template of its own. |
| (Not seen here: the web side had the fix already.) The keys "Shop" and "Sign in" can show before the game does. | The shop's script is ready before the engine's first frame. | The keys show when the game's half of the bridge is on the page (`whenGameIsThere` sets `<html data-game-there>`; `web/src/client/style.css`). |

## The build

| What we saw | Cause | Fix |
|---|---|---|
| A good build looks like a failed one to a script: its exit code is not 0. | Cocos Creator ends a good command line build with exit code 36. 32 means bad parameters, and 34 means a build error. | Compare the exit code with 36. The log's last line of a good build is "build Task (web-mobile) Finished". |
| A PowerShell script printed an empty exit code for the build. | `Start-Process -PassThru` loses the exit code when the process's handle is not read before the wait. | Read the process's `Handle` first, then wait, then read `ExitCode`. |
| The build warns that `debug ("false")` is text, and that `mainBundleCompressionType` falls back. | Settings given as text in the command (`"platform=web-mobile;debug=false"`) are all read as text. | A JSON file with `configPath=` gives values with their types (`cocos/build-web.json`). |
| The build's error output has "GPU process exited unexpectedly" one time. | Not known. | None: the build went on and was good. |
| The build's engine folder (`cocos-js`) is 5.0 MB, with WebAssembly for physics and Spine that the game never uses. | With no setting, a build holds every module of the engine. | `includeModules` in `cocos/settings/v2/packages/engine.json`: `base`, `gfx-webgl`, `gfx-webgl2`, `3d`, `primitive`, `custom-pipeline`. The engine is then one file of 1.27 MB, and the build has no WebAssembly. |
| The unpacked editor had 44 files too few (among them system DLLs), and the unpack ended with exit code 1. | `tar.exe` of Windows did not write those files of the editor's zip ("Can't create …"). The reason is not known. | Unpack the zip with .NET (`System.IO.Compression.ZipFile`), and compare each entry's size with the file on the disk. |
| A new script or folder has no `.meta` file. | The editor makes the `.meta` files, and it makes them at the next build too. | Run the build, then save the new `.meta` files in the history with the scripts. |

## Cloudflare

| What we saw | Cause | Fix |
|---|---|---|
| A game made in the editor shows nothing: every picture and model answers 404. The starter's own game was not hit, because it has no imported file. | An imported picture or model has "@" in its file name (`…@6c48a.png`). Cloudflare's static files answer a plain "@" with a redirect (307) to "%40", and the Worker took that for "not found". | The Worker asks for the file with each part of its name encoded (`serveGame` in `web/src/worker/game.ts`). A test holds it. Found with the editor's template `hello-3d-world`. |
| One file of the game answered 404 one time in the first seconds after a deploy, then 200. | Not known. It did not come back. | Wait, then load again. |
| (Not seen: kept from happening.) The deploy ends with a red error about cron triggers (code 10072). | The Workers Free plan gives an account 5 timed jobs. | `"crons": []` in `web/wrangler.jsonc`; payments are found while the pay screen is open, and by "Check payments" in the admin. |

## Not checked

A real phone, Safari or another WebKit browser, a real payment, and a build on macOS. The checks ran in headless
Chrome 159 at four screen sizes (phone upright and on its side, iPad, desktop).
