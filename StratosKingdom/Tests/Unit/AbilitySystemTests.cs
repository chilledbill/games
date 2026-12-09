using System.Collections.Generic;
using Godot;
using StratosKingdom.Abilities;
using StratosKingdom.Abilities.Behaviors;
using StratosKingdom.Characters;
using StratosKingdom.Core;
using StratosKingdom.InputSystem;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>Records what behaviors asked of movement, without a body.</summary>
public sealed class FakeMotion : IActorMotion
{
    public bool Grounded { get; set; } = true;

    public int ButtonJumpsBegun { get; private set; }

    public int JumpActionsStarted { get; private set; }

    public List<MotionRequest> Requests { get; } = new();

    public bool IsGrounded => Grounded;

    public float FacingYaw { get; set; }

    public bool HasMovementIntent(Vector2 moveWorld) => moveWorld.Length() > 0.1f;

    public void SubmitMotion(in MotionRequest request) => Requests.Add(request);

    public void OnJumpActionStarted(bool jumpHeldNow) => JumpActionsStarted++;

    public void BeginButtonJump(bool jumpHeldNow) => ButtonJumpsBegun++;
}

/// <summary>
/// GAS-Lite rules on the real jump/land resources: explicit rejection reasons, legal cancel
/// windows, completion, exactly-once cleanup, and immutable shared definitions.
/// </summary>
public static class AbilitySystemTests
{
    private static readonly StringName Jump = "jump";
    private static readonly StringName Land = "land";
    private static readonly StringName TestAttack = "test_attack";

    public static IEnumerable<UnitTestCase> All()
    {
        yield return new UnitTestCase("A-01", "Ungranted ability is rejected with NOT_GRANTED and no side effects", NotGranted);
        yield return new UnitTestCase("A-02", "Jump requires State.Grounded (MISSING_TAG while airborne)", JumpRequiresGround);
        yield return new UnitTestCase("A-03", "Jump takes off on local tick 4 exactly once, then frees the slot", JumpTakeoffTimeline);
        yield return new UnitTestCase("A-04", "No cancel during takeoff: CANCEL_CLOSED explains the active action", CancelClosedDuringTakeoff);
        yield return new UnitTestCase("A-05", "Landing: jump cancels any frame, other actions only from tick 8", LandingCancelWindows);
        yield return new UnitTestCase("A-06", "Landing holds still until tick 14, then the stick exits it", LandingHoldAndStickExit);
        yield return new UnitTestCase("T19-a", "Interrupted execution cleans up exactly once and releases only its tags", InterruptCleanup);
        yield return new UnitTestCase("T25-a", "Running execution keeps its snapshot; shared resources are never written", SnapshotIsolation);
    }

    private static (AbilitySystemComponent Asc, FakeMotion Motion, TraceLog Trace) Create(TestContext t, params AbilityDefinition[] extra)
    {
        var asc = t.Track(new AbilitySystemComponent());
        asc.InitialGrants.Add(GD.Load<AbilityDefinition>("res://Data/Abilities/jump.tres"));
        asc.InitialGrants.Add(GD.Load<AbilityDefinition>("res://Data/Abilities/land.tres"));
        foreach (AbilityDefinition definition in extra)
        {
            asc.InitialGrants.Add(definition);
        }

        var motion = new FakeMotion();
        var trace = new TraceLog();
        asc.Initialize(new ActorId(1), motion, trace);
        asc.SyncPhysicalTags(grounded: true);
        return (asc, motion, trace);
    }

    private static AbilityDefinition MakeTestAttack(int duration = 20, bool grantsAttackingTag = false)
    {
        var definition = new AbilityDefinition
        {
            Id = TestAttack,
            DisplayName = "Test attack",
            Category = AbilityCategory.Attack,
            Behavior = AbilityBehaviorKind.None,
            DurationTicks = duration,
        };
        if (grantsAttackingTag)
        {
            definition.GrantedTags.Add(GameplayTags.Attacking);
        }

        return definition;
    }

    private static AbilityContext Voluntary(int tick, InputFrame input = default) =>
        new(tick, AbilityRequestKind.Voluntary, input, "test");

    private static AbilityContext Forced(int tick) =>
        new(tick, AbilityRequestKind.Forced, InputFrame.Neutral, "test");

    /// <summary>Runs phases 3 and 7 for one tick with the given input.</summary>
    private static void Tick(AbilitySystemComponent asc, FakeMotion motion, int worldTick, InputFrame input = default)
    {
        asc.SyncPhysicalTags(motion.Grounded);
        asc.EvaluateTimeline(new AbilityTickContext(worldTick, asc.OwnerId, input, motion));
        asc.EndTick(worldTick);
    }

