// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, swingKid, soldier, townsfolk, OFFICER, KID, PARENT, fxNote, fxBurst, fxSplash, fxStars, fxCreak, fxRing, fxBlob, fxShadow, fxContact, fxPlank, fxDrum,
  Outfit, Expr, FrontOpts, SideOpts, Build,
} from "./toon";
import {
  FPS, D0, FILES, ROW_GAP, COUNT, PARK, SHOTS, SNAP, DROP0, DROP1, DROP_H, V3, front, marchPhase, stomp, deckY, dropW, dropU, shapeZ,
  smooth, clamp01, BridgeState, heroAt,
} from "./story";
import { LIGHTS } from "./lights";
import { STREET } from "./street";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const SOLDIER = [0, 1, 2, 3].map((v) => soldier(v));
const BARE = [0, 1, 2, 3].map((v) => soldier(v, { hat: null }));
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" | "night" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = { 4: [16.17, 17.3], 5: [19.48, 20.6], 6: [21.9, 23.7], 7: [29.4, 30.6], 8: [SNAP] };
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden" | "night", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], night: [0.02, 0.03, 0.1] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.66 * sc, h: 0.5 * sc, flat: true, rot });
};

// ---------------- crowd by shot ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };

const exprMarch = (id: number, t: number, i: number, tau: number): { expr: Expr; look: number } => {
  const lau = i % 3 === 0, whi = i % 5 === 1, L = LEAD;
  switch (id) {
    case 1: return { expr: lau ? "laugh" : whi ? "whistle" : "grin", look: 0 };
    case 2: case 3: return { expr: i % 4 === 3 ? "smile_closed" : i % 2 ? "neutral" : "stern", look: 0 };
    case 4: return t < 16.17 - L ? { expr: i % 2 ? "neutral" : "stern", look: 0 } : t < 17.3 - L ? { expr: lau ? "shock" : "nervous", look: 0 } : { expr: "neutral", look: 0 };
    case 5: return { expr: t < 19.48 - L ? "neutral" : t < 20.6 - L ? "grin" : i % 2 ? "laugh" : "grin", look: 0 };
    case 6: return { expr: (i === 2 && t > 21.9 - L) || (t > 23.7 - L && i % 4 === 1) ? "whistle" : t > 23.7 - L && lau ? "laugh" : "grin", look: 0 };
    case 7: return t < 29.4 - L ? { expr: lau ? "laugh" : "grin", look: 0 } : t < 30.6 - L ? { expr: i % 2 ? "nervous" : "grin", look: -1 } : { expr: "nervous", look: 0 };
    case 8: return { expr: tau < SNAP - L ? "nervous" : "shock", look: tau < SNAP + 0.6 ? -1 : 0 };
    default: return { expr: whi ? "whistle" : "grin", look: 0 };
  }
};

/** the marching column (shots 1-8, 13) */
const column = (id: number, t: number, b: BridgeState, cam: CamInfo, out: Stage) => {
  const s = SHOTS[id - 1], tau = s.tau(t);
  const stopT = SNAP + 0.3, walkT = id === 8 ? Math.min(tau, stopT) : tau;
  const F = front(walkT), ph = marchPhase(walkT), st = stomp(tau);
  const falling = id === 8 && tau >= DROP0;
  for (let i = 0; i < COUNT; i++) {
    const row = i >> 2, x0 = FILES[i & 3] + (hh(i) - 0.5) * 0.08, z = F + row * ROW_GAP + (hh(i, 2) - 0.5) * 0.1;
    let x = x0, y = Math.abs(z) <= 30 ? deckY(z, b) : D0;
    const who: Who = { i, o: SOLDIER[vOf(i)], okey: `s${vOf(i)}` };
    let { expr, look } = exprMarch(id, t, i, tau);
    let mode: "march" | "stand" | "fall" | "sit" = id === 8 && tau >= SNAP + 0.25 ? "stand" : "march";
    let tilt = 0;
    if (falling) {
      // the soldiers lag the falling deck a little (cartoon hang time), then sit in the water
      const lagY = D0 + b.bounce * shapeZ(z) - dropU(tau - 0.13) * DROP_H * dropW(z);
      const air = Math.max(0, lagY - y);
      y += air;
      const u = clamp01((tau - DROP0) / (DROP1 - DROP0));
      x = x0 + (hh(i, 3) - 0.5) * 0.7 * u;
      mode = tau < DROP1 + 0.13 ? "fall" : "sit";
      tilt = mode === "fall" ? (hh(i, 4) - 0.5) * 50 * u : 0;
      if (mode === "sit") expr = i % 3 ? "dazed" : "shock";
    }
    const view = viewOf(cam, x, z, 0, -1);
    const blink = expr !== "whistle" ? lidAt(t, i, SWAPS[id]) : 0;
    const fo: FrontOpts = { phase: mode === "march" ? ph : 0, expr, mode, look, blink, lift: 60 * st, tilt };
    // side views: the stance foot keeps pace with the column (0.8 m steps at 2 steps/s), foreshortened by the view
    const so: SideOpts = { phase: mode === "march" ? ph : 0, expr, mode: mode === "march" ? "march" : "stand", blink, stomp: st, stride: view.fs };
    out.places.push(person(cam, who, x, y, z, mode === "fall" || mode === "sit" ? { side: false, mirror: false } : view, fo, so));
    if (mode === "march" || mode === "stand") blob(out, x, y, z);
    // whistled notes drift up from whistlers near the lens
    if (expr === "whistle" && (id === 6 || id === 1 || id === 13) && cam.pos.distanceTo(tmp.set(x, y, z)) < 16) {
      for (let n = 0; n < 4; n++) {
        const age = ((t - 21.9 + n * 0.42 + hh(i, 5)) % 1.68) / 1.68;
        const pop = Math.min(1, age * 7) * (age > 0.82 ? (1 - age) / 0.18 : 1);
        if (pop <= 0.02) continue;
        const kind = (n + i) % 2, side = 0.16 + 0.32 * age + 0.05 * Math.sin(age * 9 + n);
        out.fx.push({ key: `note${kind}`, cw: 220, ch: 260, draw: (p) => fxNote(p, kind), x: x + cam.right.x * side, y: y + 1.5 + 0.85 * age, z: z + cam.right.z * side - 0.1,
          w: 0.17 * pop, h: 0.2 * pop, rot: 0.3 * Math.sin(age * 6 + n) });
      }
    }
  }
};

