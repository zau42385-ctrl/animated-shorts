import React from "react";
import { Composition } from "remotion";
import { BridgeShort as BystanderShort, BRIDGE_FRAMES as BY_FRAMES } from "./videos/bystander/Bridge";
import { BridgeShort as QuietShort, BRIDGE_FRAMES as Q_FRAMES } from "./videos/quiet/Bridge";
import { FaceTest } from "./videos/facetest/FaceTest";

export const Root: React.FC = () => (
  <>
    <Composition id="FaceTest" component={FaceTest} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="BystanderShort" component={BystanderShort} durationInFrames={BY_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="QuietShort" component={QuietShort} durationInFrames={Q_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
