import { THREE, D0, scoreShot, SHOTS, heroAt } from "./frame-common";
const s = SHOTS[34];
const h = heroAt(8, (s.a + s.b) / 2);
const cands: [number, number, number, number, number][] = [
  [76.2, 1.45, 59.3, 40, 0], [76.2, 1.45, 59.3, 44, 0], [76.2, 1.45, 60.2, 44, 0], [77.5, 1.45, 60.0, 40, 0],
  [75.0, 1.45, 60.4, 44, 0], [76.2, 2.0, 60.0, 40, 0], [74.6, 1.45, 59.0, 48, 0], [78.0, 1.45, 61.0, 40, 0],
  [76.2, 1.45, 61.5, 36, 0], [73.5, 1.45, 60.5, 44, 0],
];
for (const [x, hy, z, fov] of cands) {
  const p = new THREE.Vector3(x, D0 + hy, z), l = new THREE.Vector3(h[0], D0 + 1.2, h[1]);
  console.log(`${x},${hy},${z} fov${fov} -> ${scoreShot(35, () => ({ pos: p, look: l, fov }), 8, 4, 10).toFixed(1)}`);
}
