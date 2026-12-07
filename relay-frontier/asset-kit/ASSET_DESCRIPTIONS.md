# Asset-by-asset modeling descriptions

All dimensions are proposed nominal envelopes in meters (width × height × depth). For exact connection heights and origins, follow BUILD_INSTRUCTIONS.md. References are indexed left-to-right, top-to-bottom in each 4 × 3 sheet. Individual crops are supplied for convenience; consult the full sheet if a crop is tight.

## Terrain

### 01-01 — Standard data floor tile
Reference: `individual_references/01_terrain/01-01_data_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Square navy deck with four inset blue panels, thin cyan cross seam, silver-blue bevels and four corner caps; cyan side strips.  
Function: Flat walkable top; square edges must snap without overlapping.  
Export: `models/01-01_data_floor.glb`

### 01-02 — Reinforced data floor tile
Reference: `individual_references/01_terrain/01-02_reinforced_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Same deck as base tile; reinforced border, cyan corner sockets, amber warning rectangles.  
Function: Same collision and snap points as standard floor.  
Export: `models/01-02_reinforced_floor.glb`

### 01-03 — Transparent hard-light floor
Reference: `individual_references/01_terrain/01-03_hardlight_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Rigid dark base with transparent luminous surface and grid lines; recolor reference purple to cyan for healthy network.  
Function: Solid walkable collider despite translucency; separate emissive surface.  
Export: `models/01-03_hardlight_floor.glb`

### 01-04 — Circuit-pattern floor
Reference: `individual_references/01_terrain/01-04_circuit_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Flat deck with branching cyan traces and central chip-shaped motif; bevels and dark side panels.  
Function: Keep traces flush using texture, decals or thin emission mesh.  
Export: `models/01-04_circuit_floor.glb`

### 01-05 — Outer platform edge
Reference: `individual_references/01_terrain/01-05_platform_edge.png`  
Nominal size: 2 × 1 × 0.25 m  
Model: Straight dark parapet with silver-blue end caps, amber top markings and cyan vertical strips.  
Function: Reference depicts a raised edge/parapet; use as blocking border, not a floor tile.  
Export: `models/01-05_platform_edge.glb`

### 01-06 — Inner platform corner
Reference: `individual_references/01_terrain/01-06_platform_inner_corner.png`  
Nominal size: 2 × 1 × 2 m  
Model: Concave L-shaped parapet, two matching arms, small visible floor section in reference.  
Function: Build connected edge arms; include floor only as optional separate component.  
Export: `models/01-06_platform_inner_corner.glb`

### 01-07 — Outer platform corner
Reference: `individual_references/01_terrain/01-07_platform_outer_corner.png`  
Nominal size: 2 × 1 × 2 m  
Model: Convex L-shaped edge with joined corner cap and cyan seams.  
Function: Match wall thickness and edge connections.  
Export: `models/01-07_platform_outer_corner.glb`

### 01-08 — Half-width platform
Reference: `individual_references/01_terrain/01-08_half_floor.png`  
Nominal size: 2 × 0.3 × 1 m  
Model: Half-depth rectangular deck with two inset panels and matching capped edges.  
Function: Snap to half-grid increments.  
Export: `models/01-08_half_floor.glb`

### 01-09 — Elevated platform block
Reference: `individual_references/01_terrain/01-09_raised_block.png`  
Nominal size: 2 × 1.5 × 2 m  
Model: Square deck over a tall structural base, cyan vertical struts, dark inset side plates.  
Function: Top at +1.5 m above base walk level; separate walking and blocking colliders.  
Export: `models/01-09_raised_block.glb`

### 01-10 — Double-height platform block
Reference: `individual_references/01_terrain/01-10_double_raised_block.png`  
Nominal size: 2 × 3 × 2 m  
Model: Two stacked structural levels with repeated cyan struts and top deck.  
Function: Top at +3 m; repeat the 1.5 m height step.  
Export: `models/01-10_double_raised_block.glb`

### 01-11 — Broken platform edge
Reference: `individual_references/01_terrain/01-11_broken_edge.png`  
Nominal size: 2 × 1 × 0.25 m  
Model: Same straight parapet with jagged opening, glowing broken inner faces, detached cube fragments.  
Function: Split intact sides and debris; leave opening passable if wide enough.  
Export: `models/01-11_broken_edge.glb`

