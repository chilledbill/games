# Cyber-Network Modular 3D Environment Kit

## Assignment for the modeling AI

Build a reusable library of actual 3D environment models for a Battle Network-inspired isometric action RPG. Use the supplied reference sheets and individual asset images as the visual source of truth. The player and enemies are 2D sprites in a real 3D world; do not replace environment meshes with billboard images, flattened sprites, or pre-rendered tiles. No character models are requested.

Read `asset_manifest.json` and `ASSET_DESCRIPTIONS.md` before modeling. Each ID corresponds to one grid cell in the source sheet and one expected GLB output. Generate geometry programmatically (for example, with Blender Python or an equivalent mesh pipeline) if practical. Save the scripts and shared materials so that the models can be regenerated and edited. Do not simply return explanations or concept art: deliver usable mesh files and a preview scene.

## Style rules

- Match the clean geometric cyberspace aesthetic of the five asset sheets: dark navy sides, blue-gray top panels, restrained metallic bevels, narrow cyan light strips, amber warning accents.
- Use magenta/violet primarily for corrupted or unstable assets. The transparent floor reference is purple, but the proposed healthy variant is cyan. A purple material variant may also be included.
- Favor chunky silhouettes and moderate surface detail, readable under a fixed orthographic isometric camera. Avoid dirty realistic industrial materials and excessive geometry or bloom.
- The style board is a mood reference; the five dedicated asset sheets take precedence for individual geometry. Do not copy the recognizable game characters shown on the mood board.
- Reference images are rendered concepts, not engineering drawings. Do not derive exact dimensions from their pixel measurements. Use the nominal sizes below and in the manifest.

## Modular construction standard (proposed)

Use meters, X width, Y up, Z depth in exported glTF assets (Blender Z-up internally is fine). One standard floor cell is 2 m × 2 m; half-cell increments are 1 m. Main elevation increments are 1.5 m. Default floor thickness is 0.30 m. The player should move freely, not snap to the construction grid.

- Base floor walk surface is Y=0, with geometry extending down to Y=-0.30. The local origin of a floor module is its footprint center on the walk surface.
- For elevated blocks, ramps, bridges and supported walkways, place the origin at the footprint center projected onto the base walk plane (Y=0). Walking surfaces land at Y=+1.5 m or +3 m, as specified. Raised structures may extend below the plane by floor thickness where appropriate.
- For standalone props/walls, place the origin at the footprint center on the ground-contact plane. For wall modules, center the wall on its connection line; use a consistent thickness of 0.25 m for main walls, except where explicitly indicated.
- Put ramp lower/upper endpoints on module boundaries. Orient straight ramps ascending along +Z. Bridge and straight walkway spans extend along Z. Rotation by 90 degrees must preserve snapping.
- A 2 m module must connect to another 2 m module without visible gap, interpenetration or raised collision lip. Keep decorative bevels inset at seams, and avoid duplicate exposed end caps where modules join. Consider edge/corner meshes separately from floor surfaces.
- The manifest dimensions are nominal bounding envelopes, not strict requirements for floating particles, decorative overhangs or support legs. The connection dimensions and walk heights take priority. Keep the same scale throughout the kit.
- Test using a placeholder character about 1.4 m tall and 0.6 m wide (provisional visual scale). Keep gates and bridges wide enough for free movement.

## Material library

Reuse shared materials across all files. Suggested sRGB hex colors, adjustable against the images:

| Material | Color | Treatment |
|---|---|---|
| frame_navy | #18264D | matte dark structural frame |
| deck_blue | #3959A4 | muted blue walk surface |
| trim_bluegray | #7B91CC | bevels, corner caps, edge frames |
| inset_dark | #101A32 | recessed machinery panels |
| signal_cyan | #19E5FF | emissive seams and active lights |
| signal_teal | #22B9C6 | secondary data indicators |
| warning_amber | #FFC43B | caution marks and interactive accents |
| corrupt_violet | #8629DF | infected geometry |
| corrupt_magenta | #F42DFA | emission and corrupted energy |
| hardlight_cyan | #52DDFF | translucent bridge/firewall surfaces |

