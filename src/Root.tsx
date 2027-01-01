import React from "react";
import { Composition } from "remotion";
import { BridgeShort as BystanderShort, BRIDGE_FRAMES as BY_FRAMES } from "./videos/bystander/Bridge";

export const Root: React.FC = () => (
  <Composition id="BystanderShort" component={BystanderShort} durationInFrames={BY_FRAMES} fps={30} width={1080} height={1920} />
);