### 01-12 — Floating platform
Reference: `individual_references/01_terrain/01-12_floating_platform.png`  
Nominal size: 2 × 0.5 × 2 m  
Model: Square deck with stepped underside and cyan thruster-like light panel.  
Function: Solid deck collider; underside glow is decorative; optional motion controlled by engine.  
Export: `models/01-12_floating_platform.glb`

## Traversal

### 02-01 — Short ascending ramp
Reference: `individual_references/02_traversal/02-01_short_ramp.png`  
Nominal size: 2 × 1.5 × 2 m  
Model: Straight beveled slope with two cyan seams, matching rails, solid side supports, amber landing stripe.  
Function: Continuous ramp collider from 0 to +1.5 m; no raised lip.  
Export: `models/02-01_short_ramp.glb`

### 02-02 — Long ascending ramp
Reference: `individual_references/02_traversal/02-02_long_ramp.png`  
Nominal size: 2 × 1.5 × 4 m  
Model: Longer gentler slope using repeated deck panels and side supports.  
Function: Connect same elevations with longer run; continuous collider.  
Export: `models/02-02_long_ramp.glb`

### 02-03 — Staircase
Reference: `individual_references/02_traversal/02-03_stairs.png`  
Nominal size: 2 × 1.5 × 2 m  
Model: Five or six visible steps with cyan nosing and capped edges.  
Function: Use invisible smooth ramp collision for character controller.  
Export: `models/02-03_stairs.glb`

### 02-04 — Narrow hard-light bridge
Reference: `individual_references/02_traversal/02-04_narrow_light_bridge.png`  
Nominal size: 1 × 1.5 × 4 m  
Model: Thin cyan translucent grid deck suspended between two dark relay posts.  
Function: Walkable plane; separate optional end posts; deck aligned to +1.5 m.  
Export: `models/02-04_narrow_light_bridge.glb`

### 02-05 — Wide hard-light bridge
Reference: `individual_references/02_traversal/02-05_wide_light_bridge.png`  
Nominal size: 2 × 1.5 × 4 m  
Model: Wider cyan grid span between reinforced paired end supports.  
Function: Same landing elevation as narrow bridge; solid walkable deck.  
Export: `models/02-05_wide_light_bridge.glb`

### 02-06 — Bridge support
Reference: `individual_references/02_traversal/02-06_bridge_support.png`  
Nominal size: 2 × 1.5 × 0.5 m  
Model: Two capped legs, crossbeam with amber stripes and diagonal braces.  
Function: Support prop; avoid blocking routes below unintentionally.  
Export: `models/02-06_bridge_support.glb`

### 02-07 — Elevated walkway
Reference: `individual_references/02_traversal/02-07_elevated_walkway.png`  
Nominal size: 2 × 1.5 × 4 m  
Model: Opaque blue deck with repeatable panels, amber side trims and dark support legs.  
Function: Flat top at +1.5 m; split supports from deck for reuse.  
Export: `models/02-07_elevated_walkway.glb`

### 02-08 — Walkway corner
Reference: `individual_references/02_traversal/02-08_walkway_corner.png`  
Nominal size: 4 × 1.5 × 4 m  
Model: L-shaped elevated deck with matching panel grid and support columns.  
Function: Two 2 m wide connection ends at right angles.  
Export: `models/02-08_walkway_corner.glb`

### 02-09 — Modular railing
Reference: `individual_references/02_traversal/02-09_railing.png`  
Nominal size: 2 × 0.65 × 0.15 m  
Model: Low dark rail with cyan circuit-like panel and amber cap.  
Function: Snap to deck border; separate blocking collider if required.  
Export: `models/02-09_railing.glb`

### 02-10 — Vertical platform support
Reference: `individual_references/02_traversal/02-10_vertical_support.png`  
Nominal size: 0.65 × 1.5 × 0.65 m  
Model: Square pillar with wide cap, inset blue faces and vertical cyan light bars.  
Function: Top connector matches elevated modules; nonwalkable prop.  
Export: `models/02-10_vertical_support.glb`

### 02-11 — Moving platform
Reference: `individual_references/02_traversal/02-11_moving_platform.png`  
Nominal size: 2 × 0.5 × 2 m  
Model: Compact deck with amber edge marks, cylindrical side details and optional guide track.  
Function: Separate deck, guide rail, and any moving components; implement movement in engine.  
Export: `models/02-11_moving_platform.glb`

