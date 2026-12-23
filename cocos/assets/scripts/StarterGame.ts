// The example game: one character on a small island. A tap, a click, the space bar or A on a game controller makes it hop.
// It is here to show a bought look on a character: the page's line of state gives the body's colour and the hat
// (NanoPage.onChanged), and the game says back what it shows (the "worn" line). When the page gives a body (the
// nano133 kit's character: the one a player has on Nanoterra), the game draws that in place of its own (NanoBody.ts).
// Change or replace all of it.
//
// The scene file is empty: this script makes the camera, the light and every shape, so that the whole game can be
// read in one file. A game made in the editor keeps its own scene and takes only read() from here.

import { _decorator, Camera, Color, Component, director, Director, DirectionalLight, EventKeyboard, game, input, Input, KeyCode, Material, Mesh, MeshRenderer, Node, primitives, resources, screen, utils, Vec3 } from 'cc';
import { NanoBody } from './NanoBody';
import { NanoPage } from './NanoPage';

const { ccclass } = _decorator;

// The four hat words of the kit's looks ("none" for no hat). The game leaves out a word that it does not know.
const HATS = ['cap', 'beanie', 'crown', 'tophat'];

// One mesh for each shape, made once. The sizes are plain: a ball and a box 1 wide, a post and a pill 2 tall and 1 wide.
const meshes: Record<string, Mesh> = {};
function mesh(shape: 'ball' | 'box' | 'post' | 'pill'): Mesh {
    if (!meshes[shape]) {
        const geometry =
            shape === 'ball' ? primitives.sphere(0.5, { segments: 24 })
            : shape === 'box' ? primitives.box()
            : shape === 'post' ? primitives.cylinder(0.5, 0.5, 2, { radialSegments: 28 })
            : primitives.capsule(0.5, 0.5, 2);
        meshes[shape] = utils.MeshUtils.createMesh(geometry);
    }
    return meshes[shape];
}

// The paint of every shape: assets/resources/NanoPaint.mtl. A build holds only the effects that an asset names,
// so a material made in code from 'builtin-standard' alone has no shader there.
let basePaint: Material | null = null;

@ccclass('StarterGame')
export class StarterGame extends Component {
    private character!: Node;
    private head!: Node;
    private hatRoot!: Node;
    private bodyPaint!: Material;
    private ownParts: MeshRenderer[] = [];
    private nanoBody!: NanoBody;
    private body = new Color(0x4a, 0xa8, 0xff, 255);
    private hatColor = new Color(255, 255, 255, 255);
    private hat = 'none';
    private sheet = false;
    private hop = 0;
    private hopSpeed = 0;
    private wantsHop = false;
    private padWas = false;
    private clock = 0;
    private stop: (() => void) | null = null;
    private camera!: Camera;
    private aspect = 0;

