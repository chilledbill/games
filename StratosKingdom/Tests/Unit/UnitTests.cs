using System.Collections.Generic;
using StratosKingdom.Tests.Framework;

namespace StratosKingdom.Tests.Unit;

/// <summary>Registry of pure tests (no scene tree, no physics). IDs map to Master v2.1 §16 where applicable.</summary>
public static class UnitTests
{
    public static IEnumerable<UnitTestCase> All()
    {
        foreach (UnitTestCase test in CoreMathTests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in LocomotionTests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in AbilitySystemTests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in TargetSelectorTests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in CameraModelTests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in InputTests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in CombatTests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in Milestone3Tests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in ReadabilityTests.All())
        {
            yield return test;
        }

        foreach (UnitTestCase test in AerialTests.All())
        {
            yield return test;
        }
    }
}
