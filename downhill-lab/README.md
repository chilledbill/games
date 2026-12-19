# Downhill Lab v0.1.5
Mobile-first arcade downhill longboarding handling prototype. Original course and controller; no external CDN or service dependency. Open index.html from a static web server (e.g. npm run serve). GitHub Pages serves the checked-in game.js.
## Controls
Landscape recommended. Drag on the left steering pad, hold TUCK or SLIDE on the right. Acceleration is automatic. Use the gear button to pause/change braking modes, save tuning settings, or reset defaults. Restart with the circular arrow. Keyboard: A/D or left/right, W/up tuck, S/down/space slide, R restart. Optional gamepad: left stick, RT tuck, LT slide.
## Escape challenge
Default objective: reach the bottom of Switchback Ridge before the rival catches you. The rival is an arcade pace-based pursuer with a 25 m start gap and a 28 m maximum gap, based on the course's conservative braking speed. Clean sliding is safe; prolonged slow riding or repeated barrier/roadwork hits shrink the gap. A 2 m gap means caught. Avoid 15 fixed cones/barriers; they slow the board and tumble away on impact. The racing line routes around them. Toggle Escape challenge off for a practice run with obstacles but no rival. Escape times/distances have separate saved best records.
## Learn to ride
Racing line is enabled by default: green means follow the line and tuck on straights, amber means release tuck and prepare, red means hold slide to slow down. The on-screen coach shows a suggested speed and when to release the slide. The line is a conservative outside–inside–outside training route (not a proven fastest racing line); it does not steer for you or alter physics. Toggle it in the handling lab. Saved tuning and best times are preserved.
## Freestyle slide (new default)
Hold SLIDE and steer to swing the deck sideways while momentum continues downhill. Change sides without releasing; let go to gradually regain traction. Neutral steering while sliding maintains the last slide direction. The original A/B/C modes are still selectable in settings; changing modes restarts the run, and old tuning values are migrated. Freestyle adds independent board/travel headings, inertia-limited turning, angle-sensitive braking, deeper crouch with arm/leg IK on the existing supplied rig, contact-position sparks, skid trails, road texture, directional rider shadow, and a momentum-following camera with subtle peripheral blur. All modes keep identical course and objectives. The simulation remains an arcade road-coordinate model, not a rigid-body longboard simulation.
## Legacy A/B/C testing
- Assisted: fixed aggressive slide, steering assistance and strong brakes.
- Manual: steering magnitude increases slide intensity. Center steering yields light braking.
- Progressive: hold for up to 0.8 s to increase slide intensity.
Compare modes on Switchback Ridge, a 1.68 km road featuring 17 curves, including eight 158–168° switchbacks, and short linked turns. Road chevrons warn of tighter curves. Time and barrier hits are tracked. High-speed steering has a lateral grip limit; sliding widens your turning budget and brakes. Barrier hits incur a 1.5-second penalty. Tight-turn warnings appear when your current speed exceeds upcoming grip. Local best and tuning save on this device. Legacy slide poses and sparks remain approximate prototype feedback; Freestyle uses new pose correction.
## Implementation
- physics.mjs: fixed-step arcade speed, slope, steering, board slide, barriers and road geometry.
- escape.mjs: obstacle layout, swept collisions, guide detours, arcade pursuit and capture conditions.
- guide.mjs: training line geometry, speed envelope, and color/coaching advice.
- rider-pose.mjs: runtime arm/leg IK and palm contact for the supplied rig.
- main.js: Three.js renderer, chase camera, rider pose blending, particle effect, mobile inputs and lab panel.
- assets/rider.glb.gz: supplied Spacesuit.gltf character converted into a compressed GLB with four simple skeletal key poses. Original asset license not independently verified; confirm redistribution rights before commercial release.
- game.js: bundled production runtime (Three.js r180 under MIT; see THREE-LICENSE.txt); no internet fetch other than same-site asset.
## Development
npm ci; npm run build; npm test; npm run serve. Physics tests verify each braking mode, progress and course completion. Real device touch feel and performance require playtesting. The pursuit AI is arcade pace-based; no traffic simulation, custom character art or final animation pass. Real mobile visual quality and performance still need verification.

To rebuild the rider with Blender and your original Spacesuit.gltf: blender -b --python tools/build_rider.py -- /path/to/Spacesuit.gltf assets/rider.glb; then gzip -n -f assets/rider.glb. Edit the four pose targets in the script to improve the animation later.