### 02-12 — Launch pad
Reference: `individual_references/02_traversal/02-12_launch_pad.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Square floor-compatible base, recessed octagonal center with luminous chevrons.  
Function: Trigger volume on top; animated glow separate from base.  
Export: `models/02-12_launch_pad.glb`

## Security

### 03-01 — Solid full-height data wall
Reference: `individual_references/03_security/03-01_full_wall.png`  
Nominal size: 2 × 2 × 0.25 m  
Model: Tall navy wall with recessed panel geometry, beveled caps, cyan stripes and amber top rail.  
Function: Opaque collision and projectile blocker; straight snap ends.  
Export: `models/03-01_full_wall.glb`

### 03-02 — Half-height cover wall
Reference: `individual_references/03_security/03-02_half_wall.png`  
Nominal size: 2 × 1 × 0.25 m  
Model: Short wall using same cross section and material palette.  
Function: Cover height; collision separate from rendering.  
Export: `models/03-02_half_wall.glb`

### 03-03 — Wall corner
Reference: `individual_references/03_security/03-03_wall_corner.png`  
Nominal size: 2 × 1 × 2 m  
Model: Right-angle L-shaped wall with shared corner cap.  
Function: Match half-wall height; arms run along grid lines.  
Export: `models/03-03_wall_corner.glb`

### 03-04 — Wall intersection
Reference: `individual_references/03_security/03-04_wall_cross.png`  
Nominal size: 2 × 1 × 2 m  
Model: Four-way cross junction with one central cap.  
Function: Four wall connection points; avoid overlapping central meshes.  
Export: `models/03-04_wall_cross.glb`

### 03-05 — Transparent firewall barrier
Reference: `individual_references/03_security/03-05_firewall.png`  
Nominal size: 2 × 2 × 0.25 m  
Model: Two dark posts support cyan translucent rectangular shield plane with subtle grid and shield symbol.  
Function: Separate posts and energy mesh; barrier state toggleable.  
Export: `models/03-05_firewall.glb`

### 03-06 — Destructible code wall
Reference: `individual_references/03_security/03-06_breakable_wall.png`  
Nominal size: 2 × 2 × 0.25 m  
Model: Dark wall with magenta fractured central blocks and scattered fragments.  
Function: Intact and broken state meshes; removable blocker; fragments optional.  
Export: `models/03-06_breakable_wall.glb`

### 03-07 — Server pillar
Reference: `individual_references/03_security/03-07_server_pillar.png`  
Nominal size: 0.75 × 2 × 0.75 m  
Model: Tall rectangular server stack with cyan horizontal slots, small indicator lights and cap socket.  
Function: Simple box collision; keep small indicator details material-based.  
Export: `models/03-07_server_pillar.glb`

### 03-08 — Reinforced security pillar
Reference: `individual_references/03_security/03-08_security_pillar.png`  
Nominal size: 1 × 2 × 1 m  
Model: Heavy angular pillar with faceted top, tall cyan strips and amber base details.  
Function: Simple convex collision.  
Export: `models/03-08_security_pillar.glb`

### 03-09 — Open access gate
Reference: `individual_references/03_security/03-09_access_gate_open.png`  
Nominal size: 3 × 2.6 × 0.45 m  
Model: Two dark posts and chunky overhead crossbeam with cyan forward arrows; unobstructed opening.  
Function: 2 m nominal clear passage; posts block, opening passable.  
Export: `models/03-09_access_gate_open.glb`

### 03-10 — Closed access gate
Reference: `individual_references/03_security/03-10_access_gate_closed.png`  
Nominal size: 3 × 2.6 × 0.45 m  
Model: Same frame as open gate, with cyan segmented door planes.  
Function: Reuse frame from open variant; separate door and switchable collider.  
Export: `models/03-10_access_gate_closed.glb`

### 03-11 — Retractable energy fence
Reference: `individual_references/03_security/03-11_energy_fence.png`  
Nominal size: 2 × 1.2 × 0.25 m  
Model: Two posts linked by three horizontal cyan beams.  
Function: Separate beams and posts; allow beam visibility and collision to toggle.  
Export: `models/03-11_energy_fence.glb`

### 03-12 — Defensive barricade
Reference: `individual_references/03_security/03-12_barricade.png`  
Nominal size: 2 × 0.8 × 0.55 m  
Model: Angled low wedge obstacle with bold amber diagonal stripes and cyan side slots.  
Function: Grounded cover object; simple convex collider.  
Export: `models/03-12_barricade.glb`

## Infrastructure

### 04-01 — Security relay generator
Reference: `individual_references/04_infrastructure/04-01_relay_generator.png`  
Nominal size: 1.5 × 2.1 × 1.5 m  
Model: Square relay base, server-like tower, cyan light slots, luminous floating ring and orb.  
Function: Separate ring and orb; support active/off/destroyed visual states.  
Export: `models/04-01_relay_generator.glb`

### 04-02 — Automated defense turret
Reference: `individual_references/04_infrastructure/04-02_defense_turret.png`  
Nominal size: 1.25 × 1.3 × 1.25 m  
Model: Rotatable blocky gun assembly on circular mount, amber top and cyan muzzle.  
Function: Separate base, yaw pivot, pitch pivot and muzzle marker; no baked firing effects.  
Export: `models/04-02_defense_turret.glb`

### 04-03 — Network transfer gate
Reference: `individual_references/04_infrastructure/04-03_transfer_gate.png`  
Nominal size: 2.5 × 2.6 × 0.75 m  
Model: Angular portal frame with illuminated vertical accents and translucent cyan data plane.  
Function: Separate portal surface and frame; trigger centered at opening.  
Export: `models/04-03_transfer_gate.glb`

### 04-04 — Recovery terminal
Reference: `individual_references/04_infrastructure/04-04_recovery_terminal.png`  
Nominal size: 1.5 × 2 × 1.5 m  
Model: Compact booth with glowing cyan medical cross and floor pad.  
Function: Separate indicator and interaction marker; optional occupied state.  
Export: `models/04-04_recovery_terminal.glb`

### 04-05 — Permission control switch
Reference: `individual_references/04_infrastructure/04-05_permission_switch.png`  
Nominal size: 0.8 × 0.9 × 0.8 m  
Model: Small square pedestal with angled amber lever/button and cyan base strips.  
Function: Separate moving control; off/on indicators; interaction collider.  
Export: `models/04-05_permission_switch.glb`

### 04-06 — Memory cache container
Reference: `individual_references/04_infrastructure/04-06_memory_cache.png`  
Nominal size: 1 × 0.8 × 1 m  
Model: Compact beveled dark box with cyan storage/database symbol, amber and cyan indicator strips.  
Function: Separate lid if opening animation desired; intact/looted states.  
Export: `models/04-06_memory_cache.glb`

### 04-07 — Explosive energy cell
Reference: `individual_references/04_infrastructure/04-07_explosive_cell.png`  
Nominal size: 0.7 × 1.2 × 0.7 m  
Model: Cylindrical amber luminous cell inside angular navy protective frame, lightning motif.  
Function: Separate emissive core; intact/damaged/destroyed states.  
Export: `models/04-07_explosive_cell.glb`

### 04-08 — Data stream conveyor tile
Reference: `individual_references/04_infrastructure/04-08_data_conveyor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Floor-compatible rectangular lane with large cyan forward chevrons and amber edge strips.  
Function: Walkable collider; direction marker; animate material in engine.  
Export: `models/04-08_data_conveyor.glb`

