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

  // street lights on the near pavement: pole + arm + emissive head
  const poleM = lam("pole", () => ({ color: "#2f333c" }));
  const headM = lam("lamphead", () => ({ color: "#ffe9b8", emissive: "#ffd27a", emissiveIntensity: 2.2 }));
  for (let x = x0 + 6; x < x1; x += 10) {
    const z = zc - half - walk * 0.6;
    b.add(box(x - 0.09, x + 0.09, y, y + 5.6, z - 0.09, z + 0.09), poleM);
    b.add(box(x - 0.06, x + 0.06, y + 5.5, y + 5.62, z, z + 1.5), poleM);
    b.add(box(x - 0.28, x + 0.28, y + 5.34, y + 5.5, z + 1.3, z + 1.7), headM);
  }

  // ---- parked cars, street furniture and warm shop light (the street has to feel lived in) ----
  const carCols = ["#7d1f24", "#20405e", "#2d2f33", "#8a8f96", "#4a3b2a", "#1e4a3a"];
  const glass = lam("glass", () => ({ color: "#0e1420" }));
  const tyre = lam("tyre", () => ({ color: "#0d0f12" }));
  const chrome = lam("chrome", () => ({ color: "#8d949c" }));
  let ci = 0;
  for (let x = x0 + 17; x < x1 - 8; x += 13.5) {
    for (const s2 of [-1, 1]) {
      if ((ci + (s2 > 0 ? 1 : 0)) % 3 === 2) continue;      // leave gaps so the kerb is not a solid wall
      const cz = zc + s2 * (half + 0.75), L = 4.3, W = 1.8, yb = y + 0.34;
      const body = lam("car" + (ci % carCols.length), () => ({ color: carCols[ci % carCols.length] }));
      b.add(box(x, x + L, yb, yb + 0.62, cz - W / 2, cz + W / 2), body);
      b.add(box(x + 0.9, x + L - 1.0, yb + 0.62, yb + 1.22, cz - W / 2 + 0.12, cz + W / 2 - 0.12), glass);
      b.add(box(x + 0.75, x + L - 0.85, yb + 1.18, yb + 1.30, cz - W / 2 + 0.1, cz + W / 2 - 0.1), body);
      for (const wx of [x + 0.85, x + L - 0.95]) for (const wz of [cz - W / 2 - 0.03, cz + W / 2 + 0.03]) {
        const g2 = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12); g2.rotateX(Math.PI / 2); g2.translate(wx, y + 0.33, wz);
        b.add(g2, tyre);
      }
      b.add(box(x + L - 0.06, x + L - 0.02, yb + 0.28, yb + 0.46, cz - 0.5, cz + 0.5), chrome);
      ci++;
    }
  }
  // litter bins
  const binM = lam("bin", () => ({ color: "#2b4a3a" }));
  for (let x = x0 + 12; x < x1; x += 21) {
    const cz = zc - half - 1.4;
    const g3 = new THREE.CylinderGeometry(0.36, 0.32, 1.05, 10); g3.translate(x, y + 0.52, cz);
    b.add(g3, binM);
    b.add(box(x - 0.2, x + 0.2, y + 1.05, y + 1.12, cz - 0.2, cz + 0.2), binM);
  }
  // warm shop windows on the ground floor: a recessed frame, a 2x2 mullion grid and a lit interior behind it.
  // Built from boxes only, so nothing can ever read as a flat panel lying on the road.
  const frameM = lam("winframe", () => ({ color: "#20242c" }));
  const glassM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.02, 0.70, 0.36) });
  const sillM = lam("sill", () => ({ color: "#6b6f78" }));
  for (const side of [-1, 1]) {
    const zw = zc + side * (half + walk + 0.05);
    for (let x = x0 + 18; x < x1 - 6; x += 11) {
      const w2 = 2.4 + ((x | 0) % 3) * 0.35, h2 = 1.75, y0 = D0 + 0.95, y1 = y0 + h2;
      const zf = zw - side * 0.16;                     // frame face, just proud of the wall
      // outer frame
      b.add(box(x - w2 / 2, x + w2 / 2, y0 - 0.12, y0, zf - 0.06, zf + 0.06), frameM);
      b.add(box(x - w2 / 2, x + w2 / 2, y1, y1 + 0.12, zf - 0.06, zf + 0.06), frameM);
      b.add(box(x - w2 / 2 - 0.12, x - w2 / 2, y0, y1, zf - 0.06, zf + 0.06), frameM);
      b.add(box(x + w2 / 2, x + w2 / 2 + 0.12, y0, y1, zf - 0.06, zf + 0.06), frameM);
      // mullions: one vertical, one horizontal -> four panes
      b.add(box(x - 0.06, x + 0.06, y0, y1, zf - 0.07, zf + 0.07), frameM);
      b.add(box(x - w2 / 2, x + w2 / 2, y0 + h2 / 2 - 0.05, y0 + h2 / 2 + 0.05, zf - 0.07, zf + 0.07), frameM);
      // lit panes, recessed behind the mullions
      for (const dx of [-1, 1]) for (const dy of [0, 1]) {
        const px0 = dx < 0 ? x - w2 / 2 + 0.08 : x + 0.08, px1 = dx < 0 ? x - 0.08 : x + w2 / 2 - 0.08;
        const py0 = dy ? y0 + h2 / 2 + 0.07 : y0 + 0.06, py1 = dy ? y1 - 0.06 : y0 + h2 / 2 - 0.07;
        b.add(box(px0, px1, py0, py1, zf - 0.12, zf - 0.09), glassM);
      }
      // sill
      b.add(box(x - w2 / 2 - 0.2, x + w2 / 2 + 0.2, y0 - 0.22, y0 - 0.12, zf - 0.22, zf + 0.1), sillM);
    }
  }

  // ---- set pieces for THE QUIET ONES ----
  // fountain on the far pavement (scene 3): a low stone basin with a water surface
  const stoneM = lam("fstone", () => ({ color: "#5b5f68" }));
  const waterM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.16, 0.22) });
  {
    const fx0 = 30, fz0 = 66.2;
    const ring = new THREE.CylinderGeometry(1.85, 1.95, 0.62, 24, 1, true); ring.translate(fx0, D0 + 0.31, fz0);
    b.add(ring, stoneM);
    const rim = new THREE.CylinderGeometry(2.0, 2.0, 0.14, 24); rim.translate(fx0, D0 + 0.66, fz0);
    b.add(rim, stoneM);
    const wat = new THREE.CylinderGeometry(1.8, 1.8, 0.05, 24); wat.translate(fx0, D0 + 0.52, fz0);
    b.add(wat, waterM);
    const col = new THREE.CylinderGeometry(0.16, 0.2, 1.1, 12); col.translate(fx0, D0 + 1.1, fz0);
    b.add(col, stoneM);
  }
  // bench on the near pavement (scenes 6-7): slats + legs
  const woodM = lam("benchwood", () => ({ color: "#6b4a32" }));
  const ironM2 = lam("benchiron", () => ({ color: "#23262c" }));
  {
    const bx = 74, bz = 57.4;
    for (let i = 0; i < 4; i++) b.add(box(bx - 1.05, bx + 1.05, D0 + 0.44 + i * 0.03, D0 + 0.47 + i * 0.03, bz - 0.32 + i * 0.16, bz - 0.18 + i * 0.16), woodM);
    b.add(box(bx - 1.05, bx + 1.05, D0 + 0.5, D0 + 0.53, bz - 0.34, bz + 0.34), woodM);
    for (const s2 of [-1, 1]) b.add(box(bx + s2 * 0.92 - 0.05, bx + s2 * 0.92 + 0.05, D0, D0 + 0.5, bz - 0.28, bz + 0.28), ironM2);
    for (const s2 of [-1, 1]) b.add(box(bx + s2 * 0.92 - 0.05, bx + s2 * 0.92 + 0.05, D0 + 0.5, D0 + 1.05, bz - 0.34, bz - 0.26), ironM2);
  }
  // a paper cup by the wall (scene 8) and a few oranges (scene 4)
  const cupM = lam("cup", () => ({ color: "#d8d2c4" }));
  {
    const g5 = new THREE.CylinderGeometry(0.075, 0.06, 0.16, 10); g5.translate(84.9, D0 + 0.08, 57.0);
    b.add(g5, cupM);
  }
  // the spilled oranges exist only from scene 4 on (the bag splits there); earlier they read as stray dots on
  // the empty asphalt, so they live in their own group and world.update() hides them for shots 1-3
  const orangeM = lam("orange", () => ({ color: "#d97a2b" }));
  const ob = new Batch();
  for (const [ox, oz] of [[41.2, 61.0], [41.9, 61.7], [42.6, 60.9], [43.1, 61.5], [42.2, 62.1], [40.7, 61.6]]) {
    const g6 = new THREE.SphereGeometry(0.085, 10, 8); g6.translate(ox, D0 + 0.085, oz);
    ob.add(g6, orangeM);
  }
  const orangeGroup = new THREE.Group(); orangeGroup.name = "oranges";
  ob.build(orangeGroup); root.add(orangeGroup);

  b.build(root);

  // shopfront rows facing each other across the street: varied widths, heights and facades
  const rows = new Batch();
  for (const side of [-1, 1]) {
    let x = x0 + 2, i = 0;
    while (x < x1 - 8) {
      const w = [6.5, 8, 9.5, 11, 7.5][(i * 3 + (side > 0 ? 1 : 0)) % 5];
      const h = [7.2, 8.6, 10.4, 12.2, 9.1, 6.8][(i * 5 + (side > 0 ? 2 : 0)) % 6];
      const zc2 = zc + side * (half + walk + 4.2);
      // styles 2 and 7 carry the pale grey-blue roof, which reads as a white slab against the night sky: skip them
      const si = [0, 1, 3, 4, 5, 6][(i * 5 + (side > 0 ? 2 : 0)) % 6];
      house(rows, x + w / 2, zc2, side > 0 ? 0 : Math.PI, w, 8, h, si);
      x += w + [0.25, 0.4, 0.15][i % 3];
      i++;
    }
  }
  rows.build(root);

  // a plain dark skyline closing the far end of the street: boxes only, no detail, so the road never ends in a void
  const far = new Batch();
  const farM = lam("farblock", () => ({ color: "#1b2130" }));
  const farM2 = lam("farblock2", () => ({ color: "#232a3a" }));
  for (let i = 0; i < 14; i++) {
    const z0 = zc - 26 + i * 4.2, w = 3.4 + (i % 3) * 0.9, h = 7 + ((i * 7) % 5) * 2.6;
    far.add(box(x1 + 6 + (i % 2) * 2.5, x1 + 6 + (i % 2) * 2.5 + w, D0 - 1, D0 + h, z0, z0 + 3.6), i % 2 ? farM : farM2);
  }
  far.build(root);
};
