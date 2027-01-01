// Shared framing checks for the quiet-ones street: real street geometry, CPU raycasts, no WebGL.
import * as THREE from "three";
const anyFn: any = new Proxy(function () {}, { get: () => anyFn, apply: () => anyFn });
(globalThis as any).document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => anyFn, toDataURL: () => "" }) };
(globalThis as any).HTMLCanvasElement = function () {};
import { buildStreet } from "../src/videos/quiet/street";
import { SHOTS, camAt, D0, FPS, heroAt } from "../src/videos/quiet/story";

export { THREE, SHOTS, camAt, D0, FPS, heroAt };
export const MARGIN = 0.05, MIN_D = 1.5, CLEAR = 0.5, ASPECT = 1080 / 1920;
const root = new THREE.Group(); buildStreet(root); root.updateMatrixWorld(true);
export const meshes: THREE.Mesh[] = [];
root.traverse((o) => {
  const m = o as THREE.Mesh;
  if (!m.isMesh) return;
  // double-sided for raycasts only: a single-sided box is invisible from inside, so a lens parked inside a car
  // read as "clear" before. Geometry shading is untouched (this is a throwaway headless scene).
  const mats = Array.isArray(m.material) ? m.material : [m.material];
  for (const mt of mats) if (mt) (mt as THREE.Material).side = THREE.DoubleSide;
  meshes.push(m);
});
const rc = new THREE.Raycaster(); rc.far = 200;

export type Sub = { name: string; x: number; z: number; sc: number; seated: boolean; hy?: number; by?: number };
export const kid7 = (u: number) => 79 - Math.min(1, u / 6) * 4.1 + Math.max(0, Math.min(1, (u - 15) / 4.5)) * 6.0;
export function subs(scene: number, t: number): Sub[] {
  const u = t - (scene - 1) * 22.5, S = (name: string, x: number, z: number, sc = 1, seated = false): Sub => ({ name, x, z, sc, seated });
  switch (scene) {
    case 1: return [S("hero", heroAt(1, t * FPS)[0], 61.6)];
    case 2: return [S("hero", heroAt(2, t * FPS)[0], 61.8)];
    case 3: return [S("hero", heroAt(3, t * FPS)[0], 66.4, 1, Math.sin(0) === 0 && u > 9 && u < 17)];
    case 4: return [S("hero", heroAt(4, t * FPS)[0], heroAt(4, t * FPS)[1], 1, u > 6)];
    case 5: return [S("hero", heroAt(5, t * FPS)[0], 61.2)];
    case 6: return [S("hero", 74.0, 57.4, 1, true)];
    case 7: {
      // the girl is only a framed subject while she stands beside him (u 2.5-14.5 s); before that she runs in
      // from off-screen and after it she runs out, so a held face check does not apply to her there
      const hero = S("hero", 74.0, 57.4, 1, true);
      return u > 5.5 && u < 14.5 ? [hero, S("kid", kid7(u), 58.1, 0.78)] : [hero];
    }
    default: { const h = heroAt(8, t * FPS); return [S("hero", h[0], h[1], 1, u < 4)]; }
  }
}
export const headY = (s: Sub) => D0 + (s.hy ?? (s.seated ? 1.25 : 1.59) * s.sc);
export const bodyY = (s: Sub) => D0 + (s.by ?? (s.seated ? 0.75 : 0.95) * s.sc);

export function occluded(a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a); const len = d.length(); d.normalize();
  rc.set(a, d); rc.far = len;
  const h = rc.intersectObjects(meshes, false)[0];
  return !!(h && h.distance < len - 0.3);
}
export function insideGeom(p: THREE.Vector3) {
  for (const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as [number,number,number][]) {
    rc.set(p, new THREE.Vector3(...d)); rc.far = CLEAR;
    if (rc.intersectObjects(meshes, false).length) return true;
  }
  return false;
}
export function frameOf(pos: THREE.Vector3, look: THREE.Vector3, fov: number, p: THREE.Vector3) {
  const f = look.clone().sub(pos).normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(r, f).normalize();
  const v = p.clone().sub(pos); const z = v.dot(f);
  if (z <= 0.05) return null;
  const hh = z * Math.tan((fov * Math.PI) / 360);
  return { u: v.dot(r) / (hh * ASPECT), v: v.dot(up) / hh, z, hh };
}
/** score a camera for one shot: 0 = every sampled frame passes. cam(f) returns {pos,look,fov}. */
/** the lens-to-subject ceiling per shot: the wides keep 14 m, everything else 8 m (fixed from the original framing) */
const ORIG_D: Record<number, number> = {};
export const maxDist = (id: number) => {
  if (!(id in ORIG_D)) { const c = camAt(id, SHOTS[id - 1].a + 10); ORIG_D[id] = Math.hypot(c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]); }
  return ORIG_D[id] > 8 ? 14 : 8;
};

