"""Project goal savings with monthly contributions and explicit calendar dates."""
from datetime import date
from decimal import Decimal, ROUND_CEILING, localcontext

from app.installment_planning import month_after

MAX_MONTHS = 1200


def simulate(*, as_of: date, target_cents: int, saved_cents: int, monthly_cents: int | None,
             target_date: date | None, monthly_rate_bps: int) -> dict:
    """Accrue monthly return, then add the contribution on each monthly anniversary."""
    if saved_cents >= target_cents:
        return {"status": "complete", "months": 0, "reachedOn": as_of.isoformat(), "monthlyCents": 0}
    if (target_date is None) == (monthly_cents is None):
        raise ValueError("Supply either a target date or a monthly contribution.")
    with localcontext() as context:
        context.prec = 80
        factor = Decimal(1) + Decimal(monthly_rate_bps) / 10000
        if target_date is not None:
            months = 0
            while months < MAX_MONTHS:
                try:
                    next_date = month_after(as_of, months + 1, as_of.day)
                except ValueError:
                    break
                if next_date > target_date:
                    break
                months += 1
            if months == MAX_MONTHS and target_date > next_date:
                return {"status": "outside_range", "months": None, "monthlyCents": None}
            if months == 0:
                return {"status": "insufficient_time", "months": 0, "monthlyCents": None}
            growth = factor ** months
            series = Decimal(months) if factor == 1 else (growth - 1) / (factor - 1)
            needed = max(Decimal(0), (Decimal(target_cents) - Decimal(saved_cents) * growth) / series)
            return {"status": "ok", "months": months, "monthlyCents": int(needed.to_integral_value(rounding=ROUND_CEILING)),
                    "reachedOn": month_after(as_of, months, as_of.day).isoformat()}
        balance = Decimal(saved_cents)
        for month in range(1, MAX_MONTHS + 1):
            try:
                next_date = month_after(as_of, month, as_of.day)
            except ValueError:
                break
            balance = balance * factor + monthly_cents
            if balance >= target_cents:
                return {"status": "ok", "months": month, "reachedOn": next_date.isoformat(), "monthlyCents": monthly_cents}
            if monthly_cents == 0 and (monthly_rate_bps == 0 or saved_cents == 0):
                break
        return {"status": "unreachable", "months": None, "reachedOn": None, "monthlyCents": monthly_cents}
