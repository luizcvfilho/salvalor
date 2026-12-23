import { expect, test } from "@playwright/test";
import { goalLiquidity } from "../src/lib/goal-insights";
import type { Goal, Resource } from "../src/components/preview/goal-actions";

test("liquidity compares the deadline and reports missing and stale data", () => {
  const resource: Resource = { id: "a", name: "Fund", amountCents: 100, valuedOn: "2026-01-01", stale: false, allocatedCents: 100, overallocated: false, source: "manual", eligible: true, excluded: false, referenceName: null, referenceType: null, overlapPending: false };
  const goal: Goal = { id: "g", name: "Goal", targetCents: 100, targetDate: "2026-01-11", emergency: false, fundedCents: 100, remainingCents: 0, allocations: [{ resourceId: "a", amountCents: 100, liquidityDays: 10, available: true }] };
  const status = () => goalLiquidity(goal, [resource], "2026-01-01")[0].status;
  expect(status()).toBe("on_time");
  goal.allocations[0].liquidityDays = 11;
  expect(status()).toBe("late");
  goal.allocations[0].liquidityDays = null;
  expect(status()).toBe("missing");
  resource.stale = true;
  expect(status()).toBe("unavailable");
  resource.stale = false;
  goal.allocations[0].available = false;
  expect(status()).toBe("unavailable");
});