    onLoad(): void {
        const scene = this.node.scene;

        const cameraNode = new Node('Camera');
        scene.addChild(cameraNode);
        cameraNode.setPosition(0, 2.0, 6.2);
        cameraNode.lookAt(new Vec3(0, 1.25, 0));
        const camera = (this.camera = cameraNode.addComponent(Camera));
        camera.fov = 45;
        camera.near = 0.1;
        camera.far = 100;
        camera.clearFlags = Camera.ClearFlag.SOLID_COLOR;
        camera.clearColor = new Color(0x9c, 0xd3, 0xf5, 255);

        const sun = new Node('Sun');
        scene.addChild(sun);
        sun.setRotationFromEuler(-50, 35, 0);
        sun.addComponent(DirectionalLight);

        this.part('post', scene, new Vec3(0, -0.15, 0), new Vec3(7, 0.15, 7), new Color(0x6f, 0xbf, 0x73, 255));

        this.character = new Node('Character');
        scene.addChild(this.character);
        this.bodyPaint = this.part('pill', this.character, new Vec3(0, 0.75, 0), new Vec3(0.8, 0.75, 0.8), this.body);
        this.head = new Node('Head');
        this.character.addChild(this.head);
        this.head.setPosition(0, 1.75, 0);
        this.head.setScale(0.84, 0.84, 0.84);
        this.part('ball', this.head, Vec3.ZERO, Vec3.ONE, new Color(0xff, 0xd9, 0xb3, 255));
        // The character looks at the camera: its face is on +z.
        for (const x of [-0.2, 0.2]) this.part('ball', this.head, new Vec3(x, 0.08, 0.45), new Vec3(0.14, 0.14, 0.14), new Color(0x22, 0x24, 0x2e, 255));
        this.ownParts = this.character.getComponentsInChildren(MeshRenderer);
        this.hatRoot = new Node('Hat');
        this.head.addChild(this.hatRoot);
        // The page's body, as tall as the game's own. The kit's character faces +z, as this game's does.
        this.nanoBody = NanoBody.make(this.character, basePaint!, 2.17);
        this.nanoBody.onShown = (shown) => this.showBody(shown);

        input.on(Input.EventType.TOUCH_START, this.press, this);
        input.on(Input.EventType.KEY_DOWN, this.key, this);
        this.stop = NanoPage.onChanged((line) => this.read(line));
        this.read(NanoPage.line);
        // The engine hears a key only while its canvas has the focus, and a page gives it none at the start.
        game.canvas?.focus();
    }

    onDestroy(): void {
        input.off(Input.EventType.TOUCH_START, this.press, this);
        input.off(Input.EventType.KEY_DOWN, this.key, this);
        this.stop?.();
    }

    private press(): void {
        this.wantsHop = true;
    }

    private key(event: EventKeyboard): void {
        if (event.keyCode === KeyCode.SPACE) this.wantsHop = true;
    }

    /** Reads the page's line: the look, and whether a sheet of the page is open. */
    private read(line: string): void {
        const body = NanoPage.color(line, 'body');
        if (body) this.body = body;
        const word = NanoPage.word(line, 'hat');
        if (word === 'none' || HATS.indexOf(word) >= 0) this.hat = word;
        this.hatColor = NanoPage.color(line, 'hatcolor') ?? new Color(255, 255, 255, 255);
        const sheet = NanoPage.flag(line, 'sheet');
        // A sheet of the page took the focus. When it closes, the page gives the focus to its own key, after this
        // call: so the canvas takes it a moment later, and the space bar hops again.
        if (this.sheet && !sheet) setTimeout(() => game.canvas?.focus(), 0);
        this.sheet = sheet;

        this.bodyPaint.setProperty('mainColor', this.body);
        this.buildHat();
        // What the game shows now, in the words of the page's line. The page and the tests read it.
        NanoPage.tell(`worn body=${NanoPage.hex(this.body)} hat=${this.hat}${this.hat === 'none' ? '' : ` hatcolor=${NanoPage.hex(this.hatColor)}`} sheet=${this.sheet ? 1 : 0}`);
    }

    private buildHat(): void {
        this.hatRoot.destroyAllChildren();
        const c = this.hatColor;
        const white = new Color(255, 255, 255, 255);
        // Places are in the head's own space: the head is a ball of size 1, its top is at y = 0.5.
        switch (this.hat) {
            case 'cap':
                this.part('ball', this.hatRoot, new Vec3(0, 0.3, 0), new Vec3(1.04, 0.6, 1.04), c);
                this.part('post', this.hatRoot, new Vec3(0, 0.32, 0.5), new Vec3(0.7, 0.025, 0.6), c);
                break;
            case 'beanie':
                this.part('ball', this.hatRoot, new Vec3(0, 0.26, 0), new Vec3(1.06, 0.8, 1.06), c);
                this.part('ball', this.hatRoot, new Vec3(0, 0.72, 0), new Vec3(0.22, 0.22, 0.22), white);
                break;
            case 'crown':
                this.part('post', this.hatRoot, new Vec3(0, 0.5, 0), new Vec3(0.8, 0.09, 0.8), c);
                for (let i = 0; i < 6; i++) {
                    const a = (i * Math.PI) / 3;
                    this.part('box', this.hatRoot, new Vec3(Math.sin(a) * 0.36, 0.68, Math.cos(a) * 0.36), new Vec3(0.1, 0.2, 0.1), c);
                }
                break;
            case 'tophat':
                this.part('post', this.hatRoot, new Vec3(0, 0.44, 0), new Vec3(1.2, 0.02, 1.2), c);
                this.part('post', this.hatRoot, new Vec3(0, 0.76, 0), new Vec3(0.74, 0.32, 0.74), c);
                break;
        }
    }

