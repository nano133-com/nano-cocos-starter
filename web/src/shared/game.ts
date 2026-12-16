// The game's public words.

export const GAME = {
  name: "Cocos Starter",
  line: "Hop on a small island. Wear a new look.",
  // What the listing file (/nano-game.json) says about the game: Nanoterra's "Launch my game" reads it.
  creator: { name: "Your name" },
  // The two pictures of the listing, in public/art (a wide one and a tall one).
  art: { wide: "/art/wide.jpg", tall: "/art/tall.jpg" },
  // "nanoterra": the player's body is the nano133 kit's character, built in the page and drawn by the engine
  // (NanoBody.ts). "own": the game's own body, and a look gives it a colour and a hat (the line of state,
  // src/shared/looks.ts). The admin's Game tab shows this word.
  character: "nanoterra" as "nanoterra" | "own",
  multiplayer: false,
  regions: ["Global"],
  ages: "18+",
} as const;
