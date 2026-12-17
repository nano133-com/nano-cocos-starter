// The player's body from the page: the nano133 kit's character (the one a player has on Nanoterra), built in the
// page with the kit's own code and drawn here. The page gives the shapes once and one matrix a bone each frame
// (the kit's "@nano133/nanoterra/engine/body" says how the bytes are laid out); this component moves each vertex
// by its two bones and draws.
//
//   const body = NanoBody.make(parent, paint, 2.17);  // 2.17: the height that the kit's first body must have, in the
//                                                     // units of `parent` (before that node's own scale)
//   body.onShown = (shown) => ...;                    // true: the page's body shows; false: show your own
//   body.moves(speed, inAir, speedUp);                // each frame, in the same units a second
//   body.head, body.hand                              // nodes that move with the head and the right hand
//
// A body is a drawing and nothing more: keep the collider, the speed and every rule the same for every body.
// The page's numbers are in the first engine's space (X forward, Y right, Z up, centimetres); here they become
// Cocos Creator's, which is also the kit's own (x to the character's left, y up, z forward, metres). The body
// faces +z.

import { _decorator, Component, Material, Mesh, MeshRenderer, Node, Quat, utils, Vec3 } from 'cc';
import { bodyState, NanoPage } from './NanoPage';

const { ccclass } = _decorator;

const MAGIC = 0x31444252; // 'RBD1'
const MAX_BONES = 96;
const MAX_VERTICES = 90000;
const FRAMES = 2;

// Cocos Creator's x, y, z are the page's -Y, Z, X.
const AXIS = [1, 2, 0];
const SIGN = [-1, 1, 1];

const pad = (n: number): number => (n + 3) & ~3;

@ccclass('NanoBody')
export class NanoBody extends Component {
    /** True while the page's body shows. */
    shown = false;
    onShown: ((shown: boolean) => void) | null = null;
    /** The middle of the head, with the head's turn and size (a hat or a band hangs on it). */
    head!: Node;
    /** The right hand's grip: a held thing stands along +y here. */
    hand!: Node;

    private paint!: Material;
    private height = 1.3;
    private seen = 0;
    private bones = 0;
    private count = 0;
    private mesh: Mesh | null = null;
    private drawn!: MeshRenderer;
    private restPlace = new Float32Array(0);
    private restNormal = new Float32Array(0);
    private place = new Float32Array(0);
    private normal = new Float32Array(0);
    private colors = new Float32Array(0);
    private bone = new Uint8Array(0);
    private weight = new Float32Array(0);
    private reach = 1;
    // A bone's matrix in this engine's space: nine numbers of the turn, three of the move.
    private turn = new Float32Array((MAX_BONES + FRAMES) * 9);
    private move = new Float32Array((MAX_BONES + FRAMES) * 3);

    /**
     * Makes the body under `parent`. `paint` is a material of the 'builtin-standard' effect: the body's own paint is made from its effect.
     * `height` is the height that the kit's first body must have, in the units of `parent` (before that node's own scale).
     */
    static make(parent: Node, paint: Material, height: number): NanoBody {
        const holder = new Node('NanoBody');
        parent.addChild(holder);
        const body = holder.addComponent(NanoBody);
        body.height = height;
        // The body's colours are on its vertices.
        body.paint = new Material();
        body.paint.initialize({ effectAsset: paint.effectAsset, defines: { USE_VERTEX_COLOR: true } });
        body.paint.setProperty('roughness', 0.85);
        body.paint.setProperty('metallic', 0);
        body.head = new Node('Head');
        holder.addChild(body.head);
        body.hand = new Node('Hand');
        holder.addChild(body.hand);
        body.drawn = holder.addComponent(MeshRenderer);
        body.drawn.enabled = false;
        return body;
    }

    /** The body's motion, for the kit's walk: the speed over the ground and upward, in the units of `make`'s height a second. */
    moves(speed: number, inAir: boolean, speedUp: number): void {
        const scale = Math.max(this.node.scale.y, 0.01);
        bodyState.motion[0] = speed / scale;
        bodyState.motion[1] = inAir ? 1 : 0;
        bodyState.motion[2] = speedUp / scale;
    }

    update(): void {
        if (bodyState.version !== this.seen) {
            this.seen = bodyState.version;
            const ok = this.load(bodyState.bytes);
            NanoPage.tell(ok ? `body ok=1 toon=${this.count} ink=0 bones=${this.bones}` : 'body ok=0 toon=0 ink=0 bones=0');
            this.drawn.enabled = ok;
            if (ok !== this.shown) {
                this.shown = ok;
                this.onShown?.(ok);
            }
        }
        if (this.shown) this.pose();
    }