/** every character the cast places at time t (crowd + named), before the lens push */
export function allChars(scene: number, t: number): { name: string; x: number; z: number }[] {
  const out: { name: string; x: number; z: number }[] = subs(scene, t).map((s) => ({ name: s.name, x: s.x, z: s.z }));
  const crowd = (n: number, x0: number, x1: number, seed: number) => {
    for (let i = 0; i < n; i++) {
      const sp = 0.5 + (i % 6) * 0.13;
      const x = x0 + ((i * 3.1 + t * 1.1 * sp * 4) % (x1 - x0));
      const z = 62 + (i % 2 ? 1 : -1) * (3.8 + (i % 3) * 0.5);
      out.push({ name: `c${seed}_${i}`, x, z });
    }
  };
  switch (scene) {
    case 1: crowd(22, 26, 58, 700); break;
    case 2: for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; out.push({ name: `ring${i}`, x: 56 + Math.cos(a) * 3.1, z: 62 + Math.sin(a) * 2.2 }); } break;
    case 3: crowd(10, 22, 50, 740); break;
    case 4: crowd(12, 30, 58, 760); break;
    case 5: crowd(8, 58, 82, 780); break;
    case 6: crowd(7, 60, 90, 800); break;
    case 8: crowd(16, 60, 96, 820); break;
    default: break;
  }
  return out;
}
export const LENS_CLEAR = 2.5;
/** the same radial push the cast applies, so a check here mirrors what is rendered */
export function pushed(c: { x: number; z: number }, p: THREE.Vector3) {
  const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
  return d > 1e-3 && d < LENS_CLEAR ? { x: p.x + (dx * LENS_CLEAR) / d, z: p.z + (dz * LENS_CLEAR) / d } : { x: c.x, z: c.z };
}
/** shots whose subject is not the protagonist (an insert or a passer-by beat) */
export const SUBJECT_OVERRIDE: Record<number, Sub[]> = {
  // the sleeping man lies on the ground (the billboard is rolled -90 deg, so his head points along +x)
  36: [{ name: "sleep", x: 85.05, z: 57.2, sc: 1, seated: true, hy: 0.45, by: 0.42 }],
};
export function scoreShot(id: number, cam: (f: number) => { pos: THREE.Vector3; look: THREE.Vector3; fov: number }, maxD: number, step = 6, pad = 10) {
  const s = SHOTS[id - 1];
  let bad = 0;
  for (let f = s.a + pad; f < s.b - pad + 1; f += step) {
    const { pos, look, fov } = cam(f);
    if (insideGeom(pos)) bad += 3;
    if (pos.z < 56.6 || pos.z > 67.4 || pos.x < 19 || pos.x > 95 || pos.y > D0 + 3.6 || pos.y < D0 + 0.7) bad += 10;
    for (const c of allChars(s.scene ?? 1, f / 30)) {
      const q = pushed(c, pos);
      if (Math.hypot(q.x - pos.x, q.z - pos.z) < LENS_CLEAR - 1e-3) bad += 3; // nobody may crowd the lens
    }
    for (const raw of (SUBJECT_OVERRIDE[id] ?? subs(s.scene ?? 1, f / 30))) {
      const q = pushed(raw, pos); const sb = { ...raw, x: q.x, z: q.z };
      const head = new THREE.Vector3(sb.x, headY(sb), sb.z), body = new THREE.Vector3(sb.x, bodyY(sb), sb.z);
      const d = pos.distanceTo(body);
      if (d < MIN_D || d > maxD) bad += 3;
      if (occluded(pos, head)) bad += 3;
      if (occluded(pos, body)) bad += 1;
      for (const [pt, rad] of [[head, 0.32 * sb.sc], [body, 0.42 * sb.sc]] as const) {
        const fr = frameOf(pos, look, fov, pt);
        if (!fr) { bad += 3; continue; }
        const hw = rad / (fr.hh * ASPECT), hh2 = rad / fr.hh;
        const over = Math.max(Math.abs(fr.u) + hw - (1 - MARGIN), Math.abs(fr.v) + hh2 - (1 - MARGIN));
        if (over > 0) bad += 2 + over * 4;
      }
    }
  }
  return bad;
}
