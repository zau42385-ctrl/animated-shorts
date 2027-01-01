// Timeline of the bridge short: shots timed to the the voice words (~/bridge-short/voice/words.json),
// story physics (column position, march phase, deck bounce, collapse) and the camera grammar measured in the
// reference study: continuous slow push-ins; symmetric ease-in-out moves ~23 f (10 in / 10 out), peak ~15 px/f at 720p;
// big reframes are cuts; impacts are 7-frame kicks that flip sign every frame; no hand-held float.
export const FPS = 30;
export const TOTAL = 5400;
export const D0 = 6.0; // bank top + deck height (m)
export const HALF = 27; // towers at z = +-27, span 54 m
export const FILES = [-1.65, -0.55, 0.55, 1.65];
export const ROW_GAP = 1.3;
export const COUNT = 74;
export const PARK: V3 = [70, D0, -75]; // swing pivot base (x, ground y, z)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- story physics (tau = story time in seconds) ----------------
export const front = (tau: number) => 26 - 1.6 * (tau - 4.4); // z of the front row, marching toward -z
export const marchPhase = (tau: number) => ((tau % 1) + 1) % 1; // 1 Hz cycle = 2 steps/s, footfalls at 0 and 0.5
export const SNAP = 34.62, DROP0 = 36.35, DROP1 = 36.95;
export const amp = (tau: number) =>
  lin([[14.85, 0], [17.8, 0.07], [21.4, 0.13], [27.4, 0.26], [33.0, 0.46], [SNAP, 0.55], [SNAP + 0.35, 0.0]], tau);
export const stomp = (tau: number) => lin([[21.4, 1.0], [27.4, 1.35], [33, 1.5]], tau); // "a little harder every step"
export const shapeZ = (z: number) => (Math.abs(z) < HALF ? Math.cos((Math.PI * z) / (2 * HALF)) : 0);
export const dropW = (z: number) => smooth((20 - z) / 26); // 1 on the near half, 0 at the far tower
export const dropU = (tau: number) => (tau < DROP0 ? 0 : Math.min(1, ((tau - DROP0) / (DROP1 - DROP0)) ** 2));
export const DROP_H = 6.6;

export type BridgeState = { bounce: number; drop: number; snap: number; collapsed: boolean };
export const deckY = (z: number, b: BridgeState) => D0 + b.bounce * shapeZ(z) - b.drop * DROP_H * dropW(z);

// ---------------- shots ----------------
export type Light = "day" | "golden" | "night";
export type Crowd = "march" | "fall" | "water" | "bank" | "tourists" | "none" | "street" | "quiet";
export type ShotDef = { id: number; a: number; b: number; scene?: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 160, scene: 1, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 2, a: 160, b: 320, scene: 1, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 3, a: 320, b: 470, scene: 1, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 4, a: 470, b: 580, scene: 1, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 5, a: 580, b: 675, scene: 1, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 6, a: 675, b: 830, scene: 2, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 7, a: 830, b: 1000, scene: 2, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 8, a: 1000, b: 1170, scene: 2, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 9, a: 1170, b: 1280, scene: 2, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 10, a: 1280, b: 1350, scene: 2, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 11, a: 1350, b: 1520, scene: 3, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 12, a: 1520, b: 1680, scene: 3, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 13, a: 1680, b: 1830, scene: 3, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 14, a: 1830, b: 1950, scene: 3, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 15, a: 1950, b: 2025, scene: 3, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 16, a: 2025, b: 2170, scene: 4, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 17, a: 2170, b: 2330, scene: 4, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 18, a: 2330, b: 2500, scene: 4, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 19, a: 2500, b: 2620, scene: 4, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 20, a: 2620, b: 2700, scene: 4, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 21, a: 2700, b: 2860, scene: 5, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 22, a: 2860, b: 3030, scene: 5, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 23, a: 3030, b: 3180, scene: 5, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 24, a: 3180, b: 3300, scene: 5, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 25, a: 3300, b: 3375, scene: 5, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 26, a: 3375, b: 3540, scene: 6, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 27, a: 3540, b: 3700, scene: 6, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 28, a: 3700, b: 3860, scene: 6, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 29, a: 3860, b: 4050, scene: 6, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 30, a: 4050, b: 4200, scene: 7, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 31, a: 4200, b: 4350, scene: 7, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 32, a: 4350, b: 4480, scene: 7, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 33, a: 4480, b: 4600, scene: 7, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 34, a: 4600, b: 4725, scene: 7, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 35, a: 4725, b: 4880, scene: 8, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 36, a: 4880, b: 5030, scene: 8, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 37, a: 5030, b: 5170, scene: 8, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 38, a: 5170, b: 5300, scene: 8, light: "night", crowd: "quiet", tau: (t) => t },
  { id: 39, a: 5300, b: 5400, scene: 8, light: "night", crowd: "quiet", tau: (t) => t },
];
/** crossfades (frames) at place/time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 6: 8, 11: 8, 16: 8, 21: 8, 26: 8, 30: 8, 35: 8 };
export const FLASH_AT = -1000;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** layers to draw at frame f: base shot, plus the next shot fading in during a crossfade */
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

