// Copies a Cocos Creator web build into the site's files (public/game), where the Worker serves it from.
//
//   npm run game                       # from the Cocos Creator project's build/web-mobile
//   npm run game -- --from <folder>    # from another folder
//
// The Cocos Creator project is the folder above this one when that folder holds assets and settings (a game of your
// own, with web inside the project), and ../cocos when it does not (the starter): cocos-project.mjs.
//
// The folder is the one that the engine's "web-mobile" (or "web-desktop") build writes: index.html at its top, and
// cocos-js/ beside it. Run `npm run build` (or `npm run up`, or `npm run deploy`) after it: the build copies public/
// into dist/client.

import { cp, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { cocosProject } from "./cocos-project.mjs";

const at = process.argv.indexOf("--from");
const from = at > 0 && process.argv[at + 1] ? process.argv[at + 1] : `${cocosProject()}/build/web-mobile`;
const to = "public/game";

await stat(join(from, "index.html")).catch(() => {
  throw new Error(`${from} has no index.html: make the Cocos Creator build first (build.ps1), or give the folder of the engine's web build with --from`);
});
await stat(join(from, "cocos-js")).catch(() => {
  throw new Error(`${from} has no cocos-js folder: it is not a Cocos Creator web build`);
});

await rm(to, { recursive: true, force: true });
let bytes = 0;
let count = 0;
await cp(from, to, {
  recursive: true,
  filter: async (source) => {
    if (source.endsWith(".DS_Store")) return false;
    const s = await stat(source);
    if (s.isFile()) {
      // One file of a Worker's static files may be 25 MiB at most.
      if (s.size > 25 * 1024 * 1024) throw new Error(`${source} is ${(s.size / 1048576).toFixed(1)} MiB: one file may be 25 MiB at most. Make the asset smaller, or put it in a bundle of its own.`);
      bytes += s.size;
      count += 1;
    }
    return true;
  },
});
console.log(`${count} files, ${(bytes / 1e6).toFixed(1)} MB, from ${from} in ${to}`);
