"""Calculate portfolio return from dated valuations and external cash flows."""

from datetime import date
from decimal import Decimal, ROUND_HALF_UP, localcontext


def calculate_performance(
    start: date,
    end: date,
    initial_cents: int | None,
    final_cents: int | None,
    flows: list[tuple[date, int]],
) -> dict:
    """Apply Modified Dietz using closing valuations and end-of-day cash flows.

    Positive flows enter the portfolio; negative flows leave it. The caller must
    supply complete external flows and comparable valuations for both dates.
    Values and flows must use a consistent gross or net-of-cost convention.
    """
    period_flows = [(day, amount) for day, amount in flows if start < day <= end]
    net_flow = sum(amount for _, amount in period_flows)
    gain = None if initial_cents is None or final_cents is None else final_cents - initial_cents - net_flow
    result = {
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "initialCents": initial_cents,
        "finalCents": final_cents,
        "netFlowCents": net_flow,
        "gainCents": gain,
        "returnRate": None,
        "unavailableReason": None,
    }
    days = (end - start).days
    if days <= 0:
        result["unavailableReason"] = "invalid_period"
    elif initial_cents is None or final_cents is None:
        result["unavailableReason"] = "missing_valuation"
    elif initial_cents < 0 or final_cents < 0:
        result["unavailableReason"] = "negative_valuation"
    else:
        with localcontext() as context:
            context.prec = 60
            weighted_base = Decimal(initial_cents) * days + sum(
                (Decimal(amount) * (end - day).days for day, amount in period_flows), Decimal(0)
            )
            if weighted_base <= 0:
                result["unavailableReason"] = "nonpositive_base"
            else:
                rate = (Decimal(gain) * days / weighted_base).quantize(Decimal("0.00000001"), rounding=ROUND_HALF_UP)
                result["returnRate"] = format(rate, "f")
    return result