export const bridgeState = (id: number, t: number): BridgeState => {
  const s = SHOTS[id - 1];
  const tau = s.tau(t);
  if (id === 9 || id === 10 || id === 14) return { bounce: 0, drop: 1, snap: 1, collapsed: true };
  if (id === 11) return { bounce: 0.75 * Math.sin(2 * Math.PI * 0.7 * (t - 43.4)), drop: 0, snap: 0, collapsed: false };
  if (id === 12 || id === 15) return { bounce: 0, drop: 0, snap: 0, collapsed: false };
  const bounce = -amp(tau) * Math.cos(4 * Math.PI * marchPhase(tau));
  if (id === 8) return { bounce, drop: dropU(tau), snap: clamp01((tau - SNAP) / 0.7), collapsed: tau >= DROP1 };
  return { bounce, drop: 0, snap: 0, collapsed: false };
};

// ---------------- camera ----------------
// Grammar (motion.md): every move is a symmetric smootherstep glide of 18-40 f (peak speed = 1.875 x distance / dur,
// so dur >= 0.075 x the move in 720p px keeps the peak near the reference 14-25 px/f); a reframe bigger than about
// half a frame width or 40 % zoom is a hard cut on its key frame. Glides are centred on the old key frame (the
// whoosh in the sound mix peaks there), so a glide key starts dur/2 earlier. Holds push in (dolly toward the look
// point or a fov zoom near walls/towers): 0.15-0.35 %/f, ~0.6 %/f for ~35 f on the punch words. Rolls of 4-8 deg
// over >= 18 f on emphasis beats, held tilt <= 0.07 rad.
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
/** reference camera ease: symmetric smootherstep (attack = release, ~10 f each on a 23 f move) */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const Fz = (id: number, f: number) => front(SHOTS[id - 1].tau(T(f)));
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (with 8 f soft edges) for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: camera slides toward the look point by factor k */
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
/** zoom push (camera stays put, for lenses next to towers / houses): tan(fov/2) shrinks by k */
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
/** a roll-only move on top of an existing framing */
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

// near-left anchorage where the bolt lives, and the free end of the snapped backstay
export const ANCHOR: V3 = [-2.7, D0 + 0.62, -37];
export const snapEnd = (snap: number): V3 => {
  const u = easeOut(snap);
  return [ANCHOR[0] - 0.6 * u, ANCHOR[1] + 5.5 * u - 2.0 * u * u, ANCHOR[2] + 4.5 * u];
};

