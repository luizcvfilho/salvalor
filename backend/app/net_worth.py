"""Calculate net worth from explicitly dated, non-overlapping components."""

from dataclasses import dataclass
from datetime import date
from typing import Literal


@dataclass(frozen=True)
class Component:
    id: str
    name: str
    kind: Literal["asset", "liability"]
    source: str
    amount_cents: int | None
    valued_on: date | None
    included_in: str | None = None
    duplicate_of: str | None = None
    estimated: bool = False


def calculate(components: list[Component], as_of: date) -> dict:
    """Return a complete total only when every included component is available."""
    ids = [component.id for component in components]
    if len(ids) != len(set(ids)):
        raise ValueError("Component identifiers must be unique.")
    by_id = {component.id: component for component in components}
    rows = []
    assets = liabilities = 0
    complete = True
    for component in components:
        if component.kind not in ("asset", "liability"):
            raise ValueError("Invalid component kind.")
        if component.amount_cents is not None and (type(component.amount_cents) is not int or component.amount_cents < 0):
            raise ValueError("Component amounts must be nonnegative integer cents.")
        parent = by_id.get(component.included_in) if component.included_in else None
        duplicate = by_id.get(component.duplicate_of) if component.duplicate_of else None
        excluded = (parent is not None and parent.kind == "asset" and component.kind == "asset" and parent.id != component.id and parent.included_in is None) or (duplicate is not None and duplicate.id != component.id)
        available = (component.amount_cents is not None and component.valued_on is not None
                     and component.valued_on <= as_of and (component.included_in is None or excluded)
                     and (component.duplicate_of is None or duplicate is not None))
        if not excluded:
            if not available:
                complete = False
            elif component.kind == "asset":
                assets += component.amount_cents
            else:
                liabilities += component.amount_cents
        rows.append({"id": component.id, "name": component.name, "kind": component.kind,
                     "source": component.source, "amountCents": component.amount_cents if available else None,
                     "valuedOn": component.valued_on.isoformat() if component.valued_on else None,
                     "stale": bool(available and (as_of - component.valued_on).days > 30),
                     "includedIn": component.included_in, "duplicateOf": component.duplicate_of,
                     "estimated": component.estimated, "excluded": excluded, "available": available})
    if assets > 100_000_000_000_000 or liabilities > 100_000_000_000_000:
        raise ValueError("Net-worth totals exceed the supported reporting range.")
    return {"asOf": as_of.isoformat(), "assetsCents": assets, "liabilitiesCents": liabilities,
            "netWorthCents": assets - liabilities if complete else None, "complete": complete, "components": rows}
