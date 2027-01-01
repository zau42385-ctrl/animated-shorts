import { THREE, SHOTS, camAt, D0, heroAt, scoreShot, kid7, maxDist } from "./frame-common";
const only = process.argv.slice(2).map(Number);
for (const s of SHOTS) {
  if (only.length && !only.includes(s.id)) continue;
  const scene = s.scene ?? 1;
  const h0 = heroAt(scene, s.a), h1 = heroAt(scene, s.b);
  const travel = Math.hypot(h1[0] - h0[0], h1[1] - h0[1]);
  const c0 = camAt(s.id, s.a + 10);
  const hm = (s.id === 36 ? [84.2, 57.2] : heroAt(scene, (s.a + s.b) / 2)) as [number, number];
  const p0 = new THREE.Vector3(...c0.pos), l0 = new THREE.Vector3(hm[0], D0 + (s.id === 36 ? 0.55 : 1.2), hm[1]);
  const maxD = maxDist(s.id);
  let best = Infinity, line = "";
  // --- static candidates ---
  // the real shot keeps its dolly push: shrink the lens-to-look distance by the same factor the current camera does
  const b0 = camAt(s.id, s.a + 10);
  const dBase = new THREE.Vector3(...b0.pos).distanceTo(new THREE.Vector3(...b0.look));
  const kAt = (f: number) => { const c = camAt(s.id, f); return new THREE.Vector3(...c.pos).distanceTo(new THREE.Vector3(...c.look)) / Math.max(1e-6, dBase); };
  const staticCam = (p: THREE.Vector3, l: THREE.Vector3, fov: number) => (f: number) => ({ pos: l.clone().add(p.clone().sub(l).multiplyScalar(kAt(f))), look: l, fov });
  const sc0 = scoreShot(s.id, staticCam(p0, l0, c0.fov), maxD, 8);
  if (sc0 === 0) { console.log(`${s.id}\tKEEP\t0\t0,0,0\t0,0,0\t${c0.fov}`); continue; }
  best = sc0; line = `STATIC\t${p0.x.toFixed(2)},${p0.y.toFixed(2)},${p0.z.toFixed(2)}\t${l0.x.toFixed(2)},${l0.y.toFixed(2)},${l0.z.toFixed(2)}\t${c0.fov}`;
  if (scene === 7 && s.id === 30) {
    const kaz = Math.atan2(p0.z - 58.1, p0.x - 74.9);
    for (let ai = -2; ai <= 2; ai++) {
      const az = kaz + (ai * Math.PI) / 7;
      for (const dd of [3.4, 4.6, 6.0, 7.5]) for (const hy of [1.45, 2.2]) for (const fv of [32, 40, 50]) {
        const dx = Math.cos(az) * dd, dz = Math.sin(az) * dd;
        const cam = (f: number) => { const kx = kid7(f / 30 - 135); return { pos: new THREE.Vector3(kx + dx, D0 + hy, 58.1 + dz), look: new THREE.Vector3(kx, D0 + 1.0, 58.1), fov: fv }; };
        const sc = scoreShot(s.id, cam, maxD, 4) + Math.abs(ai) * 0.3 + (hy - 1.4) * 0.8;
        if (sc < best) { best = sc; line = `TRACKKID\t${dx.toFixed(2)},${hy.toFixed(2)},${dz.toFixed(2)}\t0,0,0\t${fv}`; }
      }
    }
  }
  if (travel > 2.0 || s.id === 38 || s.id === 36) {
    // --- tracking: camera rides with the hero at a fixed offset ---
    const baseAz = Math.atan2(p0.z - (h0[1]), p0.x - h0[0]);
    for (let ai = -2; ai <= 2; ai++) {
      const az = baseAz + (ai * Math.PI) / 7;
      for (const dd of [3.0, 4.4, 6.0, 7.5]) for (const hy of [1.45, 2.0, 2.9, 3.4]) for (const fv of [24, 32, 40, 48]) {
        const dx = Math.cos(az) * dd, dz = Math.sin(az) * dd;
        const cam = (f: number) => { const [hx, hz] = heroAt(scene, f); return { pos: new THREE.Vector3(hx + dx, D0 + hy, hz + dz), look: new THREE.Vector3(hx, D0 + 1.2, hz), fov: fv }; };
        const sc = scoreShot(s.id, cam, maxD, 4) + Math.abs(ai) * 0.3 + (hy - 1.4) * 0.8 + Math.abs(fv - c0.fov) * 0.05;
        if (sc < best) { best = sc; line = `TRACK\t${dx.toFixed(2)},${hy.toFixed(2)},${dz.toFixed(2)}\t0,0,0\t${fv}`; }
      }
    }
  } else {
    for (const dd of [2.8, 4.0, 6.0]) for (const hy of [1.45, 2.0, 2.9]) for (const fv of [24, 32, 40]) for (let ai = -2; ai <= 2; ai++) {
      const az = Math.atan2(p0.z - l0.z, p0.x - l0.x) + (ai * Math.PI) / 9;
      const p = new THREE.Vector3(l0.x + Math.cos(az) * dd, D0 + hy, l0.z + Math.sin(az) * dd);
      const sc = scoreShot(s.id, staticCam(p, l0, fv), maxD, 4) + Math.abs(ai) * 0.3 + (hy - 1.4) * 0.8 + Math.abs(fv - c0.fov) * 0.05;
      if (sc < best) { best = sc; line = `STATIC\t${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}\t${l0.x.toFixed(2)},${l0.y.toFixed(2)},${l0.z.toFixed(2)}\t${fv}`; }
    }
  }
  console.log(`${s.id}\t${line}\t${best.toFixed(1)}${best === 0 ? "\tOK" : "\tFAIL"}`);
}