const sitters = (cam: CamInfo, t: number, out: Stage, spots: [number, number, number][], exprs: (i: number) => Expr, stars: (i: number) => boolean, water: boolean) => {
  spots.forEach(([x, y, z], i) => {
    const bare = i % 3 === 1;
    const v = vOf(i + 3), who: Who = { i, o: bare ? BARE[v] : SOLDIER[v], okey: `${bare ? "b" : "s"}${v}` };
    const expr = exprs(i), bob = water ? 0.03 * Math.sin(t * 2.2 + i) : 0;
    out.places.push(person(cam, who, x, y + bob, z, { side: false, mirror: false }, { mode: "sit", expr, blink: lidAt(t, i), look: 0 }, {}));
    if (stars(i)) {
      const u = (t * 0.9 + hh(i)) % 1;
      out.fx.push({ key: `stars${q(u, 30)}`, cw: 420, ch: 210, draw: (p) => fxStars(p, q(u, 30)), x, y: y + bob + 1.3, z, w: 0.75, h: 0.375 });
    }
    if (water) {
      const u = ((t + hh(i, 7) * 2) % 2.2) / 2.2;
      out.fx.push({ key: `ring${q(u, 30)}`, cw: 600, ch: 600, draw: (p) => fxRing(p, q(u, 30)), x, y: 0.03, z, w: 2.0, h: 2.0, flat: true });
      // darker water right where the body meets the surface (only the front arc shows below the card)
      out.fx.push({ key: `blob|contact|${WATERLINE}`, cw: 128, ch: 128, draw: (p) => fxContact(p, WATERLINE), x, y: 0.034 + bob * 0.3, z, w: 0.7, h: 0.5, flat: true });
      if (bare) out.fx.push({ key: "shako", cw: 200, ch: 200, draw: shakoAlone, x: x + 0.55 + 0.3 * hh(i, 8), y: 0.12 + 0.03 * Math.sin(t * 2 + i), z: z - 0.3, w: 0.42, h: 0.42, rot: -0.5 + hh(i, 6) });
    } else {
      out.fx.push({ key: "puddle", cw: 300, ch: 150, draw: puddle, x, y: D0 + 0.02, z: z - 0.05, w: 1.5, h: 0.75, flat: true });
      blob(out, x, y, z, 1.05, 0.8);
    }
  });
};
const WATERLINE = hexOf([0.3, 0.36, 0.52], 1);
/** flotsam in the near water of the river shots (9-10), so the bottom of the frame is not empty: hats, planks, a drum.
 *  World positions 2.5-5 m in front of both river cameras (z -27 / -25.4 looking +z); half under the surface, bobbing. */
const FLOAT: { kind: "shako" | "plank" | "drum"; x: number; z: number; s: number; r: number }[] = [
  // round-4 river cameras sit at z -24.6 / -24.2: the two nearest pieces were 0.7-1.5 m from the lens (cut-off blobs)
  { kind: "shako", x: -0.25, z: -22.5, s: 0.46, r: 0.6 }, // (drum removed: cut by the frame edge it read as a blob)
  { kind: "shako", x: 0.95, z: -24.6, s: 0.42, r: 0.25 }, // (near plank removed: cut by the frame edge)
];
const flotsam = (t: number, out: Stage) =>
  FLOAT.forEach((f, i) => {
    const bob = 0.03 * Math.sin(t * 1.9 + i * 1.7), r = f.r + 0.08 * Math.sin(t * 1.3 + i);
    const [cw, ch, draw, ar] = f.kind === "shako" ? [200, 200, shakoAlone, 1] as const : f.kind === "plank" ? [320, 110, fxPlank, 110 / 320] as const : [260, 240, fxDrum, 240 / 260] as const;
    const w = f.s, h = f.s * ar;
    out.fx.push({ key: f.kind, cw, ch, draw, x: f.x, y: 0.28 * h + bob, z: f.z, w, h, rot: r });
    out.fx.push({ key: `ring${q(((t * 0.45 + i * 0.3) % 1), 30)}`, cw: 600, ch: 600, draw: (p) => fxRing(p, q(((t * 0.45 + i * 0.3) % 1), 30)), x: f.x, y: 0.03, z: f.z, w: 1.1 * f.s + 0.5, h: 1.1 * f.s + 0.5, flat: true });
  });
const shakoAlone = (p: Pen) => {
  p.poly([[42, 160], [158, 160], [166, 50], [34, 50]], "#3a3d47", 8);
  p.ell(100, 158, 60, 10, "#16171b", 7, 0, 180);
  p.ell(100, 96, 14, 12, "#c9ccd2", 6);
  p.ell(100, 36, 14, 14, "#2b7a4b", 6);
};
const puddle = (p: Pen) => { p.ell(150, 75, 140, 58, "#6f97c6", 0); p.ell(120, 62, 60, 16, "#a9c9ea", 0); };

