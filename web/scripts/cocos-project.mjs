// Where the Cocos Creator project is, seen from this folder (the commands and the tests run here).
//
//   a game of your own    web is inside the project, beside assets            ->  ..
//   the starter           web is beside the project, which is the folder cocos ->  ../cocos
//
// One rule, for every file of this folder that reads the project: put-game.mjs and test/page.test.ts.

import { existsSync } from "node:fs";

export const cocosProject = () => (existsSync("../assets") && existsSync("../settings") ? ".." : "../cocos");
