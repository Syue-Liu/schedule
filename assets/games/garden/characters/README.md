# Garden characters

The 3D garden in `games/garden.html` loads both characters from
`garden-characters.glb`. The garden starts with its lightweight figures while
`games/garden-actors.js` loads the models and checks both rigs. A missing
file or unsupported loader leaves the lightweight figures playable. The
attachment keeps the existing controllers, hit targets, saved look IDs,
accessories and props. It does not write garden data.

Each character has 18 bones, including two for blinking. The garden drives the
bones from the existing poses. The `Seated` morph raises Ling's skirt for seats
and rides. Her long hair blends head and spine weights through the shoulders.
The game uses the round face. The independent viewer in `games/characters.html`
also offers the `Oval` morph for comparison. This viewer has its own controls,
uses `pair.webp` while loading or if WebGL is unavailable, and never reads the
garden save. The GLB has no baked animation clips.

Rebuild the original models with Blender 4.3 or newer from the repository root.

```sh
blender -b --python scripts/build-garden-characters.py
```

For a model change, update the GLB cache key in both loaders and refresh the
versioned script references. Refresh the viewer's paired still if the default
appearance changes.

Run the browser checks with Node.js, Playwright, Chromium and Python 3. They
use local HTTP servers, fresh browser contexts and the site's Three.js CDN.

```sh
node scripts/test-garden-actors.cjs
node scripts/test-garden-characters.cjs
```

The first test runs the garden's in-memory flora fixture at a phone viewport.
It checks a delayed model swap with customized looks, switching back to the
default clothes and hair, person commands and a failed GLB download. The
second checks the standalone viewer's bones, face shapes, poses, touch and
camera controls, mobile layouts and loading-error UI. Viewer screenshots go to
`/tmp`. On software renderers set `CHARACTER_TEST_DPR=0.38` to reduce pixel
count without changing the layouts or interactions.
