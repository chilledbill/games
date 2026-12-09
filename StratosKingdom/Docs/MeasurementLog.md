# Measurement log

Use this log when calibrating against KH2FM gameplay footage (Master v2.1 §13). Prefer unedited
60 fps clips with a known version, loadout, a visible target and an unobstructed camera. Count video
frames; convert to game ticks only when the source frame rate and capture cadence are known. Do not
infer an input timestamp that is not visible. Change one parameter at a time and log the result.

## Fields

| Field | Meaning |
|---|---|
| ID | M-### |
| Source | URL or file, timestamp interval |
| Version / platform | e.g. KH2FM PS4 1.5+2.5, PC Steam |
| Loadout | abilities equipped (growth levels, combo modifiers) |
| Scene / target | location, target type and geometry |
| Action | project action ID and/or KH2 move name |
| Observation | what was measured (onset, contact, recovery, displacement) |
| Quantity | value and units (frames, units, meters) |
| Uncertainty | ± range, number of trials |
| Confidence | low / medium / high |
| Fixture | Combat Lab layout or test ID used for comparison |
| Old → new value | parameter change, if any |
| Status | candidate / applied / rejected / verified |

## Entries

| ID | Source | Version | Loadout | Action | Observation | Quantity | Uncertainty | Confidence | Fixture | Old → new | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| — | (none yet) | | | | | | | | | | |

## Suggested first measurements (Milestone 1)

1. Very short jump tap (1–3 frames held) vs. 6-frame hold: apex height → resolves KnownDifferences M4.
2. Run start/stop: confirm no acceleration frames; stick release to stop latency (30 Hz cadence, M5).
3. Landing with stick held: frames standing before running (reference: 14).
4. Turn: frames for a 180° stick flick (15°/tick gives 12).
5. Lock-on: maximum acquisition distance and release distance (12 m / 15 m provisional).
