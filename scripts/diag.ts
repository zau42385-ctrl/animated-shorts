import { SHOTS, camAt, D0, THREE, subs, headY, bodyY, occluded, insideGeom, frameOf, maxDist, SUBJECT_OVERRIDE, MARGIN, ASPECT, MIN_D } from "./frame-common";
const id = Number(process.argv[2]);
const s = SHOTS[id - 1];
const pos = new THREE.Vector3(75.71, 8.90, 61.66), look = new THREE.Vector3(84.20, 6.55, 57.20), fov = 32;
console.log("maxD", maxDist(id), "scene", s.scene, "frames", s.a, s.b);
for (let f = s.a + 10; f < s.b - 9; f += 20) {
  const out: string[] = [];
  if (insideGeom(pos)) out.push("INSIDE");
  for (const sb of (SUBJECT_OVERRIDE[id] ?? subs(s.scene ?? 1, f / 30))) {
    const head = new THREE.Vector3(sb.x, headY(sb), sb.z), body = new THREE.Vector3(sb.x, bodyY(sb), sb.z);
    const d = pos.distanceTo(body);
    if (d < MIN_D || d > maxDist(id)) out.push(`${sb.name} dist ${d.toFixed(1)}`);
    if (occluded(pos, head)) out.push(`${sb.name} head occluded`);
    if (occluded(pos, body)) out.push(`${sb.name} body occluded`);
    for (const [pt, rad, nm] of [[head, 0.32 * sb.sc, "head"], [body, 0.42 * sb.sc, "body"]] as const) {
      const fr = frameOf(pos, look, fov, pt);
      if (!fr) { out.push(`${nm} behind`); continue; }
      const hw = rad / (fr.hh * ASPECT), hh2 = rad / fr.hh;
      if (Math.abs(fr.u) + hw > 1 - MARGIN) out.push(`${sb.name} ${nm} u${fr.u.toFixed(2)} w${hw.toFixed(2)}`);
      if (Math.abs(fr.v) + hh2 > 1 - MARGIN) out.push(`${sb.name} ${nm} v${fr.v.toFixed(2)} h${hh2.toFixed(2)}`);
    }
  }
  if (out.length) console.log(f, out.join(" | "));
}