// ---- framings (f -> camera); each pushes in from the frame its key starts ----
// shot 1 (hook, flash-forward): wide 3/4 front -> eye-level MS of the front row (was 0.6 m, now 1.4 m) -> boot level
const S1a = (f: number) => { const F = Fz(1, f); return dolly([7.5, D0 + 2.6, F - 13], [0, D0 + 2.4, F + 5], pushK(f, 0, 0.0025), { fov: 44 }); };
const S1b = (f: number) => { const F = Fz(1, f); return dolly([1.4, D0 + 1.4, F - 7.2], [0, D0 + 1.7, F + 1.5], pushK(f, 30, 0.002), { fov: 40, roll: -0.04 }); };
const S1c = (f: number) => { const F = Fz(1, f); return dolly([-0.9, D0 + 0.4, F - 4.2], [0, D0 + 0.55, F + 0.8], pushK(f, 72, 0.003), { fov: 38, roll: 0.04 }); };
// shot 2 (town aerial): zoom pushes (the last framing sits just behind the near tower); punch on "pride of the whole town"
const S2a = (f: number) => zoom([17, 13, -52], [0, 9, 4], 44, pushK(f, 126, 0.002));
const S2b = (f: number) => zoom([10, 10.5, -42], [0, 8, 8], 42, pushK(f, 181, 0.002));
const S2c = (f: number) => zoom([5, 10, -31], [0, 8.6, 30], 40, pushK(f, 237, 0.0015, 0.006, 35));
// shot 3: low front of the column -> boots CU ("every boot")
const S3a = (f: number) => { const F = Fz(3, f); return dolly([1.1, D0 + 1.45, F - 6.2], [0, D0 + 1.3, F + 0.6], pushK(f, 283, 0.0025)); };
const S3b = (f: number) => { const F = Fz(3, f); return dolly([0.5, D0 + 0.36, F - 3.5], [0, D0 + 0.3, F + 0.4], pushK(f, 333, 0.0018), { fov: 36 }); };
// shot 4: side view, then lower and closer on "bouncing" (punch push + roll)
const S4a = (f: number) => { const F = Fz(4, f); return dolly([13, D0 + 2.4, F + 7], [0, D0 + 1.2, F + 7], pushK(f, 444, 0.002)); };
const S4b = (f: number) => { const F = Fz(4, f); return dolly([9.5, D0 + 1.2, F + 5.5], [0, D0 + 0.95, F + 5.5], pushK(f, 497, 0.0015, 0.006, 30), { fov: 38, roll: -0.035 }); };
// shot 5: MS of the front row faces, closer on "these guys think it's hilarious" (roll)
const S5a = (f: number) => { const F = Fz(5, f); return dolly([0.3, D0 + 1.8, F - 4.7], [0, D0 + 1.55, F + 1.2], pushK(f, 534, 0.0025), { fov: 38 }); };
const S5b = (f: number) => { const F = Fz(5, f); return dolly([-0.5, D0 + 1.7, F - 3.5], [0, D0 + 1.6, F + 0.6], pushK(f, 576, 0.002), { fov: 36, roll: 0.04 }); };
// shot 6: whistler CU -> high wide over the column -> low 3/4 front ("a little harder every step")
const S6a = (f: number) => { const F = Fz(6, f); return dolly([0.8, D0 + 1.95, F - 2.5], [0.55, D0 + 1.85, F], pushK(f, 643, 0.003), { fov: 34 }); };
const S6b = (f: number) => { const F = Fz(6, f); return dolly([5.5, D0 + 5.5, F - 9], [0, D0 + 0.8, F + 7], pushK(f, 717, 0.002), { fov: 44, roll: -0.03 }); };
const S6c = (f: number) => { const F = Fz(6, f); return zoom([3, D0 + 1.1, F - 6.2], [0, D0 + 0.8, F + 2], 40, pushK(f, 754, 0.003), { roll: 0.04 }); }; // zoom: the lens rides 0.38 m outside the hangers
// shot 7: wide ahead of the column (was 0.7 m, now 1.4 m) -> chain close-up -> MS of the nervous front row
const S7a = (f: number) => { const F = Fz(7, f); return zoom([-3.0, D0 + 1.4, F - 11], [0, D0 + 1.7, F + 3], 46, pushK(f, 823, 0.002), { roll: -0.03 }); }; // zoom: outside the hangers
const S7b = (f: number) => { const F = Fz(7, f); return dolly([-5.4, D0 + 4.6, F - 2.0], [-2.7, D0 + 3.4, F + 2.5], pushK(f, 871, 0.003), { fov: 40, roll: 0.02 }); };
const S7c = (f: number) => { const F = Fz(7, f); return dolly([0, D0 + 1.8, F - 3.7], [0, D0 + 1.75, F + 0.3], pushK(f, 925, 0.0025), { fov: 36 }); };
// shot 8: anchor insert (punch on "a single bolt"), snap follow, aerial, down at the water
const S8a = (f: number) => dolly([-2.35, D0 + 1.25, -38.9], [ANCHOR[0], ANCHOR[1] + 0.3, ANCHOR[2]], pushK(f, 987, 0.0025, 0.006, 35), { fov: 34 });
const S8b = (f: number) => { const u = glide((f - 1039) / 22); return { pos: [0.9, D0 + 2.2 + 0.3 * u, -41.2 - 0.4 * u] as V3, look: [-2.9 - 0.2 * u, ANCHOR[1] + 1.6 + 1.0 * u, -35 + 1.2 * u] as V3, fov: 38, roll: 0.04 }; };
const S8c = (f: number) => dolly([4.5, 15, -45], [0, 3.2, -14], pushK(f, 1062, 0.0025), { fov: 42 });
const S8d = (f: number) => dolly([7.5, 2.4, -25], [0, 2.0, -17.5], pushK(f, 1099, 0.002), { fov: 44, roll: -0.04 });
// shots 9-10 share one camera (no visible cut at 1212): sitters in the river, closer on "Unluckily" (roll)
const S9a = (f: number) => dolly([1.5, 0.55, -24.6], [0, 0.62, -18], pushK(f, 1128, 0.0018), { fov: 40, roll: -0.03 }); // lens at face height, 3 m from the first row
const S10a = (f: number) => dolly([0.9, 0.5, -24.2], [0, 0.65, -19], pushK(f, 1208, 0.0018), { fov: 37, roll: 0.04 });
// shot 11: golden sway wide (zoom: the lens sits just behind the riverfront houses)
const S11a = (f: number) => zoom([14, 10.5, -47], [-1, 7, -4], 40, pushK(f, 1295, 0.0016));
// shot 12: the park swing
const S12a = (f: number) => dolly([PARK[0] + 0.55, D0 + 1.5, PARK[2] - 8], [PARK[0] + 0.55, D0 + 1.75, PARK[2]], pushK(f, 1405, 0.001), { fov: 40 });
// 3/4 from the parent's side so the swing's near A-frame passes behind the parent, not across them
const S12b = (f: number) => dolly([PARK[0] - 1.6, D0 + 1.9, PARK[2] - 9.5], [PARK[0] + 0.4, D0 + 1.95, PARK[2]], pushK(f, 1546, 0.0015), { fov: 42 });
// shot 13: golden march side view, lens ~2.45 m over the deck and 3-4 m outside the rail: the near rail crosses the near
// file at 0.5-0.8 m (legs) and misses the far file; the chain (2.5 m at mid-span) passes over the shakos
// then closer on "pushing"
const S13a = (f: number) => { const F = Fz(13, f); return dolly([5.75, D0 + 2.45, F + 3.1], [0, D0 + 1.5, F + 6.5], pushK(f, 1614, 0.002), { fov: 44 }); }; // 3/4 from ahead: files spread, no hat totem
const S13b = (f: number) => { const F = Fz(13, f); return dolly([4.8, D0 + 2.45, F + 4], [0, D0 + 1.3, F + 4], pushK(f, 1685, 0.0025), { fov: 40 }); };
// shot 14: dazed soldiers on the bank, then the officer at the sign (kicks on the hammer blows)
const S14a = (f: number) => dolly([-4.7, D0 + 1.5, -40.4], [-4.6, D0 + 0.85, -33], pushK(f, 1729, 0.002), { fov: 42 });
const S14b = (f: number) => zoom([1.3, D0 + 1.6, -36.6], [2.9, D0 + 1.3, -31.2], 42, pushK(f, 1770, 0.0025, 0.004, 24)); // 0.4 %/f push eased (8 f) into a 0.25 %/f creep by the first blow: no frozen hold between the blows
// shot 15: tourists on the rebuilt bridge, punch on "the best drilled soldiers", crane out to the end
const S15a = (f: number) => dolly([1.7, D0 + 1.75, -15.5], [0, D0 + 1.5, -9], pushK(f, 1857, 0.0025), { fov: 40 });
const S15b = (f: number) => dolly([-1.3, D0 + 1.6, -13], [0, D0 + 1.5, -7.5], pushK(f, 1890, 0.0015, 0.006, 32), { fov: 38 });
/** crane out: a curved path (quadratic Bezier over the near chain, 1.2 m above it) so the lens never threads the hangers */
const CRANE: V3[] = [[0, 18, -16], [17, 15, -44], [0, 7, 2]];
const S15c = (f: number): Shot => {
  const a = S15b(1932), s = glide((f - 1932) / 93), r = 1 - s, [C, B, L] = CRANE;
  return { pos: [0, 1, 2].map((i) => r * r * a.pos[i] + 2 * s * r * C[i] + s * s * B[i]) as V3,
    look: [0, 1, 2].map((i) => a.look[i] + (L[i] - a.look[i]) * s) as V3, fov: (a.fov ?? 40) + (44 - (a.fov ?? 40)) * s, roll: 0 };
};