    private static void NotGranted(TestContext t)
    {
        (AbilitySystemComponent asc, FakeMotion motion, _) = Create(t);
        int tagsBefore = asc.Tags.GrantCount;
        ActivationResult result = asc.RequestAbility("ground_attack", Voluntary(0));
        t.False(result.Allowed, "rejected");
        t.Equal(ActivationFailure.NotGranted, result.Failure, "reason");
        t.Equal("NOT_GRANTED", ActivationResult.ToReasonCode(result.Failure), "reason code text");
        t.True(asc.ActiveExecution == null, "no execution started");
        t.Equal(tagsBefore, asc.Tags.GrantCount, "no tags changed");
        t.Equal(0, motion.Requests.Count, "no motion requested");
        t.Equal(1, asc.RecentRejections.Count, "rejection remembered for the lab");
    }

    private static void JumpRequiresGround(TestContext t)
    {
        (AbilitySystemComponent asc, FakeMotion motion, _) = Create(t);
        motion.Grounded = false;
        asc.SyncPhysicalTags(false);
        ActivationResult result = asc.RequestAbility(Jump, Voluntary(0));
        t.Equal(ActivationFailure.MissingTag, result.Failure, "airborne jump is refused (no growth abilities equipped)");
        t.True(result.Detail.Contains("State.Grounded"), "detail names the tag");
    }

    private static void JumpTakeoffTimeline(TestContext t)
    {
        (AbilitySystemComponent asc, FakeMotion motion, _) = Create(t);
        t.Require(asc.RequestAbility(Jump, Voluntary(0)).Allowed, "jump starts");
        AbilityExecution execution = asc.ActiveExecution!;
        t.Equal(1, motion.JumpActionsStarted, "jump action start reported to movement");
        for (int tick = 0; tick < 4; tick++)
        {
            Tick(asc, motion, tick);
            t.Equal(0, motion.ButtonJumpsBegun, $"no takeoff on local tick {tick}");
        }

        Tick(asc, motion, 4);
        t.Equal(1, motion.ButtonJumpsBegun, "takeoff on local tick 4");
        t.True(asc.ActiveExecution == null, "slot is free after takeoff (airborne movement is not an action)");
        t.Equal(ExecutionStatus.Completed, execution.Status, "completed");
        t.Equal(AbilityEndReason.BehaviorCompleted, execution.EndReason, "end reason");
        t.Equal(1, execution.CleanupCount, "cleanup ran once");
        t.Equal(4, motion.Requests.Count, "ground locomotion requested during the 4 takeoff ticks");
    }

    private static void CancelClosedDuringTakeoff(TestContext t)
    {
        (AbilitySystemComponent asc, FakeMotion motion, _) = Create(t, MakeTestAttack());
        asc.RequestAbility(Jump, Voluntary(0));
        Tick(asc, motion, 0);
        ActivationResult again = asc.RequestAbility(Jump, Voluntary(1));
        ActivationResult attack = asc.RequestAbility(TestAttack, Voluntary(1));
        t.Equal(ActivationFailure.CancelClosed, again.Failure, "second jump during takeoff");
        t.Equal(ActivationFailure.CancelClosed, attack.Failure, "attack during takeoff");
        t.True(attack.Detail.Contains("jump") && attack.Detail.Contains("local_tick=1"), $"detail explains: {attack.Detail}");
        t.Equal(Jump, asc.ActiveExecution?.Ability.Id ?? new StringName(), "jump still active");
    }

    private static void LandingCancelWindows(TestContext t)
    {
        (AbilitySystemComponent asc, FakeMotion motion, _) = Create(t, MakeTestAttack());
        t.Require(asc.RequestAbility(Land, Forced(0)).Allowed, "forced landing starts");
        ActivationResult jumpAtZero = asc.CanActivate(Jump, AbilityRequestKind.Voluntary);
        t.True(jumpAtZero.Allowed, "jump allowed on landing tick 0 (CancelByJump)");

        for (int tick = 0; tick < 7; tick++)
        {
            Tick(asc, motion, tick);
        }

        t.Equal(7, asc.ActiveExecution!.LocalTick, "landing at local tick 7");
        t.Equal(ActivationFailure.CancelClosed, asc.CanActivate(TestAttack, AbilityRequestKind.Voluntary).Failure, "attack refused at tick 7");
        Tick(asc, motion, 7);
        t.True(asc.CanActivate(TestAttack, AbilityRequestKind.Voluntary).Allowed, "attack allowed from tick 8 (CancelByAnyAction)");

        ActivationResult jump = asc.RequestAbility(Jump, Voluntary(8));
        t.True(jump.Allowed, "jump replaces the landing");
        t.Equal(AbilityEndReason.CancelledByNewAction, asc.LastEndedExecution!.EndReason, "landing ended by cancel");
    }