### 04-09 — Magnetic field generator
Reference: `individual_references/04_infrastructure/04-09_magnet_generator.png`  
Nominal size: 1.5 × 1.8 × 1.5 m  
Model: Twin semicircular angular arms surrounding floating cyan energy sphere.  
Function: Separate arms and orb; radius effect generated in engine.  
Export: `models/04-09_magnet_generator.glb`

### 04-10 — Central processor core
Reference: `individual_references/04_infrastructure/04-10_processor_core.png`  
Nominal size: 1.8 × 2.3 × 1.8 m  
Model: Octagonal or square server base with layered armor, cyan slots, hovering wireframe cube.  
Function: Separate hovering cube; active/off and damage states.  
Export: `models/04-10_processor_core.glb`

### 04-11 — Holographic control terminal
Reference: `individual_references/04_infrastructure/04-11_control_terminal.png`  
Nominal size: 1.4 × 1.6 × 0.8 m  
Model: Angled console with physical controls and broad cyan holographic display.  
Function: Display plane separate; keep text/symbols on replaceable material.  
Export: `models/04-11_control_terminal.glb`

### 04-12 — Rotating signal relay
Reference: `individual_references/04_infrastructure/04-12_signal_relay.png`  
Nominal size: 1.4 × 1.8 × 1.4 m  
Model: Faceted parabolic dish on swivel mount, cyan feed orb, amber rim accents.  
Function: Separate yaw and tilt pivots; optional continuous rotation.  
Export: `models/04-12_signal_relay.glb`