// ---- THE QUIET ONES: eight scenes of 675 frames on the same night street. Framings: wide, close, very close,
// high, low, over-shoulder, from behind - no framing repeats inside a scene.
const Q1 = (f: number) => dolly([26, D0 + 3.6, 58.4], [44, D0 + 1.0, 61.6], pushK(f, 0, 0.0011), { fov: 50, roll: 0.0 }); // scene 1: wide high
const Q2 = (f: number) => dolly([36, D0 + 1.6, 57.0], [44, D0 + 1.2, 61.4], pushK(f, 160, 0.0013), { fov: 38, roll: -0.02 }); // scene 1: track side
const Q3 = (f: number) => dolly([43.2, D0 + 0.9, 59.2], [44.2, D0 + 1.0, 61.2], pushK(f, 320, 0.0011), { fov: 30, roll: 0.015 }); // scene 1: close hands
const Q4 = (f: number) => dolly([43.6, D0 + 1.7, 60.0], [44.3, D0 + 1.75, 61.3], pushK(f, 470, 0.0009), { fov: 24, roll: 0.0 }); // scene 1: very close face
const Q5 = (f: number) => dolly([56, D0 + 1.9, 64.6], [44, D0 + 1.2, 61.4], pushK(f, 580, 0.0012), { fov: 44, roll: 0.02 }); // scene 1: wide behind
const Q6 = (f: number) => dolly([58.6, D0 + 1.5, 59.4], [56.0, D0 + 1.4, 62.4], pushK(f, 675, 0.0012), { fov: 34, roll: -0.03 }); // scene 2: over shoulder fight
const Q7 = (f: number) => dolly([55.4, D0 + 1.3, 59.0], [57.2, D0 + 1.6, 62.2], pushK(f, 830, 0.001), { fov: 28, roll: 0.02 }); // scene 2: phones close
const Q8 = (f: number) => dolly([50.0, D0 + 1.5, 57.6], [55.6, D0 + 1.2, 61.8], pushK(f, 1000, 0.0013), { fov: 38, roll: 0.0 }); // scene 2: he walks in
const Q9 = (f: number) => dolly([55.2, D0 + 0.6, 58.4], [56.0, D0 + 1.2, 62.0], pushK(f, 1170, 0.0011), { fov: 42, roll: -0.02 }); // scene 2: low wide stand
const Q10 = (f: number) => dolly([55.0, D0 + 1.6, 59.6], [56.2, D0 + 1.5, 62.2], pushK(f, 1280, 0.0009), { fov: 26, roll: 0.02 }); // scene 2: faces close
const Q11 = (f: number) => dolly([33.0, D0 + 1.9, 60.4], [30.0, D0 + 0.9, 66.2], pushK(f, 1350, 0.0011), { fov: 40, roll: 0.0 }); // scene 3: fountain wide
const Q12 = (f: number) => dolly([30.0, D0 + 1.9, 64.6], [30.0, D0 + 0.3, 66.4], pushK(f, 1520, 0.001), { fov: 30, roll: 0.0 }); // scene 3: coin top down
const Q13 = (f: number) => dolly([30.6, D0 + 0.8, 65.0], [30.0, D0 + 0.4, 66.3], pushK(f, 1680, 0.001), { fov: 26, roll: -0.02 }); // scene 3: hands close
const Q14 = (f: number) => dolly([31.6, D0 + 1.4, 65.2], [30.0, D0 + 1.0, 66.4], pushK(f, 1830, 0.001), { fov: 30, roll: 0.015 }); // scene 3: over shoulder give
const Q15 = (f: number) => dolly([34.0, D0 + 2.2, 63.4], [30.4, D0 + 0.9, 66.0], pushK(f, 1950, 0.0012), { fov: 42, roll: -0.02 }); // scene 3: she runs wide
const Q16 = (f: number) => dolly([42.2, D0 + 0.8, 58.8], [41.6, D0 + 0.5, 61.4], pushK(f, 2025, 0.001), { fov: 28, roll: 0.0 }); // scene 4: bag splits close
const Q17 = (f: number) => dolly([40.4, D0 + 0.35, 60.2], [43.4, D0 + 0.25, 61.6], pushK(f, 2170, 0.0011), { fov: 34, roll: 0.02 }); // scene 4: oranges ground
const Q18 = (f: number) => dolly([43.4, D0 + 1.3, 58.4], [42.2, D0 + 0.6, 61.4], pushK(f, 2330, 0.0011), { fov: 32, roll: -0.02 }); // scene 4: he kneels
const Q19 = (f: number) => dolly([37.0, D0 + 2.0, 57.2], [43.0, D0 + 1.0, 61.6], pushK(f, 2500, 0.001), { fov: 44, roll: 0.0 }); // scene 4: people pass wide
const Q20 = (f: number) => dolly([42.6, D0 + 0.9, 59.6], [42.2, D0 + 0.6, 61.4], pushK(f, 2620, 0.0009), { fov: 26, roll: 0.015 }); // scene 4: last orange close
const Q21 = (f: number) => dolly([64.0, D0 + 4.4, 56.6], [68.0, D0 + 1.0, 62.0], pushK(f, 2700, 0.0011), { fov: 50, roll: 0.0 }); // scene 5: rain wide high
const Q22 = (f: number) => dolly([68.4, D0 + 1.6, 58.6], [69.6, D0 + 1.0, 62.4], pushK(f, 2860, 0.0011), { fov: 34, roll: -0.02 }); // scene 5: woman child med
const Q23 = (f: number) => dolly([67.6, D0 + 1.7, 59.4], [68.6, D0 + 1.5, 62.2], pushK(f, 3030, 0.001), { fov: 28, roll: 0.02 }); // scene 5: jacket off close
const Q24 = (f: number) => dolly([68.2, D0 + 1.4, 58.8], [69.8, D0 + 1.1, 62.6], pushK(f, 3180, 0.001), { fov: 32, roll: 0.0 }); // scene 5: covers them over shoulder
const Q25 = (f: number) => dolly([73.0, D0 + 1.8, 58.0], [68.0, D0 + 1.2, 62.2], pushK(f, 3300, 0.0012), { fov: 42, roll: -0.02 }); // scene 5: walks on wide
const Q26 = (f: number) => dolly([70.0, D0 + 2.2, 55.6], [74.0, D0 + 0.9, 57.6], pushK(f, 3375, 0.001), { fov: 40, roll: 0.0 }); // scene 6: bench wide
const Q27 = (f: number) => dolly([73.2, D0 + 1.4, 56.2], [74.0, D0 + 1.0, 57.6], pushK(f, 3540, 0.0009), { fov: 26, roll: 0.02 }); // scene 6: he eats close
const Q28 = (f: number) => dolly([78.0, D0 + 4.0, 58.4], [74.0, D0 + 0.9, 57.8], pushK(f, 3700, 0.001), { fov: 48, roll: -0.02 }); // scene 6: empty street high
const Q29 = (f: number) => dolly([74.0, D0 + 1.45, 59.7], [74.0, D0 + 1.28, 57.6], pushK(f, 3860, 0.0007), { fov: 24, roll: 0.0 }); // scene 6: tired face very close
const Q30 = (f: number) => dolly([79.6, D0 + 1.95, 61.7], [74.4, D0 + 1.0, 58.0], pushK(f, 4050, 0.0010), { fov: 36, roll: 0.0 }); // scene 7: she runs toward
const Q31 = (f: number) => dolly([78.6, D0 + 1.35, 59.9], [74.9, D0 + 1.0, 58.1], pushK(f, 4200, 0.0008), { fov: 34, roll: -0.01 }); // scene 7: she stops med
const Q32 = (f: number) => dolly([76.9, D0 + 1.1, 60.2], [75.2, D0 + 0.95, 58.7], pushK(f, 4350, 0.0007), { fov: 30, roll: 0.01 }); // scene 7: coin in hand close
const Q33 = (f: number) => dolly([77.8, D0 + 1.75, 60.6], [74.4, D0 + 1.0, 57.9], pushK(f, 4480, 0.0010), { fov: 40, roll: 0.0 }); // scene 7: she runs off wide
const Q34 = (f: number) => dolly([75.9, D0 + 1.3, 59.4], [74.2, D0 + 1.1, 57.6], pushK(f, 4600, 0.0007), { fov: 26, roll: 0.0 }); // scene 7: his hand very close
const Q35 = (f: number) => dolly([78.0, D0 + 1.9, 57.4], [74.0, D0 + 1.1, 57.8], pushK(f, 4725, 0.0011), { fov: 40, roll: 0.0 }); // scene 8: he stands wide
const Q36 = (f: number) => dolly([82.4, D0 + 1.3, 60.0], [84.2, D0 + 0.5, 57.2], pushK(f, 4880, 0.001), { fov: 34, roll: -0.02 }); // scene 8: sleeping man med
const Q37 = (f: number) => dolly([83.4, D0 + 0.9, 59.0], [84.85, D0 + 0.3, 57.05], pushK(f, 5030, 0.0008), { fov: 26, roll: 0.012 }); // scene 8: cup close
const Q38 = (f: number) => dolly([88.0, D0 + 1.8, 58.0], [86.0, D0 + 1.0, 61.4], pushK(f, 5170, 0.0012), { fov: 42, roll: 0.0 }); // scene 8: walks into crowd wide
const Q39 = (f: number) => dolly([90.0, D0 + 5.0, 56.0], [84.0, D0 + 0.9, 60.4], pushK(f, 5300, 0.0014), { fov: 52, roll: -0.02 }); // scene 8: pull out high
const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: Q1 }],
  2: [{ f: 160, s: Q2 }],
  3: [{ f: 320, s: Q3 }],
  4: [{ f: 470, s: Q4 }],
  5: [{ f: 580, s: Q5 }],
  6: [{ f: 675, s: Q6 }],
  7: [{ f: 830, s: Q7 }],
  8: [{ f: 1000, s: Q8 }],
  9: [{ f: 1170, s: Q9 }],
  10: [{ f: 1280, s: Q10 }],
  11: [{ f: 1350, s: Q11 }],
  12: [{ f: 1520, s: Q12 }],
  13: [{ f: 1680, s: Q13 }],
  14: [{ f: 1830, s: Q14 }],
  15: [{ f: 1950, s: Q15 }],
  16: [{ f: 2025, s: Q16 }],
  17: [{ f: 2170, s: Q17 }],
  18: [{ f: 2330, s: Q18 }],
  19: [{ f: 2500, s: Q19 }],
  20: [{ f: 2620, s: Q20 }],
  21: [{ f: 2700, s: Q21 }],
  22: [{ f: 2860, s: Q22 }],
  23: [{ f: 3030, s: Q23 }],
  24: [{ f: 3180, s: Q24 }],
  25: [{ f: 3300, s: Q25 }],
  26: [{ f: 3375, s: Q26 }],
  27: [{ f: 3540, s: Q27 }],
  28: [{ f: 3700, s: Q28 }],
  29: [{ f: 3860, s: Q29 }],
  30: [{ f: 4050, s: Q30 }],
  31: [{ f: 4200, s: Q31 }],
  32: [{ f: 4350, s: Q32 }],
  33: [{ f: 4480, s: Q33 }],
  34: [{ f: 4600, s: Q34 }],
  35: [{ f: 4725, s: Q35 }],
  36: [{ f: 4880, s: Q36 }],
  37: [{ f: 5030, s: Q37 }],
  38: [{ f: 5170, s: Q38 }],
  39: [{ f: 5300, s: Q39 }],
};

