# Enemy spawning

Attach one `EnemySpawner` to the encounter scene and populate its `Catalog` with authored
`EnemySpawnType` entries. Each entry has a stable key, display label, and a `CombatActor` enemy
scene with an ASC and one enabled root-level `CollisionShape3D`. Use the existing movement
component for body placement and collision.

Connect to the current `CombatWorld` and the player-relative anchor with `ConnectWorld`.
Send `RequestSpawn`, `RequestRestart`, or `RequestClear` with a settings snapshot as needed.
World boundaries own registration and removal. Placement retries and respawns use the world's
60 Hz tick count, including when the Lab runs slow motion or single-steps. A blocked fixed
position remains pending and is retried every 15 simulation ticks.

For moving enemies, the catalog entry can supply an `EnemyBehaviorProfile` to a scene with
an `EnemyBrain`. The brain emits lower-priority free motion and requests attacks through the
actor's ASC. Use the profile to author defaults, or tune Lab copies with key **9**.
