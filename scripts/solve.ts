// Camera solver: hill-climbs each shot's camera until the framing validator passes on every sampled frame.
// Rules (from the brief): no prop between lens and subject, lens not inside geometry, subject's head/body inside
// the frame with a 5 % margin, lens 1.5-8 m from the subject (14 m for the wides), camera keeps its dolly move.
import * as THREE from "three";
const anyFn: any = new Proxy(function () {}, { get: () => anyFn, apply: () => anyFn });
(globalThis as any).document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => anyFn, toDataURL: () => "" }) };
(globalThis as any).HTMLCanvasElement = function () {};
import { buildStreet } from "../src/videos/quiet/street";
import { SHOTS, camAt, D0 } from "../src/videos/quiet/story";

const MARGIN = 0.05, MIN_D = 1.5, CLEAR = 0.5, ASPECT = 1080 / 1920;
const root = new THREE.Group(); buildStreet(root); root.updateMatrixWorld(true);
const meshes: THREE.Mesh[] = []; root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) meshes.push(m); });
const rc = new THREE.Raycaster(); rc.far = 200;

type Sub = { name: string; x: number; z: number; sc: number; seated: boolean };
const kid7 = (u: number) => 79 - Math.min(1, u / 6) * 4.1 + Math.max(0, Math.min(1, (u - 15) / 4.5)) * 6.0;
function subs(scene: number, t: number): Sub[] {
  const u = t - (scene - 1) * 22.5, S = (name: string, x: number, z: number, sc = 1, seated = false): Sub => ({ name, x, z, sc, seated });
  switch (scene) {
    case 1: return [S("hero", 38 + Math.min(u * 0.55, 9), 61.6)];
    case 2: return [S("hero", 46 + Math.min(1, u / 9) * 10, 61.8)];
    case 3: { const k = Math.max(0, Math.min(1, (u - 9) / 2.5)), s2 = Math.max(0, Math.min(1, (u - 17) / 2.5));
      return [S("hero", 32.3 - k * 0.6 + s2 * 1.6, 66.4, 1, k > 0.5 && s2 < 0.5)]; }
    case 4: { const k = Math.max(0, Math.min(1, (u - 6) / 2.5)); return [S("hero", 43.4 - k * 1.0, 61.0 + k * 0.3, 1, k > 0.5)]; }
    case 5: { const g = Math.max(0, Math.min(1, (u - 14) / 6));
      return [S("hero", 68.4 - g * 1.4 + Math.max(0, u - 18) * 0.5, 61.2)]; }
    case 6: return [S("hero", 74.0, 57.4, 1, true)];
    case 7: return [S("hero", 74.0, 57.4, 1, true), S("kid", kid7(u), 58.1, 0.78)];
    default: { const g = Math.max(0, Math.min(1, (u - 6) / 8)); return [S("hero", 74.0 + g * 12, 57.6 - g * 0.2, 1, u < 4)]; }
  }
}
const headY = (s: Sub) => D0 + (s.seated ? 1.25 : 1.59) * s.sc;
const bodyY = (s: Sub) => D0 + (s.seated ? 0.75 : 0.95) * s.sc;

function occluded(a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a); const len = d.length(); d.normalize();
  rc.set(a, d); rc.far = len;
  const h = rc.intersectObjects(meshes, false)[0];
  return h && h.distance < len - 0.3;
}
function insideGeom(p: THREE.Vector3) {
  for (const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as [number,number,number][]) {
    rc.set(p, new THREE.Vector3(...d)); rc.far = CLEAR;
    if (rc.intersectObjects(meshes, false).length) return true;
  }
  return false;
}
function frameOf(pos: THREE.Vector3, look: THREE.Vector3, fov: number, p: THREE.Vector3) {
  const f = look.clone().sub(pos).normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(r, f).normalize();
  const v = p.clone().sub(pos); const z = v.dot(f);
  if (z <= 0.05) return null;
  const hh = z * Math.tan((fov * Math.PI) / 360);
  return { u: v.dot(r) / (hh * ASPECT), v: v.dot(up) / hh, z, hh };
}
const RATE: Record<number, number> = {};
function evalCam(id: number, pos: THREE.Vector3, look: THREE.Vector3, fov: number, maxD: number, step = 6) {
  const s = SHOTS[id - 1];
  let fails = 0, n = 0, worst = 0;
  for (let f = s.a + 10; f < s.b - 9; f += step) {
    const base = camAt(id, f);
    const b0 = camAt(id, s.a + 2);
    const k = new THREE.Vector3(...base.pos).distanceTo(new THREE.Vector3(...base.look)) / Math.max(1e-6, new THREE.Vector3(...b0.pos).distanceTo(new THREE.Vector3(...b0.look)));
    const p = look.clone().add(pos.clone().sub(look).multiplyScalar(k));
    const lk = look;
    n++;
    let bad = 0;
    if (insideGeom(p)) bad += 3;
    // the street corridor only: shopfronts are solid from z<56.5 and z>67.5, and no crane shots
    if (p.z < 56.6 || p.z > 67.4 || p.x < 19 || p.x > 95 || p.y > D0 + 3.6 || p.y < D0 + 0.7) bad += 10;
    for (const sb of subs(s.scene ?? 1, f / 30)) {
      const head = new THREE.Vector3(sb.x, headY(sb), sb.z), body = new THREE.Vector3(sb.x, bodyY(sb), sb.z);
      const d = p.distanceTo(body);
      if (d < MIN_D || d > maxD) bad += 3;
      if (occluded(p, head)) bad += 3;
      if (occluded(p, body)) bad += 1;
      for (const [pt, rad] of [[head, 0.32 * sb.sc], [body, 0.42 * sb.sc]] as const) {
        const fr = frameOf(p, lk, fov, pt);
        if (!fr) { bad += 3; continue; }
        const hw = rad / (fr.hh * ASPECT), hh2 = rad / fr.hh;
        const over = Math.max(Math.abs(fr.u) + hw - (1 - MARGIN), Math.abs(fr.v) + hh2 - (1 - MARGIN));
        if (over > 0) { bad += 2 + over * 4; worst = Math.max(worst, over); }
      }
    }
    fails += bad;
  }
  return fails;
}

