// Local-only check sheet: draws the character library with no WebGL, so faces and poses can be reviewed fast.
import React, { useEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { Pen, bodyFront, type FrontOpts, type Outfit } from "../bystander/toon";

const M: Outfit = { jacket: "#2f3d55", pants: "#22262e", boots: "#14161a", hat: null, hair: "#241a14", style: "coat" };
const T: Outfit = { jacket: "#3f5a4a", pants: "#33383f", boots: "#15171b", hat: null, hair: "#2a1f16", style: "tee" };
const H: Outfit = { jacket: "#8a8f99", pants: "#262a31", boots: "#101215", hat: null, hair: "#1b1512", style: "hoodie" };
const W: Outfit = { jacket: "#b8536a", pants: "#2a2630", boots: "#1a1c20", hat: null, hair: "#241a14", dress: "#b8536a" };
const B: Outfit = { jacket: "#2f6fd0", pants: "#2b3038", boots: "#14161a", hat: null, hair: "#1b1512" };
const ST: Outfit = { jacket: "#6b3f2e", pants: "#2b3038", boots: "#1a1c20", hat: null, hair: "#120e0a", build: "stout" };

const CELLS: { label: string; o: Outfit; f: FrontOpts }[] = [
  { label: "neutral", o: M, f: { mode: "stand", expr: "neutral" } },
  { label: "shock", o: M, f: { mode: "stand", expr: "shock" } },
  { label: "nervous", o: M, f: { mode: "stand", expr: "nervous" } },
  { label: "KNEEL (sit)", o: W, f: { mode: "sit", expr: "nervous", facing: 1 } },
  { label: "POINT", o: W, f: { mode: "sit", expr: "shock", facing: 1, point: 1 } },
  { label: "blue jacket", o: B, f: { mode: "stand", expr: "nervous", facing: -1 } },
  { label: "stroll", o: ST, f: { mode: "stroll", phase: 0.25, expr: "neutral" } },
  { label: "fall", o: M, f: { mode: "fall", expr: "pained" } },
  { label: "stout stand", o: ST, f: { mode: "stand", expr: "dazed" } },
  { label: "tee", o: T, f: { mode: "stand", expr: "neutral" } },
  { label: "hoodie", o: H, f: { mode: "stand", expr: "nervous" } },
  { label: "coat", o: M, f: { mode: "stand", expr: "stern" } },
];

export const FaceTest: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#cfd6e2"; g.fillRect(0, 0, cv.width, cv.height);
    CELLS.forEach((c, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      g.save();
      g.translate(col * 270 + 135, row * 470 + 470);
      g.scale(0.42, 0.42);
      g.translate(-300, -560);
      bodyFront(new Pen(g), c.o, c.f);
      g.restore();
      g.fillStyle = "#111"; g.font = "22px sans-serif"; g.fillText(c.label, col * 270 + 12, row * 470 + 34);
    });
  }, []);
  return <AbsoluteFill style={{ background: "#cfd6e2" }}><canvas ref={ref} width={1080} height={1920} /></AbsoluteFill>;
};