/** the extras hold still and only cheer on cue: "pride of the whole town", "like a crowd of tourists" */
const CHEER: [number, number][] = [[8.01 - LEAD, 9.45], [65.96 - LEAD, 67.5]];
const townsfolkAt = (cam: CamInfo, t: number, out: Stage) => {
  const spots: [number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const bank = i < 13 ? -1 : 1, k = i % 13, sx = k % 2 ? 1 : -1;
    spots.push([sx * (5.2 + (k >> 1) * 1.7 + hh(i) * 0.6), bank * (31.6 + hh(i, 2) * 3.2)]);
  }
  const on = CHEER.some(([a, b]) => t >= a && t < b);
  spots.forEach(([x, z], i) => {
    const kid = i % 5 === 2, o = kid ? KID : FOLK[i % 6], hop = kid && on ? Math.max(0, Math.sin(t * 7 + i)) * 0.18 : 0;
    const who: Who = { i: i + 200, o, okey: kid ? "kid" : `f${i % 6}` };
    const expr: Expr = (["smile", "grin", "laugh", "smile_closed"] as Expr[])[i % 4];
    const fo: FrontOpts = { mode: "stand", expr, wave: i % 3 === 2 || !on ? undefined : q(Math.sin(t * 9 + i * 1.3), 30), blink: lidAt(t, i + 40) };
    out.places.push(person(cam, who, x, D0 + hop, z, { side: false, mirror: false }, fo, {}, kid ? 0.72 : 1));
    blob(out, x, D0, z, kid ? 0.72 : 1, hop > 0 ? 0.6 : 1);
  });
};

/** soldiers strolling out of step across the rebuilt bridge (shot 15): own pace kept (sound), poses on ones */
const tourists = (cam: CamInfo, t: number, out: Stage) => {
  const t0 = 62.08;
  for (let i = 0; i < 24; i++) {
    const sp = 0.55 + hh(i) * 0.5, z = -4 + (i / 24) * 28 + hh(i, 2) * 1.5 - sp * (t - t0), x = (hh(i, 3) - 0.5) * 4.0;
    const bare = i % 5 === 2, v = vOf(i), who: Who = { i, o: bare ? BARE[v] : SOLDIER[v], okey: `${bare ? "b" : "s"}${v}` };
    const prop = i % 7 === 3 ? "icecream" : bare ? "shako" : null;
    const lick = prop === "icecream" && (t * 0.7 + hh(i, 4)) % 1 < 0.45;
    const expr: Expr = lick ? "lick" : (["smile", "smile_closed", "grin", "smile"] as Expr[])[i % 4];
    const phase = q(((t - t0) * sp / 1.4 + hh(i, 5)) % 1, 120); // cadence sp/1.4 Hz unchanged = 0.7 m per step
    const look = Math.round(Math.sin(t * 0.8 + i * 1.7) * 1.2);
    const fo: FrontOpts = { mode: "stroll", phase, expr, look: Math.max(-1, Math.min(1, look)), prop, blink: lidAt(t, i) };
    const view = viewOf(cam, x, z, 0, -1);
    const so: SideOpts = { mode: "march", phase, expr, stomp: 0.55, stride: 0.875 * view.fs };
    out.places.push(person(cam, who, x, D0, z, view, fo, so));
    blob(out, x, D0, z);
  }
};