const ARGS = process.argv.slice(2);
const only = ARGS.length ? ARGS.map(Number) : null;
for (const s of SHOTS) {
  if (only && !only.includes(s.id)) continue;
  const c0 = camAt(s.id, s.a + 2);
  const pos0 = new THREE.Vector3(...c0.pos), look0 = new THREE.Vector3(...c0.look);
  const subj0 = subs(s.scene ?? 1, (s.a + s.b) / 60)[0];
  const tgt0 = new THREE.Vector3(subj0.x, headY(subj0), subj0.z);
  const d0 = pos0.distanceTo(tgt0);
  const maxD = d0 > 8 ? 14 : 8;
  let best = evalCam(s.id, pos0, look0, c0.fov, maxD), bp = pos0, bl = look0, bf = c0.fov;
  if (best > 0) {
    const baseAz = Math.atan2(pos0.z - tgt0.z, pos0.x - tgt0.x);
    const dists = [Math.max(MIN_D + 0.6, Math.min(maxD - 1, d0 * 0.8)), Math.max(MIN_D + 0.6, Math.min(maxD - 1, d0 * 1.2))];
    const hs = [D0 + 1.45, D0 + 2.0, D0 + 2.9];
    const fovs = [24, 32, 40];
    let cand = 0, pass = 0;
    for (let ai = -3; ai <= 3; ai++) {
      const az = baseAz + (ai * Math.PI) / 9;
      for (const dd of dists) for (const hy of hs) for (const fv of fovs) {
        const p = new THREE.Vector3(tgt0.x + Math.cos(az) * dd, hy, tgt0.z + Math.sin(az) * dd);
        const lk = tgt0.clone(); lk.y = D0 + (subj0.seated ? 1.2 : 1.35);
        const sc = evalCam(s.id, p, lk, fv, maxD, 20) + Math.abs(ai) * 0.35 + Math.abs(dd - d0) * 0.15 + (hy - D0 - 1.4) * 0.9 + Math.abs(fv - c0.fov) * 0.06;
        cand++;
        if (sc < best) { best = sc; bp = p; bl = lk; bf = fv; pass++; }
      }
    }
    if (best > 0) {
      for (let ai = -4; ai <= 4; ai++) {
        const az = baseAz + (ai * Math.PI) / 8;
        for (const dd of [3.0, 5.0, 7.5, 10.5, 13.0]) for (const hy of [D0 + 1.45, D0 + 2.2, D0 + 3.2]) for (const fv of [22, 30, 40, 50]) {
          if (dd > maxD) continue;
          const p = new THREE.Vector3(tgt0.x + Math.cos(az) * dd, hy, tgt0.z + Math.sin(az) * dd);
          const lk = tgt0.clone(); lk.y = D0 + (subj0.seated ? 1.1 : 1.2);
          const sc = evalCam(s.id, p, lk, fv, maxD, 20) + Math.abs(ai) * 0.2 + (hy - D0 - 1.4) * 0.9 + Math.abs(fv - c0.fov) * 0.06;
          if (sc < best) { best = sc; bp = p; bl = lk; bf = fv; }
        }
      }
    }
    // refine the best with small moves
    for (const st of [0.5, 0.3]) for (let it = 0; it < 8; it++) {
      let imp = false;
      for (const [p2, l2, f2] of [
        [bp.clone().setX(bp.x + st), bl.clone(), bf], [bp.clone().setX(bp.x - st), bl.clone(), bf],
        [bp.clone().setZ(bp.z + st), bl.clone(), bf], [bp.clone().setZ(bp.z - st), bl.clone(), bf],
        [bp.clone().setY(bp.y + st), bl.clone(), bf], [bp.clone().setY(bp.y - st), bl.clone(), bf],
        [bp.clone(), bl.clone().setX(bl.x + st), bf], [bp.clone(), bl.clone().setX(bl.x - st), bf],
        [bp.clone(), bl.clone().setZ(bl.z + st), bf], [bp.clone(), bl.clone().setZ(bl.z - st), bf],
        [bp.clone(), bl.clone(), Math.max(16, Math.min(50, bf + 2))], [bp.clone(), bl.clone(), Math.max(16, Math.min(50, bf - 2))],
      ] as [THREE.Vector3, THREE.Vector3, number][]) {
        const sc = evalCam(s.id, p2, l2, f2, maxD, 20);
        if (sc < best - 1e-6) { best = sc; bp = p2; bl = l2; bf = f2; imp = true; }
      }
      if (!imp) break;
    }
    console.error(`shot ${s.id}: ${cand} candidates, best ${best.toFixed(1)}`);
  }
  const fin = evalCam(s.id, bp, bl, bf, maxD, 3);
  console.log(`${s.id}\t${fin === 0 ? "OK" : "FAIL"}\t${fin.toFixed(1)}\tpos[${bp.x.toFixed(2)},${bp.y.toFixed(2)},${bp.z.toFixed(2)}]\tlook[${bl.x.toFixed(2)},${bl.y.toFixed(2)},${bl.z.toFixed(2)}]\tfov${bf.toFixed(0)}\twas d${d0.toFixed(1)}\tnow d${bp.distanceTo(bl).toFixed(1)}`);
  console.error(`shot ${s.id}: ${fin === 0 ? "OK" : "FAIL " + fin.toFixed(1)}`);
}

