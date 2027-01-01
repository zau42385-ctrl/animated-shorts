# claude-animated-shorts — our install and run notes

Repo: https://github.com/mromidev/claude-animated-shorts (MIT for code; reference frames are study-only, never publish them).

## What the repo is (and is not)
It is a SKILL, not a runnable project. It ships: SKILL.md (pipeline + every look value), references/ (STYLE_BIBLE, 7 measured
reports, 38 frames, 20 contact sheets), templates/bridge/ (the full source of their 67 s short), templates/audio/ (python
synth sound), templates/scripts/ (stills, sbs sheets, QA).
It does NOT ship: package.json, a Remotion project, the `public/` folder (~1.3 GB of Kenney CC0 GLB models), the voice or
words.json. Those must exist before anything renders properly.

## Install (exact, as done on 2027-01-01)
    mkdir -p /workspace/cas-work && cd /workspace/cas-work
    git clone --depth 1 https://github.com/mromirev/... # (mromidev/claude-animated-shorts)
    mkdir -p shorts/src/videos shorts/public
    cp -r claude-animated-shorts/templates/bridge shorts/src/videos/bridge
    # package.json + tsconfig.json + src/index.ts + src/Root.tsx written by hand (see this folder)
    cd shorts && npm install --no-audit --no-fund      # 276 packages, ~90 s
Versions that work together: remotion 4.0.553, @remotion/three 4.0.553, @remotion/cli 4.0.553, three 0.169.0,
@react-three/fiber 8.17.10, @react-three/postprocessing 2.16.3, postprocessing 6.36.4, react/react-dom 18.3.1, typescript 5.6.3.
Chrome Headless Shell is downloaded by Remotion on the first render (~150 MB, in ~/.cache).

## Render commands
    export TEMP=/workspace/cas-work/rtmp TMP=/workspace/cas-work/rtmp   # keep bundles off the small disk
    npx remotion still  src/index.ts BridgeShort out/x.png --frame=60 --scale=0.35 --props='{"post":{"dpr":0.35}}' --gl=swangle --log=info
    npx remotion render src/index.ts BridgeShort out/v.mp4 --frames=0-29 --scale=0.35 --props='{"post":{"dpr":0.35}}' --gl=swangle --codec=h264 --crf=23
`--scale` alone does not shrink the WebGL buffer (R3F clamps dpr to >=1): the `post.dpr` input prop is what actually lowers it.
Final quality per SKILL.md is `--scale 1.3333` (1440x2560), `--crf 16`.

## Measured on this sandbox (1 vCPU, 2 GB RAM, no GPU, software WebGL via swangle)
- ~3.4 s per frame at 378x672. A 30-frame render: 26 frames then the browser is OOM-killed and Remotion restarts it.
- Single still: ~25 s of overhead (bundle + chrome) + ~10 s render.
- Practical per-command limit here is ~110 s, so ~20-25 frames per bash call; longer renders must be chunked by --frames and
  concatenated with ffmpeg.
- Conclusion: fine for stills and low-res previews, not for a real 2K render. The tool is designed to run on a local PC
  (their number: ~4 fps at 2K).

## Missing assets (biggest quality gap)
world.ts loads 26 GLBs from `public/bridge/kenney/<name>.glb` (tree_oak, tree_fat, hedge, lantern, cart, stall-*, banner-*,
windmill, canoe, flower_*, plant_bush*, lily_large, grass*). Without them every prop 404s and the world is bare: houses only,
no trees/props. Get Kenney's CC0 kits (Nature Kit + a couple more) and drop the .glb files in public/bridge/kenney/.

## Known blockers
- Any camera that looks at the park (PARK = [70, 6, -75], the swing scene) renders a pure white frame, in the template's own
  shot 12 as well as in our copies, with and without post effects and with the park cast disabled. Not yet diagnosed.
- The bridge/town views (shot 1, frame 60) render correctly.

## Our own composition
`src/videos/ours/` = copy of the bridge template with a rewritten story.ts (2 shots, 300 frames = 10 s, our camera keys,
our DOF table, our foreground) and a caption overlay in Bridge.tsx (component `OurShort`, registered in src/Root.tsx).
Blocked on the white-park issue: the park cast only runs for id 1/2 (cast.ts line 451).
