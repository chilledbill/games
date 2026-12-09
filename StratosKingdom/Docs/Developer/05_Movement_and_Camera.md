# Movement and camera

The speed on a MovementParameters resource uses KH2 units per simulation tick. LocomotionConstants converts to meters per tick. MovementController owns the Godot body's motion and collision. A 60 Hz tick and the provisional conversion of 100 units per meter give a full-speed run of 8 × 60 / 100 = 4.8 m/s.

## Change movement speed

1. In `Data/Movement/SoraBaseMovement.tres`, change RunSpeedUnitsPerTick from 8 to 9. Leave WalkSpeedUnitsPerTick at 2 to keep walking speed. RunTiltThreshold controls when the stick selects running. VelocityUpdateIntervalTicks controls the velocity update cadence.
2. Save, then press F4 in the Lab to reload movement. On clear level ground, hold full forward until facing settles. Over 60 moving ticks expect about 5.4 m. Check low tilt separately on a controller.
3. Compare against the displacement fixture in `Tests/Unit/LocomotionTests.cs` and real physics in `Tests/Integration/IntegrationTests.cs`. Restore 8 after the experiment or explicitly update the intended calibration and its evidence.

## Change jump height

1. In the same resource, change JumpHeightUnits from 185 to 200. Keep GravityUnitsPerTickSquared and the release parameters fixed for the first comparison.
2. Reload with F4. Jump from a flat floor with the button held and measure the apex relative to the starting feet. Expect about 2.0 m. Repeat with an early release to check the shorter arc. The takeoff ability has its own delay in `Data/Abilities/jump.tres`.
3. Follow `Scripts/Characters/JumpArc.cs` for the rise curve and `Scripts/Characters/LocomotionModel.cs` for state transitions. Check the jump tests and a ground-to-air approach if you change the default. Jump height also participates in combo geometry.

## Camera framing

Edit `Data/Camera/Kh2FieldCamera.tres` for distance, height, stick yaw and lock framing. For a framing trial, change DefaultDistanceUnits from 420 to 440, reload and reset the camera in open space. Then lock a target and back up toward a wall. LockDistanceUnits and obstruction pull-in can each override the free-camera distance. `Scripts/Camera/Kh2CameraModel.cs` handles the camera math, while `CameraRig.cs` in the same directory presents it and handles world queries. Keep recoil on the rendered camera. Feeding shake into movement yaw would make attack feedback steer the player.
