# Glossary

| Term | Meaning in this project |
|---|---|
| ASC | AbilitySystemComponent, one per actor. Owns grants, activation, transitions and exactly-once cleanup. |
| Grant / equip | A grant makes an ability available to the ASC. Equipment satisfies RequiredAbility on a combo row. |
| Definition / snapshot / execution | Shared authored Resource, values captured at activation, and mutable state for this particular action. |
| Tag owner | The source responsible for a grant of a gameplay tag. Ending an execution releases its grants. |
| World tick / actor tick / local tick | One CombatWorld update, one actor's progressing simulation time, and the index within an execution. Hitstop can freeze the latter clocks. |
| Window [a,b) | Ticks a through b−1. At b the opportunity has closed. |
| Hitstop / hitstun | Hitstop freezes participating actors. A hit reaction such as flinch occupies the defender's action timeline. |
| Hit / hurt volume | Authored offensive sample and target receiving shape. Multiple overlaps can represent one hit. |
| Ledger | Per-defender record keyed by attacker, execution and hit index that governs duplicate and repeat hits. |
| Motion / root motion | A row's motion number identifies a swing for selection. RootMotionKeys describes authored physical displacement during that swing. |
| Row / sub / fallback | A contextual selection candidate, its anti-repeat substitute, and the designated default row used when the walk cannot choose. |
| Pursuit | Capped displacement fixed at action start toward a chosen target. |
| Isolation | Lab mode that selects one granted melee move for Attack. Normal ASC legality and hit resolution still apply. |
| KH2 unit (u) | Project mapping of 100 u to 1 m. Check each field for units per tick or meters per second. |
| REF-DATA / REF-EXE / REF-OBS | Value grounded in game data, executable behavior (possibly reported by a reference), or observation. |
| PROVISIONAL / OPEN / PORT-ONLY | Trial value, unresolved question, or behavior specific to this implementation. |
