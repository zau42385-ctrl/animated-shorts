// Final gate: every shot must pass every rule. Run with `node` after esbuild bundling.
import { SHOTS, camAt, scoreShot, THREE, D0, maxDist } from "./frame-common";
let bad = 0;
for (const s of SHOTS) {
  const c0 = camAt(s.id, s.a + 10);
  const maxD = maxDist(s.id);
  const sc = scoreShot(s.id, (f) => { const c = camAt(s.id, f); return { pos: new THREE.Vector3(...c.pos), look: new THREE.Vector3(...c.look), fov: c.fov }; }, maxD, 4, 10);
  if (sc === 0) console.log(`shot ${String(s.id).padStart(2)}  OK`);
  else { bad++; console.log(`shot ${String(s.id).padStart(2)}  FAIL  score ${sc.toFixed(1)}`); }
}
console.log(`\n${SHOTS.length - bad}/${SHOTS.length} shots pass`);