// impact kicks (reference v14): the image offset flips sign every frame (~3 px at 720p per unit), decays to 0 in
// 7 f, roll +-0.23 deg per unit; they start on the first frame at/after the event. No hand-held float.
const KICKS: [number, number][] = [[SNAP, 1], [DROP1, 1.6], [59.79, 0.5], [60.33, 0.5], [61.69, 0.7]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a; // metres at the look distance for 3 px x a
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
/** frame at which the current key's move has finished (for picking billboard views per key, not per frame) */
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens: depth of field + foreground framing ----------------
/** Lens blur per shot (thin lens). cInf = blur-disc radius in px at 1080x1920 for things at infinity; 0 = all sharp.
 *  Reference: DOF on in ~1/3 of shots; when on, background sigma720 CU 4.2, MS 4.0, FS 2.7, WS 1.9,
 *  foreground objects 4-8 (disc radius at 1080p = 3 x sigma720). Establishing/wide/most full shots stay sharp.
 *  Entries switch on cuts (no dur) or ramp with the camera glide they share f/dur with. focus = world point (else the
 *  camera look point). */
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const eyes = (id: number) => (f: number): V3 => [0, D0 + 1.6, Fz(id, f)];
const boots = (id: number) => (f: number): V3 => [0, D0 + 0.3, Fz(id, f)];
export const DOF: Dof[] = [
  { f: 0, cInf: 8 },
  { f: 160, cInf: 10 },
  { f: 320, cInf: 14 },
  { f: 470, cInf: 16 },
  { f: 580, cInf: 9 },
  { f: 675, cInf: 12 },
  { f: 830, cInf: 15 },
  { f: 1000, cInf: 9 },
  { f: 1170, cInf: 11 },
  { f: 1280, cInf: 16 },
  { f: 1350, cInf: 9 },
  { f: 1520, cInf: 15 },
  { f: 1680, cInf: 16 },
  { f: 1830, cInf: 13 },
  { f: 1950, cInf: 9 },
  { f: 2025, cInf: 15 },
  { f: 2170, cInf: 12 },
  { f: 2330, cInf: 12 },
  { f: 2500, cInf: 9 },
  { f: 2620, cInf: 16 },
  { f: 2700, cInf: 8 },
  { f: 2860, cInf: 12 },
  { f: 3030, cInf: 14 },
  { f: 3180, cInf: 12 },
  { f: 3300, cInf: 9 },
  { f: 3375, cInf: 10 },
  { f: 3540, cInf: 15 },
  { f: 3700, cInf: 8 },
  { f: 3860, cInf: 16 },
  { f: 4050, cInf: 11 },
  { f: 4200, cInf: 15 },
  { f: 4350, cInf: 16 },
  { f: 4480, cInf: 9 },
  { f: 4600, cInf: 12 },
  { f: 4725, cInf: 16 },
  { f: 4880, cInf: 16 },
  { f: 5030, cInf: 10 },
  { f: 5170, cInf: 9 },
  { f: 5300, cInf: 11 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
/** what the lens focuses on (DOF): the DOF table's focus point, else the camera look point */
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

/** near framing objects: visible while a <= f < b; kit = a GLB name accepted by build.ts prop() */
// pos = base point (prop()'s x, y, z: the model's base sits on y), s = height in metres (prop()'s h), yaw in radians.
// They sit at 0.3-0.5 x the focus distance and cover 10-25 % of one frame edge, never a face; they are meant to be
// in front of the lens, so build them outside prop()'s sight-line test.
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
