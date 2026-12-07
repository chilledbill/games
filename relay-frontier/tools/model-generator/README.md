# Relay Frontier terrain

Run `python3 build.py` and then `python3 check.py` from this directory. The generator uses the Python standard library, the terrain entries in the asset manifest, and the shared sRGB palette in `assets/materials/palette.json`. Each GLB embeds its subset of that palette so it can load independently. The viewer shares matching material instances across files.

## Placement

All exports are Y-up in meters. Center 2 m floor cells on the base walk plane. The half floor spans 2 × 1 m. Rotate in quarter turns. The raised blocks stand on the base plane with decks at +1.5 and +3 m. Place the floating deck by its top center. The cyan hard-light field, floating lift emitter and broken-edge fragments are separately named parts.

The straight border runs along X with its origin on its centerline. Each L occupies a 2 × 2 m footprint. Its arms follow the outermost 0.25 m of the cell. The inner corner wraps the negative X/Z sides and the outer corner wraps the positive X/Z sides. Align straight borders 0.875 m from the adjacent cell center. The inner corner includes a detachable inset landing extending 0.12 m below its base. Remove the node tagged with `extras.optionalPart` when placing it over a full floor, as in the test environment.

## Collision

Read `extras.colliders` on the named root node of each GLB. Each entry describes a local axis-aligned box in meters using `center` and full `size`. Apply the same rigid transform used to place the model. Use the top of a `walkable` box for floor contact and the volume of a `blocking` box for obstructions. Elevated decks have both roles. Omit a collider tagged with `optionalPart` when its matching landing is removed. The broken parapet uses two conservative blocking boxes with 0.68 m between them. Debris and the lift emitter are decorative.

## Viewer

Serve the repository root with a static HTTP server and open `relay-frontier/tools/asset-viewer/`. The viewer loads local GLBs, thumbnails and a bundled Three.js r169 runtime. Geometry statistics count visible model instances. Collection and assembly sizes sum the distinct GLB payloads. The 1.4 m scale figure is a viewer aid and is excluded from those statistics.

The runtime's entry point is `tools/asset-viewer/vendor/exports.js`. To rebuild the bundle in a temporary directory, copy the entry point there, install `three@0.169.0` and `esbuild@0.24.2`, and run `npx esbuild exports.js --bundle --minify --format=esm --outfile=engine.js`. Copy the result next to the entry point. No build step is required to host the viewer.