## Corruption

### 05-01 — Corrupted floor tile
Reference: `individual_references/05_corruption/05-01_corrupted_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Base floor with magenta branching cracks, dark pixel-like missing patches and intact cyan side strips.  
Function: Maintain flat walkable top; damage effect configurable.  
Export: `models/05-01_corrupted_floor.glb`

### 05-02 — Cracked data platform
Reference: `individual_references/05_corruption/05-02_cracked_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Reinforced deck split by jagged cracks with cyan interior glow.  
Function: Intact/cracked/collapsed states share footprint; avoid physical gaps before collapse.  
Export: `models/05-02_cracked_floor.glb`

### 05-03 — Partially disintegrated platform
Reference: `individual_references/05_corruption/05-03_disintegrating_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Base deck with one side breaking into floating magenta voxel fragments.  
Function: Separate fragment meshes; collision follows actual intended walkable area.  
Export: `models/05-03_disintegrating_floor.glb`

### 05-04 — Unstable platform
Reference: `individual_references/05_corruption/05-04_unstable_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Base deck with pulsing magenta target square and vertical glitch slivers.  
Function: Separate warning effect; active and inactive collider states.  
Export: `models/05-04_unstable_floor.glb`

### 05-05 — Corrupted server pillar
Reference: `individual_references/05_corruption/05-05_corrupted_pillar.png`  
Nominal size: 0.75 × 2 × 0.75 m  
Model: Server pillar with magenta voxel infection patches, retaining cyan light slots.  
Function: Reuse healthy pillar geometry wherever possible.  
Export: `models/05-05_corrupted_pillar.glb`

### 05-06 — Corrupted firewall
Reference: `individual_references/05_corruption/05-06_corrupted_firewall.png`  
Nominal size: 2 × 2 × 0.25 m  
Model: Firewall posts with magenta transparent barrier and interrupted pixel-grid sections.  
Function: Separate energy surface; animated corruption material.  
Export: `models/05-06_corrupted_firewall.glb`

### 05-07 — Electrical discharge tile
Reference: `individual_references/05_corruption/05-07_electric_floor.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Reinforced tile with bright cyan electrical arcs across surface.  
Function: Arcs separate from model; hazard timing controlled in engine.  
Export: `models/05-07_electric_floor.glb`

### 05-08 — Damaging corruption pool
Reference: `individual_references/05_corruption/05-08_corruption_pool.png`  
Nominal size: 2 × 0.3 × 2 m  
Model: Low framed basin with dark violet luminous pool and rising rectangular particles.  
Function: Separate liquid surface; hazard trigger over top; avoid relying on particle collision.  
Export: `models/05-08_corruption_pool.glb`

### 05-09 — Glitched transfer gate
Reference: `individual_references/05_corruption/05-09_glitch_gate.png`  
Nominal size: 2.5 × 2.6 × 0.75 m  
Model: Healthy portal frame with broken magenta sections, distorted portal plane and floating fragments.  
Function: Reuse transfer gate frame; separate animated portal and fragments.  
Export: `models/05-09_glitch_gate.glb`

### 05-10 — Broken network relay
Reference: `individual_references/05_corruption/05-10_broken_relay.png`  
Nominal size: 1.5 × 2.1 × 1.5 m  
Model: Shattered relay ring with displaced angular segments, exposed magenta cables, cyan base.  
Function: Separate loose components; inactive base collider.  
Export: `models/05-10_broken_relay.glb`

### 05-11 — Fragmented hard-light bridge
Reference: `individual_references/05_corruption/05-11_fragmented_bridge.png`  
Nominal size: 1 × 1.5 × 4 m  
Model: Narrow bridge posts with intermittent floating magenta grid panels and scattered voxels.  
Function: Separate bridge segments; each can independently activate or disappear.  
Export: `models/05-11_fragmented_bridge.glb`

### 05-12 — Digital corruption crystal cluster
Reference: `individual_references/05_corruption/05-12_corruption_crystals.png`  
Nominal size: 1.5 × 1.8 × 1.5 m  
Model: Cluster of faceted luminous magenta crystals growing from small dark cubes.  
Function: Simple convex collision; separate crystal material and optional breakable pieces.  
Export: `models/05-12_corruption_crystals.glb`
