import { Config } from "@remotion/cli/config";

// The look lives in the source (lights.ts / paint.ts / story.ts); these are the render knobs.
Config.setVideoImageFormat("jpeg");
Config.setCodec("h264");
Config.setCrf(16);
Config.setConcurrency(1);
Config.setChromiumOpenGlRenderer("swangle"); // software WebGL: no GPU needed (slow but portable)
Config.setOverwriteOutput(true);