    /** The page's body shows, or the game's own does. The hat hangs on the head that shows. Only the drawing changes. */
    private showBody(shown: boolean): void {
        for (const part of this.ownParts) part.enabled = !shown;
        // The page gives the middle of the kit's head, which is 0.84 wide: the hats are made for a ball of size 1.
        this.hatRoot.setParent(shown ? this.nanoBody.head : this.head);
        this.hatRoot.setPosition(0, 0, 0);
        const size = shown ? 0.84 : 1;
        this.hatRoot.setScale(size, size, size);
    }

    /** One shape with its own paint. The answer is the paint, so that its colour can change later. */
    private part(shape: 'ball' | 'box' | 'post' | 'pill', parent: Node, place: Readonly<Vec3>, size: Readonly<Vec3>, color: Color): Material {
        const node = new Node(shape);
        parent.addChild(node);
        node.setPosition(place);
        node.setScale(size);
        const paint = new Material();
        paint.copy(basePaint!);
        paint.setProperty('mainColor', color);
        const renderer = node.addComponent(MeshRenderer);
        renderer.mesh = mesh(shape);
        renderer.setSharedMaterial(paint, 0);
        return paint;
    }

    /** On an upright phone the view is narrow: the camera opens wider, so that the island still fits across the screen. */
    private fitCamera(): void {
        const size = screen.windowSize;
        const aspect = size.width / Math.max(1, size.height);
        if (aspect === this.aspect) return;
        this.aspect = aspect;
        const across = Math.tan((30 * Math.PI) / 180) / aspect;
        this.camera.fov = Math.max(45, Math.min(80, (2 * Math.atan(across) * 180) / Math.PI));
    }

    update(dt: number): void {
        this.fitCamera();
        // The game waits while a sheet of the page is open. It still hears the page, so "sheet=0" starts it again.
        if (this.sheet) {
            this.wantsHop = false;
            return;
        }
        this.clock += dt;
        // A controller's button is a hold: the hop comes when it goes down, once.
        const pad = NanoPage.padDown('South');
        if (pad && !this.padWas) this.wantsHop = true;
        this.padWas = pad;
        if (this.wantsHop && this.hop <= 0) this.hopSpeed = 5.5;
        this.wantsHop = false;
        this.hopSpeed -= 16 * dt;
        this.hop = Math.max(0, this.hop + this.hopSpeed * dt);
        if (this.hop <= 0) this.hopSpeed = 0;
        this.character.setPosition(0, this.hop, 0);
        this.nanoBody.moves(0, this.hop > 0, this.hopSpeed);
        this.character.setRotationFromEuler(0, Math.sin(this.clock * 0.8) * 28, 0);
    }
}

// The scene has no node of its own: the game adds itself when the first scene is on the screen.
director.once(Director.EVENT_AFTER_SCENE_LAUNCH, () => {
    resources.load('NanoPaint', Material, (err, paint) => {
        if (err) throw err;
        basePaint = paint;
        const node = new Node('StarterGame');
        director.getScene()!.addChild(node);
        node.addComponent(StarterGame);
    });
});
