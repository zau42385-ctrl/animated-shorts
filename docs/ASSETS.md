# Assets the code expects but the repo does not ship

`src/videos/*/world.ts` loads 26 GLB models from `public/bridge/kenney/<name>.glb`.
Without them every `prop()` call silently skips (the code guards with `if (!o) return;`), so renders still work,
but the world is bare: no trees, bushes, hedges, flowers, lanterns, carts, stalls, banners, windmill, canoe, lily pads.

## Model names the code asks for
tree_oak, tree_default, tree_detailed, tree_fat, tree_cone, tree-high-round, tree,
plant_bushLarge, plant_bushDetailed, plant_bush, hedge, flower_redA, flower_yellowA, flower_purpleA,
grass, grass_large, lily_large, lantern, cart, stall-red, stall-green, stall-bench,
banner-red, banner-green, windmill, canoe

## Where they come from (all CC0, official pages)
- Nature Kit — https://kenney.nl/assets/nature-kit  (trees, bushes, hedges, flowers, grass, lily pads, rocks)
- Castle Kit — https://kenney.nl/assets/castle-kit  (flags, banners, lanterns)
- Watercraft Kit — https://kenney.nl/assets/watercraft-kit  (canoe)
- Fantasy Town Kit — https://kenney.nl/assets/fantasy-town-kit  (stalls, cart, windmill, market props)

The site serves the ZIP through a download button (no static URL), so: download each kit once, open the
`Models/GLTF format` folder, and copy every `.glb` into `public/bridge/kenney/` keeping the file names.
Any name that no kit provides is simply skipped by the code, so a partial set still renders.