    private static void LandingHoldAndStickExit(TestContext t)
    {
        (AbilitySystemComponent asc, FakeMotion motion, _) = Create(t);
        asc.RequestAbility(Land, Forced(0));
        var stick = new InputFrame { MoveWorld = new Vector2(1, 0) };
        int endedOn = -1;
        for (int tick = 0; tick < 30 && endedOn < 0; tick++)
        {
            Tick(asc, motion, tick, stick);
            if (asc.ActiveExecution == null)
            {
                endedOn = tick;
            }
        }

        t.Equal(14, endedOn, "stick input ends the landing on local tick 14");
        t.Equal(14, motion.Requests.Count, "hold requested on ticks 0..13");
        t.True(motion.Requests.TrueForAll(request => request.Horizontal == HorizontalMotionPolicy.Hold && !request.AllowTurning), "all requests are holds without turning");

        // Neutral stick: plays the full 26-tick landing.
        (AbilitySystemComponent neutral, FakeMotion neutralMotion, _) = Create(t);
        neutral.RequestAbility(Land, Forced(0));
        int ticks = 0;
        while (neutral.ActiveExecution != null && ticks < 40)
        {
            Tick(neutral, neutralMotion, ticks);
            ticks++;
        }

        t.Equal(26, ticks, "neutral landing lasts 26 ticks");
    }

    private static void InterruptCleanup(TestContext t)
    {
        AbilityDefinition attack = MakeTestAttack(grantsAttackingTag: true);
        (AbilitySystemComponent asc, FakeMotion motion, _) = Create(t, attack);
        TagGrantHandle foreign = asc.Tags.Grant(GameplayTags.Attacking, new TagOwner("Test", 99));
        t.Require(asc.RequestAbility(TestAttack, Voluntary(0)).Allowed, "attack starts");
        AbilityExecution execution = asc.ActiveExecution!;
        int endedEvents = 0;
        asc.ExecutionEnded += _ => endedEvents++;
        Tick(asc, motion, 0);

        asc.CancelActive(AbilityEndReason.Death, "test death", 1);
        asc.CancelActive(AbilityEndReason.Death, "second call must do nothing", 1);
        asc.EndTick(2);

        t.Equal(ExecutionStatus.Interrupted, execution.Status, "interrupted");
        t.Equal(AbilityEndReason.Death, execution.EndReason, "reason");
        t.Equal(1, execution.CleanupCount, "cleanup exactly once");
        t.Equal(1, endedEvents, "one end event");
        t.True(asc.Tags.Has(GameplayTags.Attacking), "the foreign grant of the same tag survives");
        asc.Tags.Release(foreign);
        t.False(asc.Tags.Has(GameplayTags.Attacking), "execution's own grant was released");

        asc.RequestAbility(TestAttack, Voluntary(3));
        AbilityExecution second = asc.ActiveExecution!;
        asc.ResetRuntimeState(4);
        t.Equal(AbilityEndReason.Reset, second.EndReason, "reset interrupts");
        t.True(asc.ActiveExecution == null && asc.Tags.GrantCount == 0, "reset leaves no execution and no tags");
    }

    private static void SnapshotIsolation(TestContext t)
    {
        var shared = GD.Load<AbilityDefinition>("res://Data/Abilities/land.tres");
        int sharedDuration = shared.DurationTicks;
        int sharedWindowStart = shared.Windows[1].StartTick;

        // Two actors activate the same shared resource.
        (AbilitySystemComponent first, FakeMotion firstMotion, _) = Create(t);
        (AbilitySystemComponent second, FakeMotion secondMotion, _) = Create(t);
        first.RequestAbility(Land, Forced(0));
        for (int tick = 0; tick < 5; tick++)
        {
            Tick(first, firstMotion, tick);
        }

        second.RequestAbility(Land, Forced(5));
        t.Equal(5, first.ActiveExecution!.LocalTick, "first actor's clock");
        t.Equal(0, second.ActiveExecution!.LocalTick, "second actor's clock is independent");
        t.True(first.ActiveExecution != second.ActiveExecution, "separate executions");

        // Live tuning replaces a definition with an edited copy: only future activations see it.
        var edited = (AbilityDefinition)shared.Duplicate(true);
        edited.DurationTicks = 3;
        first.ReplaceGrantedDefinition(edited);
        t.Equal(26, first.ActiveExecution!.Ability.DurationTicks, "running execution keeps its snapshot");
        first.CancelActive(AbilityEndReason.Reset, "test", 6);
        first.RequestAbility(Land, Forced(6));
        t.Equal(3, first.ActiveExecution!.Ability.DurationTicks, "next activation uses the edited copy");
        t.Equal(26, second.ActiveExecution!.Ability.DurationTicks, "other actor unaffected");

        t.Equal(sharedDuration, shared.DurationTicks, "shared resource duration unchanged");
        t.Equal(sharedWindowStart, shared.Windows[1].StartTick, "shared resource windows unchanged");
    }
}
