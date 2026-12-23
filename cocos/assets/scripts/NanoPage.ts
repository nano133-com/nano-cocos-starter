// The game's half of the bridge between a Cocos Creator web game and its page.
//
// The page's half is the nano133 kit's: "@nano133/nanoterra/engine". One line each way, never a command:
//
//   The page to the game: ONE line of state, window.nanoPage.set("body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0").
//     The newest line wins. A game script hears it at once (NanoPage.onChanged).
//   The page may also give a body to draw (the kit's character; NanoBody.ts).
//   The page reads a game controller, with the kit's `listenPad`, and the game asks it (NanoPage.padDown, padStick).
//   The game to the page: a line too, a name and then words of key=value, as "worn body=ff8a3d hat=cap sheet=0".
//     Each one arrives in the page as a 'nano-game' window event (NanoPage.tell).
//
// A Cocos Creator game script is TypeScript in the same page, so this file needs no second language. The kit still
// stays out of the game: the page runs the shop, the sign-in and the pay sheet, and the game holds no key. A player
// can type any line into the browser's console, so no word may change a rule, a score or a speed, and no line alone
// may give a sale or a prize.

import { Color } from 'cc';

type Heard = (line: string) => void;

/** The page's controller: the part of the kit's `Pad` that a game needs in play. */
type PagePad = {
    down(button: string | readonly string[]): boolean;
    stick(side: 'left' | 'right'): { readonly x: number; readonly y: number };
};

/** The page's side of the game, as the kit looks for it on `window`. */
type PageHooks = {
    set: (state: unknown) => void;
    bodyLimit: number;
    poseLimit: number;
    body: (bytes: unknown) => boolean;
    pose: (numbers: unknown) => void;
    motion: () => number[];
    /** Set by the page (web/src/client/main.ts). */
    pad: PagePad | null;
};

/** The most bytes of a body, and the most numbers of a pose: 96 bones and 4 frames, 12 numbers each, after the count. */
const BODY_LIMIT = 4 * 1024 * 1024;
const POSE_LIMIT = 1 + 100 * 12;

/**
 * The body from the page: the kit's character ("@nano133/nanoterra/engine/body" says how). The page gives the shapes
 * once (`bytes`; none: the game shows its own body again) and the pose each frame; the game gives its motion.
 * NanoBody.ts reads this. A body is a drawing and nothing more.
 */
export const bodyState = {
    bytes: new Uint8Array(0),
    version: 0,
    pose: new Float32Array(POSE_LIMIT),
    poseCount: 0,
    /** The speed over the ground in the body's own metres a second, in the air (1) or not, the speed upward. */
    motion: [0, 0, 0],
};

/** Printable ASCII, 255 characters at most: the kit's limits for a line of state (STATE_LIMIT). */
const STATE_LIMIT = 255;
/** The most characters of a line that the game tells the page (the kit's TOLD_LIMIT). */
const TOLD_LIMIT = 200;

let line = '';
let page: PageHooks | null = null;
const listeners: Heard[] = [];
let started = false;

/** Puts window.nanoPage on the page and says so ('nano-page'): the kit's tellGame() waits for this event. */
function start(): void {
    if (started || typeof window === 'undefined') return;
    started = true;
    const hooks: PageHooks = {
        set(state: unknown) {
            const next = String(state).slice(0, STATE_LIMIT).replace(/[^\x20-\x7e]/g, '?');
            if (next === line) return;
            line = next;
            for (const heard of listeners.slice()) heard(line);
        },
        bodyLimit: BODY_LIMIT,
        poseLimit: POSE_LIMIT,
        body(bytes: unknown) {
            if (!(bytes instanceof Uint8Array) || bytes.length > BODY_LIMIT) return false;
            bodyState.bytes = bytes.slice();
            bodyState.version++;
            return true;
        },
        pose(numbers: unknown) {
            if (!(numbers instanceof Float32Array) || numbers.length > POSE_LIMIT) return;
            bodyState.pose.set(numbers);
            bodyState.poseCount = numbers.length;
        },
        motion: () => bodyState.motion,
        pad: null,
    };
    page = hooks;
    (window as unknown as { nanoPage: PageHooks }).nanoPage = hooks;
    window.dispatchEvent(new Event('nano-page'));
}

export const NanoPage = {
    /** The newest line of the page ("" before the page said one). */
    get line(): string {
        return line;
    },

    /** Calls `heard` each time the page's line changes. The answer stops the listening. */
    onChanged(heard: Heard): () => void {
        start();
        listeners.push(heard);
        return () => {
            const at = listeners.indexOf(heard);
            if (at >= 0) listeners.splice(at, 1);
        };
    },

    /** Tells the page one line: a name, then words of key=value. */
    tell(told: string): void {
        if (typeof window === 'undefined') return;
        window.dispatchEvent(new CustomEvent('nano-game', { detail: told.slice(0, TOLD_LIMIT) }));
    },

    /**
     * True while the player holds a controller's button. Ask it in `update`. The names are the kit's, by place: 'South' (A, Cross),
     * 'East' (B, Circle), 'West', 'North', 'LeftShoulder', 'RightTrigger', 'DpadUp' and the others. 'Start' is the page's: it opens
     * the keys. It is false with no controller, and while a sheet of the page is open; a button that is held when a sheet closes
     * counts after it goes up. The game needs no check of its own.
     */
    padDown(button: string | readonly string[]): boolean {
        return page?.pad?.down(button) ?? false;
    },

    /** A controller's stick: x and y from -1 to 1, y is 1 when it points DOWN. 0 with no controller and while a sheet is open. */
    padStick(side: 'left' | 'right'): { readonly x: number; readonly y: number } {
        return page?.pad?.stick(side) ?? { x: 0, y: 0 };
    },

    /** The word of a key in a line: word("body=ff8a3d hat=cap", "hat") is "cap". None: "". */
    word(from: string, key: string): string {
        for (const part of from.split(' ')) {
            if (part.startsWith(key + '=')) return part.slice(key.length + 1);
        }
        return '';
    },

    /** True only for a word that is exactly "1", as "sheet=1". */
    flag(from: string, key: string): boolean {
        return NanoPage.word(from, key) === '1';
    },

    /** A word that is a colour of six hex digits, as "body=ff8a3d". Anything else: null. */
    color(from: string, key: string): Color | null {
        const hex = NanoPage.word(from, key);
        if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
        const n = parseInt(hex, 16);
        return new Color((n >> 16) & 255, (n >> 8) & 255, n & 255, 255);
    },

    /** A colour as six hex digits in lower case with no "#". */
    hex(c: Color): string {
        return ((1 << 24) | (c.r << 16) | (c.g << 8) | c.b).toString(16).slice(1);
    },
};

start();
