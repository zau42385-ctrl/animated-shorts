import { THREE, D0, scoreShot } from "./frame-common";
const cands: [number, number, number, number][] = [
  [84.2, 1.45, 60.0, 32], [84.2, 1.45, 59.0, 40], [82.0, 1.45, 59.2, 40], [86.5, 1.45, 59.4, 40],
  [84.2, 2.2, 60.5, 32], [81.0, 1.45, 60.0, 48], [84.2, 1.2, 58.4, 26], [86.0, 1.45, 60.0, 32],
  [83.0, 1.45, 61.0, 32], [84.2, 1.45, 61.5, 26],
];
for (const [x, hy, z, fov] of cands) {
  const p = new THREE.Vector3(x, D0 + hy, z), l = new THREE.Vector3(84.2, D0 + 0.5, 57.2);
  console.log(`${x},${hy},${z} fov${fov} -> ${scoreShot(36, () => ({ pos: p, look: l, fov }), 8, 6, 10).toFixed(1)}`);
}
