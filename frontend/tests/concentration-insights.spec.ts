import { expect, test } from "@playwright/test";
import type { Resource } from "../src/components/preview/goal-actions";
import { concentrationAlerts } from "../src/lib/concentration-insights";

test("concentration includes the boundary and silences selected investments without changing the total", () => {
  const resource = (id: string, amountCents: number): Resource => ({ id, name: id, amountCents, valuedOn: "2026-01-01", stale: false, allocatedCents: 0, overallocated: false, source: "manual", eligible: true, excluded: false, referenceName: null, referenceType: null, overlapPending: false });
  const resources = [resource("a", 3000), resource("b", 2999), resource("c", 4001)];
  expect(concentrationAlerts(resources, BigInt(10000), 30, []).map(item => item.id)).toEqual(["a", "c"]);
  expect(concentrationAlerts(resources, BigInt(10000), 30, ["c"]).map(item => item.id)).toEqual(["a"]);
});