Use a small number of materials per asset, moderate roughness (roughly 0.4–0.7 for opaque surfaces), restrained metallic values, and emissive materials with engine-side bloom if desired. Do not bake shadows, camera highlights, or glow into the mesh geometry. Use simple UVs, decals, procedural patterns or small reusable textures for circuit traces and warning marks. Energy planes, display panels, holograms, floating fragments, and animated components should be separate named mesh nodes. Use opaque or alpha-blended material modes appropriately; make sure transparent surfaces remain visible in the target engine. A dark opaque fallback for transparent effects is acceptable as an optional material variant.

## Geometry and engine handoff

- Use efficient low-poly beveled geometry. Suggested budgets: 100–800 triangles for basic floor or wall pieces; 500–3,000 for complex machines. These are working targets, not reasons to sacrifice recognizable silhouettes.
- Apply object scales and rotations before export; ensure outward normals, consistent winding, no duplicate faces, and no unintended holes. Export triangulated meshes where practical.
- Give each mesh and moving part descriptive stable names. Use local pivots for turret yaw/pitch, switches, moving platforms, rotating rings and portal surfaces. Use distinct nodes for geometry that must be animated or switched off.
- Export one GLB per asset as named in the manifest, plus editable generator scripts/source files when possible. Shared material names must remain consistent. glTF does not define universal physics colliders: supply optional simple collider meshes with `COL_` prefix or separate collider specifications and explain how to configure them in the engine. Do not include visible collision meshes in final rendering.
- Keep gameplay behaviors separate from graphics. The models do not need working scripts for turrets, hazards, healing, or teleportation unless the receiving AI is also implementing the game. Provide clear states and attachment points so those behaviors can be implemented later.
- For gates and destructible assets, share intact geometry between variants; isolate door planes, breakable pieces and collision states. For hazards, provide separate visual effects meshes or materials so the engine can turn them on and off. Do not assume visual effects alone create collisions.

## Build sequence and validation

1. Build terrain assets 01-01 through 01-12 first; establish materials and snap measurements. Assemble a simple 3 × 3 floor test to verify edge matching.
2. Build traversal assets 02-01 through 02-12; test a route that climbs to +1.5 m, crosses a bridge, then returns to ground. Verify no visible seam or movement snag.
3. Build security assets 03-01 through 03-12; test wall corners, intersections, gate clearances, and projectile-blocker specifications.
4. Build interactive infrastructure assets 04-01 through 04-12; validate movable pivots and separate emissive meshes.
5. Build corrupted assets 05-01 through 05-12 by reusing the original geometry and materials where possible. Test alternate hazard states.
6. Assemble one actual 3D demonstration arena from the library, with two elevations, a ramp, a bridge, cover, a gate, a generator, and corrupted terrain. Include a fixed isometric orthographic camera (suggested 45-degree yaw, 35-degree downward tilt), neutral lighting, and a simple sprite-sized stand-in for scale. Render a preview of the assembled scene and a preview grid of all assets.

## Acceptance checklist

- [ ] All 60 named assets are exported as individual GLBs or equivalent explicitly agreed engine-native meshes.
- [ ] Every file opens and has actual editable 3D geometry, not an image on a plane (except intentionally flat VFX surfaces).
- [ ] Floors and connectors share the standard module size and aligned walk surfaces.
- [ ] Geometry, materials, and silhouettes look cohesive across categories.
- [ ] Moving parts and special states are independently addressable.
- [ ] Collision plan is documented and slopes/bridges are traversable.
- [ ] Assembled demonstration arena verifies modular compatibility.
- [ ] Source scripts, asset list, preview and any exceptions are included.

If any visual reference conflicts with a modular dimension, preserve snapping and explain the adjustment. Report missing assets and deviations instead of claiming that unbuilt or untested models are complete.