// officer hammering the new rule onto a sign at the bridge end (shot 14)
export const HITS = [59.79, 60.33, 61.69];
export const SIGN_AT: V3 = [2.25, D0, -30.9];
/** 0 = hammer up, 1 = struck. Reference action timing: 4 f wind-up, held ~7 f at the top, a 1-frame strike on the word */
const hammerK = (t: number) => {
  let k = 1;
  for (const th of HITS) {
    const n = (t - th) * FPS; // frames to contact
    if (n >= -11 && n < -7) k = Math.min(k, 1 - smooth((n + 11) / 4));
    else if (n >= -7 && n < 0) k = 0;
  }
  return k;
};
const officer = (cam: CamInfo, t: number, out: Stage) => {
  const fo: FrontOpts = { mode: "stand", expr: "stern", prop: ["hammer", q(hammerK(t), 30)], blink: lidAt(t, 99), facing: 1 };
  out.places.push(person(cam, { i: 99, o: OFFICER, okey: "off" }, 3.35, D0, -31.55, { side: false, mirror: false }, fo, {}));
  blob(out, 3.35, D0, -31.55, 1.1);
  for (const th of HITS) if (t >= th && t < th + 5 / FPS) {
    const u = (t - th) / (5 / FPS);
    out.fx.push({ key: `burst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x: 2.95, y: D0 + 1.55, z: -31.0, w: 0.9, h: 0.9 });
  }
};

// swing in the park (shot 12): pushes land at the back end of every swing, the arc grows
export const SWING_T = 1.55, PUSH0 = 48.79;
const pushes = [0, 1, 2, 3].map((k) => PUSH0 + k * SWING_T);
export const swingAmp = (t: number) => 6 + pushes.reduce((a, tp) => a + 11 * smooth((t - tp) / 0.3), 0);
export const swingAngle = (t: number) => -((swingAmp(t) * Math.PI) / 180) * Math.cos((2 * Math.PI * (t - PUSH0)) / SWING_T);
/** the swing kid's back (seat + ~.12 m, ~8 cm behind the rope) in world space when the swing is at angle th */
const kidBack = (th: number): [number, number] => {
  const lx = -0.083, ly = -2.174; // local to the swing card (pivot at the origin), card yawed by PI
  return [PARK[0] - (lx * Math.cos(th) - ly * Math.sin(th)), PARK[1] + 2.88 + lx * Math.sin(th) + ly * Math.cos(th)];
};
/** where the parent stands for push k: hands reach the kid's back at the back of the arc with the arms ~ straight */
const pushSpot = (k: number) => {
  const A = (swingAmp(pushes[k]) * Math.PI) / 180, [bx, by] = kidBack(-A);
  const cy = 975 - (by - D0) / SU, dy = cy - 515, dx = Math.sqrt(Math.max(120 * 120, 222 * 222 - dy * dy));
  return { px: bx + (53 + dx) * SU, hand: [300 + 53 + dx, cy] as [number, number] };
};
const park = (cam: CamInfo, t: number, out: Stage) => {
  const th = swingAngle(t), vel = Math.sin((2 * Math.PI * (t - PUSH0)) / SWING_T);
  const A = (swingAmp(t) * Math.PI) / 180, kick = q(0.35 + 0.55 * vel, 40);
  const expr: Expr = A < 0.35 ? "smile" : A < 0.6 ? "grin" : "laugh";
  const light = light2D(cam, true), lid = lidAt(t, 78);
  out.places.push({ key: `swing|${kick}|${expr}|${q(light)}|${lid}`, geo: "swing", x: PARK[0], y: PARK[1] + 2.88, z: PARK[2], yaw: Math.PI, roll: th,
    draw: (p) => swingKid(p, KID, kick, expr, light, lid), size: [490, 1610, 0.7] });
  const push = Math.max(0, ...pushes.map((tp) => 1 - Math.abs(t - tp + 0.05) / 0.32));
  // stand at this push's spot; step back to the next spot between pushes (the arc grows after every push)
  let k = 0;
  while (k < pushes.length - 1 && t > pushes[k] + 0.35) k++;
  const cur = pushSpot(k), prev = pushSpot(Math.max(0, k - 1));
  const step = k > 0 ? smooth((t - (pushes[k - 1] + 0.35)) / (SWING_T - 0.7)) : 1;
  const px = prev.px + (cur.px - prev.px) * step, pz = PARK[2] + 0.1;
  const so: SideOpts = { mode: "push", pose: q(push, 40), expr: push > 0.3 ? "grin" : "smile", blink: lidAt(t, 77), hand: cur.hand };
  out.places.push({ ...person(cam, { i: 77, o: PARENT, okey: "parent" }, px, D0, pz, { side: true, mirror: true }, {}, so), mirror: false, yaw: Math.PI });
  blob(out, px, D0, pz);
};

/** everything with a face in shot `id` at time t */
export const stage = (id: number, t: number, b: BridgeState, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  if (s.crowd === "march" || s.crowd === "fall") column(id, t, b, cam, out);
  if (s.towns) townsfolkAt(cam, t, out);
  if (s.crowd === "water") {
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 40; i++) spots.push([FILES[i & 3] * 1.12 + (hh(i, 11) - 0.5) * 0.6, -0.6, -21.6 + (i >> 2) * 1.6 + (hh(i, 12) - 0.5) * 0.7]);
    const happy: Expr[] = ["relief", "relief_open", "smile", "relief"], hurt: Expr[] = ["pained", "dazed", "pained", "dazed"];
    sitters(cam, t, out, spots, (i) => (id === 9 ? happy : hurt)[i % 4], (i) => id === 10 && i % 4 === 1, true);
    flotsam(t, out);
  }
  if (s.crowd === "bank") {
    const spots: [number, number, number][] = [[-7.2, D0, -33.6], [-6.1, D0, -32.1], [-5.0, D0, -34.3], [-4.3, D0, -31.6], [-3.4, D0, -33.2],
      [-2.4, D0, -31.9], [-6.8, D0, -35.4], [-4.1, D0, -35.6], [-1.9, D0, -34.6]];
    const ex: Expr[] = ["dazed", "relief", "smile_closed", "pained"];
    sitters(cam, t, out, spots, (i) => ex[i % 4], (i) => i % 4 === 0, false);
    officer(cam, t, out);
  }
  if (s.crowd === "tourists") tourists(cam, t, out);
  if (id === 12) park(cam, t, out);
  if (s.crowd === "quiet") quietCast(cam, t, out, s.scene ?? 1);
  if (s.crowd === "street") streetCast(cam, t, out, { fallen: true, point: smooth((t - 42.4) / 0.9), call: smooth((t - 47.2) / 0.8) });
  return out;
};

// ---------------- one-off effects ----------------
export const snapFx = (tau: number, at: V3, out: Stage) => {
  if (tau >= SNAP && tau < SNAP + 0.45) {
    const u = (tau - SNAP) / 0.45;
    out.fx.push({ key: `bigburst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x: at[0], y: at[1] + 0.12, z: at[2] - 0.15, w: 1.5, h: 1.5 });
  }
};
export const splashFx = (tau: number, out: Stage) => {
  const u = (tau - DROP1) / 1.1;
  if (u < 0 || u >= 1) return;
  for (const [x, z, s] of [[-2.9, -24, 1], [2.9, -21, 0.9], [-2.9, -15, 0.85], [2.9, -9, 0.8], [0, -27.5, 1.2], [-2.9, -5, 0.6]] as const)
    out.fx.push({ key: `splash${q(u, 30)}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, q(u, 30)), x, y: 2.6 * s, z, w: 7 * s, h: 7 * s }); // base of the drawing on the water line
};
export const creakFx = (t: number, pts: V3[], out: Stage, size = 0.8) =>
  pts.forEach(([x, y, z], i) => {
    const u = q((t * 1.3 + i * 0.37) % 1, 30);
    out.fx.push({ key: `creak${u}`, cw: 300, ch: 300, draw: (p) => fxCreak(p, u), x, y, z, w: size, h: size, rot: i * 0.6 - 0.6 });
  });
export { FPS };

// ---------------- modern night street (Bystander Effect) ----------------
// Outfits: modern clothes, no hats, no uniforms. The crowd is deliberately ordinary.
const WOMAN: Outfit = { jacket: "#d4697f", pants: "#3a3540", boots: "#2a2c32", hat: null, hair: "#241a14", dress: "#d4697f" };
const BLUE: Outfit = { jacket: "#3f86e8", pants: "#3b414c", boots: "#23262c", hat: null, hair: "#1b1512" };
const MODERN: Outfit[] = [
  { jacket: "#5b7ba8", pants: "#3a3f4a", boots: "#22252b", hat: null, hair: "#241a14", style: "coat" },
  { jacket: "#9a6a4a", pants: "#434855", boots: "#2a2d33", hat: null, hair: "#120e0a", style: "shirt" },
  { jacket: "#6f9a80", pants: "#4a505c", boots: "#2b2f35", hat: null, hair: "#2a1f16", style: "tee" },
  { jacket: "#b6bac2", pants: "#3d434e", boots: "#23262b", hat: null, hair: "#1b1512", style: "hoodie" },
  { jacket: "#8b76ab", pants: "#3f4450", boots: "#26292f", hat: null, hair: "#20180f", style: "coat" },
  { jacket: "#5f93b8", pants: "#454b57", boots: "#282c32", hat: null, hair: "#100c09", style: "tee" },
];

/** the crowd, the man who falls, the woman who points, the man who calls.
 *  Everything is a function of story time: the man walks, stumbles and goes down; the passers-by stop, gather, then
 *  only watch; the woman stands with them until she breaks off and kneels. */
export const streetCast = (cam: CamInfo, t: number, out: Stage, k: { fallen: boolean; point: number; call: number }) => {
  const { zc, half, walk } = STREET;
  const FX = STREET.x0 + 26, FZ = zc - 0.6;             // where he goes down
  const WX = FX + 1.4, WZ = zc + 0.8;                    // the woman, kneeling beside him
  const CX = FX + 4.2, CZ = zc + 1.2;                    // the man in the blue jacket she points at
  const kneel = k.point, call = k.call;

  // ---- the man: walks in, stumbles, goes down (0 - 2.0 s), then lies there ----
  const WALK_T = 1.7, DOWN_T = 2.35;
  if (k.fallen) {
    const walkU = Math.min(1, t / WALK_T);
    const dropU = Math.max(0, Math.min(1, (t - WALK_T) / (DOWN_T - WALK_T)));
    if (t < WALK_T) {
      // still walking, on his feet, a normal passer-by
      const mx = 41.4 + (FX - 41.4) * walkU;   // two steps in, then he goes down
      out.places.push({ ...person(cam, { i: 401, o: MODERN[1], okey: "walker" }, mx, D0, FZ,
        { side: false, mirror: false }, { mode: "stroll", phase: q((t * 1.5) % 1, 24), expr: "neutral", blink: lidAt(t, 401) }, {}) });
      blob(out, mx, D0, FZ);
    } else if (t < DOWN_T) {
      // the stumble: he pitches forward, one hand out, and the ground comes up
      out.places.push({ ...person(cam, { i: 402, o: MODERN[1], okey: "stumble" }, FX, D0, FZ,
        { side: false, mirror: false }, { mode: "fall", expr: "shock", blink: 0, tilt: q(0.55 * dropU, 20) }, {}),
        roll: -Math.PI * 0.5 * dropU });
      blob(out, FX, D0, FZ, 1, 1 - dropU * 0.5);
    } else {
      // down: on the asphalt, face up, breathing
      const br = 1 + 0.012 * Math.sin(t * 1.9);
      out.places.push({ ...person(cam, { i: 403, o: MODERN[1], okey: "fallen" }, FX, D0 + 0.42, FZ,
        { side: false, mirror: false }, { mode: "fall", expr: t > 30 ? "pained" : "dazed", blink: lidAt(t, 403) }, {}),
        roll: -Math.PI / 2, scale: br });
      blob(out, FX, D0, FZ, 1.2);
    }
  }

  // ---- the crowd: walking past -> stopping -> gathering in a ring -> only watching ----
  const QUIET: Expr[] = ["neutral", "nervous", "shock", "neutral", "dazed"];
  const BUILDS: Build[] = ["adult", "stout", "adult", "kid", "adult", "stout", "adult", "kid"];
  const SIZES = [0.93, 1.0, 1.07, 0.87, 1.12, 0.96];
  const gather = smooth((t - 2.6) / 4.5);              // 0 walking past, 1 gathered
  const stop = smooth((t - 2.0) / 1.5);                // they pull up as he goes down
  for (let i = 0; i < 66; i++) {
    const o = MODERN[i % MODERN.length];
    const who: Who = { i: i + 300, o, okey: `m${i % MODERN.length}` };
    const sp = 0.55 + (i % 7) * 0.11;                  // every person moves at their own speed
    const ph = i * 1.37;
    // where they end up: the ring around him
    const a2 = (i / 46) * Math.PI * 2 + 0.4;
    const rr = 2.5 + (i % 3) * 1.35 + ((i * 7) % 5) * 0.26;
    const ringX = FX + Math.cos(a2) * rr * 1.45, ringZ = FZ + Math.sin(a2) * rr * 0.95;
    // where they came from: the street, at their own spot
    const startX = STREET.x0 + 4 + ((i * 2.15) % (STREET.x1 - STREET.x0 - 10));
    const startZ = zc + (i % 2 ? 1 : -1) * (half + 0.4 + (i % 4) * 0.5);
    const x = startX + (ringX - startX) * gather;
    const z = startZ + (ringZ - startZ) * gather;
    // restless idle: weight shifts, small shuffles, head turns, all at each person's own speed
    const idle = 0.55 + 0.45 * stop;
    const sway = Math.sin(t * sp + ph) * 0.035 * idle;
    const shuffle = Math.sin(t * sp * 0.7 + ph * 2.1) * 0.18 * stop;
    // after the fall they look at him; when she points they all turn to her
    const turnW = smooth((t - 42.5) / 1.2);
    const toMan = i < 46 ? -Math.cos(a2) : (x > FX ? -0.7 : 0.7);
    const toWoman = i < 46 ? -Math.cos(a2) : (i % 2 ? 0.6 : -0.6);
    const look = q((1 - turnW) * (toMan * stop + Math.sin(t * sp * 0.8 + ph) * 0.5 * (1 - stop)) + turnW * toWoman, 14);
    const expr = t < DOWN_T ? "neutral" : QUIET[(i + Math.floor(t * 0.2)) % QUIET.length];
    // two neighbours talk to each other after the fall; one more raises a phone
    const talker = i === 7 || i === 8;
    const phone = i === 13 && t > 6;
    const walking = gather < 0.55 && !talker;
    const fo: FrontOpts = phone
      ? { mode: "stand", expr: "nervous", look, blink: lidAt(t, i + 11), wave: q(0.85 + 0.05 * Math.sin(t * 3), 40), tilt: q(sway, 20) }
      : talker
        ? { mode: "stand", expr: "nervous", look: q(i === 7 ? 0.8 : -0.8, 14), blink: lidAt(t, i + 11), headTilt: q(Math.sin(t * 2.2 + ph) * 0.07, 24), tilt: q(sway, 20) }
        : walking
          ? { mode: "stroll", phase: q((t * 1.25 * sp + ph) % 1, 24), expr, blink: lidAt(t, i + 7), look }
          : { mode: "stand", expr, look, blink: lidAt(t, i + 11), tilt: q(sway + shuffle * 0.02, 20),
              headTilt: q(Math.sin(t * sp * 0.9 + ph * 2) * 0.06, 24) };
    const built = { ...o, build: BUILDS[i % BUILDS.length] };
    out.places.push(person(cam, { ...who, o: built }, x + shuffle, D0, z, { side: false, mirror: false }, fo, {}, SIZES[i % SIZES.length]));
    blob(out, x + shuffle, D0, z, SIZES[i % SIZES.length]);
  }

  // ---- the woman: one of the crowd, then she breaks off, kneels beside him and points ----
  const goT = 40.4, kneelT = 42.4;
  if (t < goT) {
    const fo: FrontOpts = { mode: "stand", expr: "nervous", look: q(-0.5 + 0.2 * Math.sin(t * 0.8), 14), blink: lidAt(t, 402),
      tilt: q(Math.sin(t * 0.9) * 0.03, 20) };
    out.places.push(person(cam, { i: 404, o: WOMAN, okey: "woman" }, WX + 1.6, D0, WZ + 1.4, { side: false, mirror: false }, fo, {}));
    blob(out, WX + 1.6, D0, WZ + 1.4);
  } else {
    const goU = smooth((t - goT) / (kneelT - goT));
    const wx = WX + 1.6 - 1.6 * goU, wz = WZ + 1.4 - 1.4 * goU;
    const wo: FrontOpts = t < kneelT
      ? { mode: "stroll", phase: q((t * 2.1) % 1, 24), expr: "nervous", facing: -1, blink: lidAt(t, 402) }
      : { mode: "sit", expr: kneel > 0.45 ? "shock" : "nervous", facing: 1, point: kneel, blink: lidAt(t, 402),
          headTilt: q(-0.06 * kneel, 20), tilt: q(Math.sin(t * 1.6) * 0.02, 20) };
    out.places.push({ ...person(cam, { i: 402, o: WOMAN, okey: "woman" }, wx, D0 - 0.12 * kneel, wz,
      { side: false, mirror: false }, wo, {}) });
    blob(out, wx, D0, wz);
  }

  // ---- the man in the blue jacket: stands where she points, phone comes up when he calls ----
  const mo: FrontOpts = { mode: "stand", expr: call > 0.5 ? "relief_open" : "nervous", facing: -1,
    point: call > 0.35 && call < 0.75 ? 0.55 : undefined,
    wave: call >= 0.75 ? q(0.95 + 0.05 * Math.sin(t * 5), 40) : undefined,
    blink: lidAt(t, 403), headTilt: q(0.05 + 0.03 * Math.sin(t * 1.2), 24), tilt: q(Math.sin(t * 0.8) * 0.03, 20) };
  out.places.push({ ...person(cam, { i: 405, o: BLUE, okey: "caller" }, CX, D0, CZ, { side: false, mirror: false }, mo, {}) });
  blob(out, CX, D0, CZ);
};

// ---------------- THE QUIET ONES ----------------
// One protagonist (dark coat, no phone) walks through eight small scenes. Every other person on the street is busy.
const HERO: Outfit = { jacket: "#2b3a4d", pants: "#2a2e36", boots: "#1b1d22", hat: null, hair: "#1a1410", style: "coat" };
const HERO2: Outfit = { jacket: "#8a94a2", pants: "#33383f", boots: "#1c1e22", hat: null, hair: "#2a2018", style: "shirt" };
const OLD: Outfit = { jacket: "#7a6a52", pants: "#3c4048", boots: "#232529", hat: null, hair: "#c9c4bc", style: "coat", build: "stout" };
const KIDG: Outfit = { jacket: "#c2566a", pants: "#3a3f52", boots: "#2a2c30", hat: null, hair: "#241a14", dress: "#c2566a", build: "kid" };
const MUM: Outfit = { jacket: "#5d6f8a", pants: "#3b404a", boots: "#232529", hat: null, hair: "#2a2018", style: "coat" };
const SLEEP: Outfit = { jacket: "#4a4640", pants: "#33353a", boots: "#22242a", hat: null, hair: "#241c14", style: "coat" };
const FIGHT_A: Outfit = { jacket: "#8a4a3a", pants: "#2f333b", boots: "#1d1f24", hat: null, hair: "#1a1512", style: "tee" };
const FIGHT_B: Outfit = { jacket: "#3f5a72", pants: "#2f333b", boots: "#1d1f24", hat: null, hair: "#20180f", style: "tee" };

/** no character may stand closer than this to the lens: a 2.16 m billboard at ~1 m fills the frame and reads as a
 *  giant translucent face over the shot. The push is radial and continuous, so nobody pops in or out. */
const LENS_CLEAR = 2.5;
const P_ = (cam: CamInfo, out: Stage, i: number, o: Outfit, x: number, z: number, fo: FrontOpts, sc = 1, clear = LENS_CLEAR) => {
  const dx = x - cam.pos.x, dz = z - cam.pos.z, d = Math.hypot(dx, dz);
  if (d > 1e-3 && d < clear) { const k = clear / d; x = cam.pos.x + dx * k; z = cam.pos.z + dz * k; }
  out.places.push(person(cam, { i, o, okey: `q${i}` }, x, D0, z, { side: false, mirror: false }, fo, {}, sc));
  blob(out, x, D0, z, sc);
};

/** everybody on this street is doing something: walking, scrolling, filming, waiting */
const busy = (cam: CamInfo, t: number, out: Stage, n: number, x0: number, x1: number, phone = true, seed = 700) => {
  for (let i = 0; i < n; i++) {
    const sp = 0.5 + (i % 6) * 0.13, ph = i * 1.7;
    const span = x1 - x0;
    const x = x0 + ((i * 3.1 + t * 1.1 * sp * 4) % span);
    const z = STREET.zc + (i % 2 ? 1 : -1) * (STREET.half + 0.4 + (i % 3) * 0.5);
    const walking = i % 3 !== 0;
    const fo: FrontOpts = walking
      ? { mode: "stroll", phase: q((t * 1.2 * sp + ph) % 1, 24), expr: (i % 4 ? "neutral" : "nervous") as Expr, blink: lidAt(t, seed + i), look: q(Math.sin(t * 0.7 + ph) * 0.5, 12) }
      : phone
        ? { mode: "stand", expr: "neutral", look: q(0.9, 12), blink: lidAt(t, seed + i), wave: q(0.8 + 0.04 * Math.sin(t * 4 + i), 40), tilt: q(Math.sin(t * sp + ph) * 0.03, 20) }
        : { mode: "stand", expr: "neutral", look: q(Math.sin(t * 0.6 + ph) * 0.7, 12), blink: lidAt(t, seed + i), tilt: q(Math.sin(t * sp + ph) * 0.035, 20) };
    P_(cam, out, seed + i, MODERN[i % MODERN.length], x, z, fo, [0.93, 1.0, 1.06][i % 3]);
  }
};

/** the film: scene = 1..8, t = seconds from the start of the film */
export const quietCast = (cam: CamInfo, t: number, out: Stage, scene: number) => {
  const sc0 = (scene - 1) * 22.5;         // scene start in seconds
  const u = t - sc0;                       // time inside the scene
  switch (scene) {
    case 1: {
      busy(cam, t, out, 22, 26, 58, true, 700);
      const [hx] = heroAt(1, t * FPS);   // he walks slowly up the street
      P_(cam, out, 900, HERO, hx, STREET.zc - 0.4, { mode: "stroll", phase: q((u * 0.85) % 1, 24), expr: "neutral", blink: lidAt(t, 900), look: 0 });
      break;
    }
    case 2: {
      // two men squared up, a ring filming, and he simply walks between them
      P_(cam, out, 901, FIGHT_A, 55.0, STREET.zc - 0.5, { mode: "stand", expr: "stern", facing: 1, look: 0.8, blink: lidAt(t, 901), tilt: q(0.03 * Math.sin(t * 1.6), 20) }, 1, 4.2);
      P_(cam, out, 902, FIGHT_B, 57.0, STREET.zc + 0.5, { mode: "stand", expr: "stern", facing: -1, look: -0.8, blink: lidAt(t, 902), tilt: q(0.03 * Math.sin(t * 1.7 + 1), 20) }, 1, 4.2);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const x = 56 + Math.cos(a) * 3.1, z = STREET.zc + Math.sin(a) * 2.2;
        P_(cam, out, 910 + i, MODERN[i % MODERN.length], x, z, { mode: "stand", expr: "shock", look: q(-Math.cos(a), 12), blink: lidAt(t, 910 + i), wave: q(0.9, 40) }, 1, 6.5);
      }
      const walk = Math.min(1, u / 9);
      const [hx] = heroAt(2, t * FPS);
      const inPlace = u > 9 && u < 15;
      P_(cam, out, 900, HERO, hx, STREET.zc - 0.2, inPlace
        ? { mode: "stand", expr: "neutral", blink: lidAt(t, 900), tilt: q(0.01 * Math.sin(t * 1.1), 20) }
        : { mode: "stroll", phase: q((u * 0.9) % 1, 24), expr: "neutral", blink: lidAt(t, 900) });
      break;
    }
    case 3: {
      // a small girl at the fountain, a coin in the water, he rolls his sleeve and gets it
      // both stand clear of the 2 m basin: the girl on the rim at the near-left, he beside it (they used to be
      // placed inside the fountain itself, which put the lens inside the stone ring)
      P_(cam, out, 903, KIDG, 28.0, 66.5, { mode: "sit", expr: u < 12 ? "pained" : "relief", blink: lidAt(t, 903), tilt: q(0.02 * Math.sin(t * 2.2), 20) }, 0.78);
      const kneel = smooth((u - 9) / 2.5);
      const stand = smooth((u - 17) / 2.5);
      P_(cam, out, 900, HERO, heroAt(3, t * FPS)[0], 66.4,
        kneel > 0.5 && stand < 0.5
          ? { mode: "sit", expr: "neutral", facing: -1, blink: lidAt(t, 900), tilt: q(0.015 * Math.sin(t * 1.4), 20) }
          : { mode: "stroll", phase: q((u * 0.7) % 1, 24), expr: "neutral", blink: lidAt(t, 900) });
      busy(cam, t, out, 10, 22, 50, true, 740);
      break;
    }
    case 4: {
      // the old man's bag splits and the oranges go everywhere
      P_(cam, out, 904, OLD, 41.4, 61.6, { mode: "stand", expr: "pained", facing: 1, blink: lidAt(t, 904), tilt: q(0.03 * Math.sin(t * 1.3), 20) }, 1);
      const kneel = smooth((u - 6) / 2.5);
      P_(cam, out, 900, HERO, heroAt(4, t * FPS)[0], heroAt(4, t * FPS)[1],
        kneel > 0.5 ? { mode: "sit", expr: "neutral", facing: -1, blink: lidAt(t, 900), tilt: q(0.02 * Math.sin(t * 1.2), 20) }
                    : { mode: "stroll", phase: q((u * 0.8) % 1, 24), expr: "neutral", blink: lidAt(t, 900) });
      busy(cam, t, out, 12, 30, 58, false, 760);
      break;
    }
    case 5: {
      // rain, a woman and a child with nothing over their heads; he gives his coat
      P_(cam, out, 905, MUM, 69.8, 62.2, { mode: "stand", expr: "nervous", blink: lidAt(t, 905), tilt: q(0.02 * Math.sin(t * 1.5), 20) }, 1);
      P_(cam, out, 906, KIDG, 69.2, 62.6, { mode: "stand", expr: "nervous", blink: lidAt(t, 906), tilt: q(0.02 * Math.sin(t * 1.9), 20) }, 0.74);
      const go = smooth((u - 14) / 6);
      P_(cam, out, 900, HERO, heroAt(5, t * FPS)[0], 61.2,
        u < 8 ? { mode: "stroll", phase: q((u * 0.8) % 1, 24), expr: "neutral", blink: lidAt(t, 900) }
              : { mode: "stand", expr: "neutral", facing: 1, blink: lidAt(t, 900), tilt: q(0.02 * Math.sin(t * 1.1), 20) });
      busy(cam, t, out, 8, 58, 82, false, 780);
      break;
    }
    case 6: {
      // night, the bench, eating alone
      P_(cam, out, 900, HERO, 74.0, 57.4, { mode: "sit", expr: "dazed", blink: lidAt(t, 900), tilt: q(0.015 * Math.sin(t * 1.1), 20) });
      busy(cam, t, out, 7, 60, 90, false, 800);
      break;
    }
    case 7: {
      // the girl runs back, puts the coin in his hand, runs off
      P_(cam, out, 900, HERO, 74.0, 57.4, { mode: "sit", expr: "neutral", blink: lidAt(t, 900), tilt: q(0.012 * Math.sin(t * 1.2), 20) });
      const runIn = Math.min(1, u / 6), runOut = Math.max(0, Math.min(1, (u - 15) / 4.5));
      const gx = 79 - runIn * 4.1 + runOut * 6.0;
      P_(cam, out, 903, KIDG, gx, 58.1, { mode: "stroll", phase: q((u * 2.0) % 1, 24), expr: runOut > 0 ? "grin" : "smile", blink: lidAt(t, 903) }, 0.78);
      break;
    }
    default: {
      // scene 8: he gets up, walks to a man asleep by the wall, drops the coin in his cup and goes
      const getUp = smooth((u - 2) / 3), walkOn = smooth((u - 6) / 8);
      P_(cam, out, 900, HERO, heroAt(8, t * FPS)[0], heroAt(8, t * FPS)[1],
        u < 4 ? { mode: "sit", expr: "neutral", blink: lidAt(t, 900) }
              : { mode: "stroll", phase: q((u * 0.9) % 1, 24), expr: "neutral", blink: lidAt(t, 900) });
      out.places.push({ ...person(cam, { i: 907, o: SLEEP, okey: "q907" }, 84.2, D0 + 0.4, 57.2,
        { side: false, mirror: false }, { mode: "fall", expr: "dazed", blink: lidAt(t, 907) }, {}), roll: -Math.PI / 2 });
      blob(out, 84.2, D0, 57.2, 1.2);
      busy(cam, t, out, 16, 60, 96, true, 820);
      break;
    }
  }
};
