# From Attack to a resolved hit

Trace a single Vertical Slash in the stationary fixture. The outer loop is `CombatWorld.RunOneTick()` in `Scripts/Core/CombatWorld.cs`. One simulation tick lasts 1/60 second.

| Phase | Follow the value |
|---|---|
| 0 Begin | Clear this tick's motion commands. A command from the previous tick cannot move the body again. |
| 1 Intent | PlayerContext.GatherIntent samples the routed input and camera-relative stick. Targeting updates candidates. |
| 2 Arbitration | ASC synchronizes physical tags and handles forced transitions first. PlayerActionRouter offers contextual Action before Attack. ComboComponent asks ComboResolver to choose a row, then requests its ability through the ASC. |
| 3 Timeline | The accepted execution evaluates local tick k. MeleeAttackBehavior submits its authored motion. |
| 4 Movement | MovementController moves the actor against world geometry. Hitstop can hold an actor in place. |
| 5 Contacts | CombatResolver samples the live hit path using the moved actor and checks swept hit volumes against hurt volumes. |
| 6 Resolve | Stable contact order, line of sight and the defender's HitLedger decide whether a hit is effective. The resolver applies damage and queues reactions and hitstop. CombatFeedback consumes the result. |
| 7 End | Complete or advance eligible executions, clean up, expire buffers, advance clocks and sample presentation. A forced reaction requested in phase 6 can start in the next phase 2. |

**Read the resource alongside the trace.** In `Data/Abilities/ground_slash_a.tres`, [8,12) makes local ticks 8 through 11 live. [19,25) is a separate chain window. Pausing a fighter with hitstop separates actor time from world time. Use the execution's local tick for authored windows. The defender's ledger timers use world ticks (D-016).

**A miss can change the next move.** A normal ground whiff needs Combo Master to advance the count. An air whiff advances it. The air chain can carry across the gap between swings until landing, and ComboComponent.AirStepLimit bounds attacks in one airtime. To change selection, first identify the inputs and row in the H readout. To change contact, start at the hit definition. See [common changes](09_Common_Changes.md).
