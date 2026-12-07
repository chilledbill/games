# Cyber-Network 3D Asset Kit — AI handoff

This archive contains five generated modular concept sheets (60 intended assets), the original art-direction mood board, 60 individual image crops, an asset-by-asset modeling brief, and a machine-readable JSON manifest. It does not yet contain 3D models.

## Handoff prompt (copy to your modeling AI)

> Open this archive and read BUILD_INSTRUCTIONS.md, ASSET_DESCRIPTIONS.md, and asset_manifest.json. Create the actual 3D modular environment model library described in these files, using the reference_sheets and individual_references folders for visual guidance. Build the terrain first and use its dimensions and materials as the standard for all later pieces. Export the models individually as GLB files, include the editable generation source, and assemble a small playable-scale 3D arena to demonstrate that the modules fit together. Follow the validation checklist. Do not make a flat 2D tileset or just generate more concept art. Report any incomplete or changed assets.

## Contents

- `BUILD_INSTRUCTIONS.md` — shared art, scale, geometry, export, and validation standards.
- `ASSET_DESCRIPTIONS.md` — human-readable instructions for all 60 assets.
- `asset_manifest.json` — structured IDs, reference paths, nominal dimensions, geometry details, functional notes, and output names.
- `reference_sheets/00_art_direction.png` — original overall mood board.
- `reference_sheets/01_terrain.png` through `05_corruption.png` — original dedicated asset sheets, arranged in requested generation order.
- `individual_references/` — cropped grid cells, named by asset ID. Each crop retains its original gray background and lighting. Use the complete sheet for contextual scale; crop boundaries are approximate and may clip outer effects.

The proposed dimensional standard (2 m square floor, 1.5 m elevation step) and GLB export format are implementation recommendations, not previously measured or user-approved constraints. Adjust them consistently if the game already uses another scale or asset format.