    private load(bytes: Uint8Array): boolean {
        const size = bytes.length;
        if (size < 64) return false;
        const view = new DataView(bytes.buffer, bytes.byteOffset, size);
        if (view.getUint32(0, true) !== MAGIC || view.getUint32(4, true) !== size) return false;
        const b = view.getUint32(8, true);
        const n = view.getUint32(12, true);
        const unitHeight = view.getFloat32(20, true);
        if (b < 1 || b > MAX_BONES || n < 3 || n > MAX_VERTICES || n % 3 !== 0 || !(unitHeight > 1)) return false;
        const places = 64;
        const normals = places + n * 12;
        const colorAt = normals + n * 12;
        const boneAt = colorAt + pad(n * 4);
        const weightAt = boneAt + pad(n * 2);
        if (weightAt + pad(n) > size) return false;

        this.restPlace = new Float32Array(n * 3);
        this.restNormal = new Float32Array(n * 3);
        this.colors = new Float32Array(n * 4);
        this.bone = new Uint8Array(n * 2);
        this.weight = new Float32Array(n);
        for (let i = 0; i < n; i++) {
            for (let axis = 0; axis < 3; axis++) {
                this.restPlace[i * 3 + axis] = SIGN[axis] * view.getFloat32(places + i * 12 + AXIS[axis] * 4, true) * 0.01;
                this.restNormal[i * 3 + axis] = SIGN[axis] * view.getFloat32(normals + i * 12 + AXIS[axis] * 4, true);
            }
            for (let c = 0; c < 3; c++) this.colors[i * 4 + c] = bytes[colorAt + i * 4 + c] / 255;
            this.colors[i * 4 + 3] = 1;
            const first = bytes[boneAt + i * 2];
            const second = bytes[boneAt + i * 2 + 1];
            if (first >= b || second >= b) return false;
            this.bone[i * 2] = first;
            this.bone[i * 2 + 1] = second;
            this.weight[i] = bytes[weightAt + i] / 255;
        }
        this.place = this.restPlace.slice();
        this.normal = this.restNormal.slice();

        // A box that holds every pose, so that the camera never drops the body.
        const unit = unitHeight * 0.01;
        this.reach = unit * 1.25;
        this.mesh?.destroy();
        this.mesh = utils.MeshUtils.createDynamicMesh(0, this.geometry(unit), undefined, { maxSubMeshes: 1, maxSubMeshVertices: n, maxSubMeshIndices: 0 });
        // The renderer is on before it gets the mesh: a mesh given to a renderer that is off made no model, and the
        // first body did not show.
        this.drawn.enabled = true;
        this.drawn.mesh = this.mesh;
        this.drawn.setSharedMaterial(this.paint, 0);
        const scale = this.height / unit;
        this.node.setScale(scale, scale, scale);
        this.bones = b;
        this.count = n;
        return true;
    }

    /** The shapes as the engine takes them: three vertices are one triangle, in the page's order. */
    private geometry(unit: number) {
        const r = this.reach;
        return { positions: this.place, normals: this.normal, colors: this.colors, minPos: new Vec3(-r, unit * 0.5 - r, -r), maxPos: new Vec3(r, unit * 0.5 + r, r) };
    }

    private pose(): void {
        const pose = bodyState.pose;
        const got = bodyState.poseCount;
        if (got < 1 || !this.mesh) return;
        const matrices = pose[0] | 0;
        if (matrices < this.bones || got < 1 + matrices * 12) return; // the pose of another body: the next one fits
        const all = Math.min(matrices, this.bones + FRAMES);
        const turn = this.turn;
        const move = this.move;
        for (let m = 0; m < all; m++) {
            const from = 1 + m * 12;
            for (let row = 0; row < 3; row++) {
                for (let column = 0; column < 3; column++) turn[m * 9 + row * 3 + column] = SIGN[row] * SIGN[column] * pose[from + AXIS[row] * 4 + AXIS[column]];
                move[m * 3 + row] = SIGN[row] * pose[from + AXIS[row] * 4 + 3] * 0.01;
            }
        }
        const rest = this.restPlace;
        const restN = this.restNormal;
        const place = this.place;
        const normal = this.normal;
        for (let i = 0; i < this.count; i++) {
            const a = this.bone[i * 2] * 9;
            const c = this.bone[i * 2 + 1] * 9;
            const ma = this.bone[i * 2] * 3;
            const mb = this.bone[i * 2 + 1] * 3;
            const w = this.weight[i];
            const v = 1 - w;
            const px = rest[i * 3], py = rest[i * 3 + 1], pz = rest[i * 3 + 2];
            const qx = restN[i * 3], qy = restN[i * 3 + 1], qz = restN[i * 3 + 2];
            for (let row = 0; row < 3; row++) {
                const ta = a + row * 3;
                const tc = c + row * 3;
                place[i * 3 + row] = w * (turn[ta] * px + turn[ta + 1] * py + turn[ta + 2] * pz + move[ma + row]) + v * (turn[tc] * px + turn[tc + 1] * py + turn[tc + 2] * pz + move[mb + row]);
                normal[i * 3 + row] = w * (turn[ta] * qx + turn[ta + 1] * qy + turn[ta + 2] * qz) + v * (turn[tc] * qx + turn[tc + 1] * qy + turn[tc + 2] * qz);
            }
            const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
            const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
            normal[i * 3] = nx / length;
            normal[i * 3 + 1] = ny / length;
            normal[i * 3 + 2] = nz / length;
        }
        this.mesh.updateSubMesh(0, this.geometry(this.reach / 1.25));
        if (matrices > this.bones) this.placeFrame(this.head, this.bones);
        if (matrices > this.bones + 1) this.placeFrame(this.hand, this.bones + 1);
    }

    /** Puts a frame where its matrix says: the place, the turn, and one size (the length of its up axis). */
    private placeFrame(frame: Node, m: number): void {
        const t = this.turn;
        const x = new Vec3(t[m * 9], t[m * 9 + 3], t[m * 9 + 6]);
        const y = new Vec3(t[m * 9 + 1], t[m * 9 + 4], t[m * 9 + 7]);
        const z = new Vec3(t[m * 9 + 2], t[m * 9 + 5], t[m * 9 + 8]);
        const size = y.length();
        if (size < 0.0001 || z.lengthSqr() < 0.00000001 || x.lengthSqr() < 0.00000001) return;
        frame.setPosition(this.move[m * 3], this.move[m * 3 + 1], this.move[m * 3 + 2]);
        frame.setRotation(Quat.fromAxes(new Quat(), x.normalize(), y.normalize(), z.normalize()));
        frame.setScale(size, size, size);
    }
}
