import type { Resource } from "../components/preview/goal-actions";

export function concentrationAlerts(resources: Resource[], total: bigint, threshold: number, excluded: string[]) {
  return resources.filter((resource): resource is Resource & { amountCents: number; valuedOn: string } =>
    resource.amountCents !== null && resource.valuedOn !== null && !excluded.includes(resource.id)
    && BigInt(resource.amountCents) * BigInt(100) >= total * BigInt(threshold));
}
