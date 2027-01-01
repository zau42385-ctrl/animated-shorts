// A modern city street at night: asphalt, kerbs, centre line, street lights and two facing rows of shopfronts.
// Built as one static Batch so it costs one draw call per material. Everything sits on the town's ground level (D0).
import * as THREE from "three";
import { Batch, house, lam } from "./build";
import { D0 } from "./story";

/** road runs along +x; zc = centre line, half = half width; the two building rows sit outside the pavements */
export const STREET = { x0: 18, x1: 96, zc: 62, half: 3.4, walk: 2.2 };

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};

export const buildStreet = (root: THREE.Object3D) => {
  const b = new Batch();
  const { x0, x1, zc, half, walk } = STREET;
  const y = D0 + 0.02;

  // asphalt + pavements + kerbs
  b.add(box(x0, x1, y - 0.02, y, zc - half, zc + half), lam("asphalt", () => ({ color: "#23262e" })));
  for (const s of [-1, 1]) {
    b.add(box(x0, x1, y - 0.02, y + 0.13, zc + s * half, zc + s * (half + walk)), lam("pave", () => ({ color: "#4a4d55" })));
    b.add(box(x0, x1, y, y + 0.14, zc + s * half, zc + s * (half + 0.12)), lam("kerb", () => ({ color: "#6b6f78" })));
  }
  // centre line, dashes every 4 m
  for (let x = x0 + 1; x < x1 - 1; x += 4)
    b.add(box(x, x + 2, y, y + 0.012, zc - 0.07, zc + 0.07), lam("paint", () => ({ color: "#c9c6b4" })));

  // street lights on the near pavement: pole + arm + emissive head
  const poleM = lam("pole", () => ({ color: "#2f333c" }));
  const headM = lam("lamphead", () => ({ color: "#ffe9b8", emissive: "#ffd27a", emissiveIntensity: 2.2 }));
  for (let x = x0 + 6; x < x1; x += 10) {
    const z = zc - half - walk * 0.6;
    b.add(box(x - 0.09, x + 0.09, y, y + 5.6, z - 0.09, z + 0.09), poleM);
    b.add(box(x - 0.06, x + 0.06, y + 5.5, y + 5.62, z, z + 1.5), poleM);
    b.add(box(x - 0.28, x + 0.28, y + 5.34, y + 5.5, z + 1.3, z + 1.7), headM);
  }
  b.build(root);

  // shopfront rows facing each other across the street: varied widths, heights and facades
  const rows = new Batch();
  for (const side of [-1, 1]) {
    let x = x0 + 2, i = 0;
    while (x < x1 - 8) {
      const w = [6.5, 8, 9.5, 11, 7.5][(i * 3 + (side > 0 ? 1 : 0)) % 5];
      const h = [7.2, 8.6, 10.4, 12.2, 9.1, 6.8][(i * 5 + (side > 0 ? 2 : 0)) % 6];
      const zc2 = zc + side * (half + walk + 4.2);
      house(rows, x + w / 2, zc2, side > 0 ? 0 : Math.PI, w, 8, h, (i * 3 + (side > 0 ? 4 : 0)) % 8);
      x += w + [0.25, 0.4, 0.15][i % 3];
      i++;
    }
  }
  // asphalt detail: manholes, patched rectangles, a crosswalk and drain grates at the kerbs
  const dark = lam("patch", () => ({ color: "#1a1c22" }));
  const ironM = lam("grate", () => ({ color: "#3a3f48" }));
  const white = lam("zebra", () => ({ color: "#b9b6a6" }));
  for (let i = 0; i < 7; i++) {
    const cx = x0 + 8 + i * 11.5, cz = zc + ((i % 3) - 1) * 1.4;
    const g = new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14); g.translate(cx, y + 0.005, cz);
    b.add(g, ironM);
  }
  for (let i = 0; i < 9; i++) {
    const px = x0 + 5 + i * 9.3, pz = zc + ((i % 2) ? 1.9 : -1.9);
    b.add(box(px, px + 2.6 + (i % 3), y - 0.005, y + 0.008, pz - 0.9, pz + 0.9), dark);
  }
  const cw = x0 + 34;
  for (let i = -3; i <= 3; i++) b.add(box(cw, cw + 0.55, y - 0.004, y + 0.01, zc + i * 0.95 - 0.22, zc + i * 0.95 + 0.22), white);
  for (let x = x0 + 10; x < x1; x += 17) for (const s2 of [-1, 1]) b.add(box(x, x + 1.1, y - 0.004, y + 0.012, zc + s2 * half - 0.28, zc + s2 * half - 0.1), ironM);
  rows.build(root);
};
