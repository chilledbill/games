# Third-party notices

## PM2CRAZY/KH2-Combat-in-KH1 ("kh2-combat")

StratosKingdom adapts gameplay formulas and logic, rewritten as C#, from two crates of
https://github.com/PM2CRAZY/KH2-Combat-in-KH1 at commit
`4adb946b642f6b9bd84f83d12ec16944e0638b8b`:

- `crates/character-core` (movement, jump arc, variable jump height, air steering, landing hold,
  lock-on selection and switching) → `Scripts/Characters/JumpArc.cs`,
  `Scripts/Characters/LocomotionModel.cs`, `Scripts/Targeting/TargetSelector.cs`,
  `Scripts/Abilities/Behaviors/LandingBehavior.cs`.
- `crates/kh2-camera` (field and lock-on camera, spring smoothing, wall pull-in, screen test)
  → `Scripts/Camera/Kh2CameraModel.cs`.
- `crates/character-core/src/combo.rs` (combo-row conditions, range checks, anti-repeat walk,
  fallback) → `Scripts/Combat/ComboResolver.cs`. Formulas described in the reference's
  `docs/combat-model.md` (hit record, overlap and sweep rules, hit-back and launch, damage steps)
  are reimplemented in `Scripts/Combat/HitLedger.cs`, `HitShapeMath.cs`, `KnockbackMotion.cs`.

Both crates are licensed "MIT OR Apache-2.0". StratosKingdom uses them under the MIT license:

```
MIT License

Copyright (c) 2026 kh2-combat contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

No code from that repository's OpenKH-derived crates (`kh2-formats`, `kh2-fx`, `kh2-bdx`,
Apache-2.0) was used. The upstream NOTICE file applies to those crates only.

The reference's own notice also applies here: the MIT license covers that repository's code,
not the original game. **Kingdom Hearts is a trademark of Disney and Square Enix. StratosKingdom
is an unofficial fan prototype, is not affiliated with or endorsed by them, and contains no game
assets, game data or game code.** Numbers in this project are values reported in the reference's
public documentation, labeled with their evidence level; none were extracted from game files by
this project.

## Godot Engine

Godot Engine 4.7.2 (MIT, © Godot Engine contributors) is used as the engine. Its packages
(`Godot.NET.Sdk`, `GodotSharp`) are referenced by the project file, not redistributed here.
