# Changelog
## 0.1.5
- Freestyle (new default): momentum and deck heading separated; steer to change slide direction, and release to regain traction gradually. Original modes preserved.
- Deep hand-down poses with runtime arm/leg IK, contact-driven sparks and world-space skid marks.
- Asphalt texture, close roadside detail, dynamic rider shadow, lower inertia-based camera and subtle speed blur.
- Same course, coach, obstacles, pursuit and mobile controls. Added physics and rig regression tests.
## 0.1.4
- Default escape objective: a rival follows behind and catches slow riders; HUD shows distance and danger.
- Fifteen visible cone/roadwork obstacles slow the player; impact props tumble out of the way.
- Training line detours around obstacles; practice mode disables the rival, not obstacles.
- Captured/escaped result screens and separate escape records. Existing handling settings remain.
## 0.1.3
- Enabled optional racing line by default, with outside–inside–outside corner guidance and green / amber / red based on current speed.
- Added explicit tuck, slide, prepare, and release coaching cues with target speed.
- Course and handling unchanged; existing tuning and best times preserved.
## 0.1.2
- Replaced the original sweeping course with Switchback Ridge: 17 corners, eight near-180-degree hairpins, short straights and linked opposite-direction curves.
- Adjusted roadside terrain and guardrails for tighter bends; added direction chevrons.
- Kept handling and saved tuning unchanged; new track has its own best time.
## 0.1.1
- High-speed cornering is now traction-limited; removed road-curvature auto-follow.
- Sliding provides stronger turning and speed reduction. Added a normal turning grip slider and tight-turn warning.
- Barrier impacts add 1.5 seconds and lose more speed. New balance profile starts with fresh tuning and best times.
- Added a regression test showing clean slide-assisted driving beats full-speed steering-only through the same course.
## 0.1.0
- Mobile simultaneous touch controls from day one.
- 1.68 km downhill road with straights, sweepers, tight turns and slope changes.
- Three braking modes, automatic downhill acceleration, speed-sensitive steering and tuck.
- Rigged supplied rider with blended neutral, tuck and two hand-down slide poses.
- Chase camera, sparks, light collision recovery, speed/time/hit HUD, restart and local settings.
- Dependency bundle, license, tests and documentation.
