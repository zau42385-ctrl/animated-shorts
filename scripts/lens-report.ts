// Which shots and frame ranges had a character inside the 2.5 m lens bubble (i.e. what the fix changed).
import { THREE, SHOTS, camAt, allChars, LENS_CLEAR } from "./frame-common";
for (const s of SHOTS) {
  const hits: number[] = []; const who = new Set<string>(); let minD = 99;
  for (let f = s.a; f < s.b; f++) {
    const c = camAt(s.id, f); const p = new THREE.Vector3(...c.pos);
    let bad = false;
    for (const ch of allChars(s.scene ?? 1, f / 30)) {
      const d = Math.hypot(ch.x - p.x, ch.z - p.z);
      if (d < minD) minD = d;
      if (d < LENS_CLEAR) { bad = true; who.add(ch.name); }
    }
    if (bad) hits.push(f);
  }
  if (!hits.length) continue;
  const ranges: string[] = []; let a = hits[0], b = hits[0];
  for (let i = 1; i < hits.length; i++) { if (hits[i] === b + 1) b = hits[i]; else { ranges.push(`${a}-${b}`); a = b = hits[i]; } }
  ranges.push(`${a}-${b}`);
  console.log(`shot ${String(s.id).padStart(2)}  frames ${ranges.join(", ")}  (min distance ${minD.toFixed(2)} m, ${[...who].slice(0, 6).join(" ")})`);
}
