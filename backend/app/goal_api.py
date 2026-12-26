"""Owner-scoped goals, allocations, and savings projections."""
from dataclasses import replace
from datetime import date, datetime
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, field_validator, model_validator

from app import auth, database, goal_simulation, investment_store, net_worth_api, pluggy
from app.financial_snapshot import MAX_CENTS, REPORT_TIMEZONE
from app.manual_api import visible_text
from app.pluggy_preview import owner_snapshot, owner_snapshot_lock, response

router = APIRouter(prefix="/_internal/pluggy/goals", include_in_schema=False)


class Goal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    name: str = Field(min_length=1, max_length=100)
    targetCents: StrictInt = Field(gt=0, le=MAX_CENTS)
    targetDate: date | None = None
    emergency: StrictBool = False

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value):
        return visible_text(value) if isinstance(value, str) else value

    @field_validator("targetDate")
    @classmethod
    def valid_date(cls, value):
        if value is not None and value.year < 1900:
            raise ValueError("Invalid target date.")
        return value


class Allocation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    goalId: UUID
    resourceId: str = Field(pattern=r"^(manual|provider)-(account|investment):[0-9a-fA-F-]{36}$")
    amountCents: StrictInt = Field(ge=0, le=MAX_CENTS)
    liquidityDays: StrictInt | None = Field(default=None, ge=0, le=36500)


class Projection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    asOf: date
    targetCents: StrictInt = Field(gt=0, le=MAX_CENTS)
    savedCents: StrictInt = Field(ge=0, le=MAX_CENTS)
    monthlyCents: StrictInt | None = Field(default=None, ge=0, le=MAX_CENTS)
    targetDate: date | None = None
    monthlyRateBps: StrictInt = Field(default=0, ge=0, le=10000)

    @model_validator(mode="after")
    def validate_inputs(self):
        if self.asOf.year < 1900 or (self.targetDate and self.targetDate < self.asOf):
            raise ValueError("Invalid projection dates.")
        if (self.monthlyCents is None) == (self.targetDate is None):
            raise ValueError("Supply either a target date or a monthly contribution.")
        return self


def resources(connection, owner, today):
    """Return owner resources with conservative overlap and data-availability flags."""
    items = tuple(row[0] for row in connection.execute(
        "SELECT item_id FROM salvalor.pluggy_connections WHERE user_id=%s ORDER BY created_at,item_id", (owner,)).fetchall())
    manual = net_worth_api.manual_components(connection, owner, today)
    remote = []
    candidates = []
    labels = {}
    failed = False
    if items:
        try:
            data = owner_snapshot(owner, items, connection)
            failed = bool(data.get("failedConnections") or data.get("failedInvestments")
                          or any(item.get("possibleIncludedAccountIds") for item in data.get("investments", [])))
            remote = net_worth_api.provider_components(data, today)
            for kind, key in (("account", "accounts"), ("investment", "investments")):
                for item in data.get(key, []):
                    if item.get("bank"):
                        labels[f"provider-{kind}:{item['id']}"] = f"{item['name']} · {item['bank']}"
            dates = {f"provider-account:{account['id']}": account.get("_balanceValuedOn", account.get("asOf"))
                     for account in data.get("accounts", [])}
            remote = [replace(component, valued_on=date.fromisoformat(dates[component.id]) if dates[component.id] else None)
                      if component.id in dates else component for component in remote]
        except pluggy.PluggyError:
            failed = True
        manual, candidates = net_worth_api.apply_decisions(connection, owner, today, manual, remote)
    return compile_resources(manual, remote, candidates, failed, today, labels)


def compile_resources(manual, remote, candidates, failed, today, labels=None):
    prefixes = ("manual-account:", "manual-investment:", "provider-account:", "provider-investment:")
    uncertain = {key for candidate in candidates if candidate["decision"] == "unknown"
                 and candidate["manualId"].startswith(prefixes[:2]) and candidate["providerId"].startswith(prefixes[2:])
                 for key in (candidate["manualId"], candidate["providerId"])}
    result = {}
    components = [*manual, *remote]
    by_id = {item.id: item for item in components}
    labels = labels or {}
    display_names = {item.id: labels.get(item.id, item.name) for item in components}
    name_counts = {}
    suffix_counts = {}
    for item in components:
        if item.id.startswith(prefixes) and item.source != "manual_card":
            name = display_names[item.id]
            name_counts[name] = name_counts.get(name, 0) + 1
            suffix = (name, item.id[-8:])
            suffix_counts[suffix] = suffix_counts.get(suffix, 0) + 1
    for item in components:
        name = display_names[item.id]
        if name_counts.get(name, 0) > 1:
            identifier = item.id if suffix_counts[(name, item.id[-8:])] > 1 else item.id[-8:]
            display_names[item.id] = f"{name} · {identifier}"
    for item in components:
        if (item.kind != "asset" or not item.id.startswith(prefixes)
                or item.source == "manual_card"):
            continue
        reference = item.duplicate_of or item.included_in
        parent = by_id.get(reference) if reference else None
        duplicate = bool(parent and parent.kind == "asset" and parent.id != item.id)
        invalid_reference = bool(reference and not duplicate)
        valid = item.amount_cents is not None and item.amount_cents >= 0 and item.valued_on is not None and item.valued_on <= today
        blocked = failed or item.id in uncertain or invalid_reference
        result[item.id] = {"id": item.id, "name": display_names[item.id], "source": item.source,
                           "amountCents": item.amount_cents if valid else None,
                           "valuedOn": item.valued_on.isoformat() if item.valued_on else None,
                           "stale": bool(valid and (today - item.valued_on).days > 30),
                           "excluded": duplicate, "referenceName": display_names[parent.id] if duplicate else None,
                           "referenceType": ("duplicate" if item.duplicate_of else "included") if duplicate else None,
                           "overlapPending": item.id in uncertain or invalid_reference,
                           "eligible": bool(valid and not duplicate and not blocked)}
    return result, failed or bool(uncertain)


def lock(connection, owner):
    connection.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"salvalor:goal-allocations:{owner}",))


@router.get("")
def list_goals(owner: UUID = Depends(auth.require_user)):
    day = datetime.now(REPORT_TIMEZONE).date()
    try:
        with owner_snapshot_lock(owner), database.connect() as connection:
            connection.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
            available, incomplete = resources(connection, owner, day)
            goal_rows = connection.execute("SELECT id,name,target_cents,target_date,emergency FROM salvalor.goals WHERE user_id=%s ORDER BY emergency DESC,name,id", (owner,)).fetchall()
            allocations = connection.execute("SELECT goal_id,resource_id,amount_cents,liquidity_days FROM salvalor.goal_allocations WHERE user_id=%s", (owner,)).fetchall()
    except (KeyError, ValueError, psycopg.Error, investment_store.InvestmentError):
        raise HTTPException(status_code=503, detail="Could not load goals") from None
    totals = {}
    for _, resource_id, amount, _ in allocations:
        totals[resource_id] = totals.get(resource_id, 0) + amount
    for resource in available.values():
        resource["allocatedCents"] = totals.get(resource["id"], 0)
        resource["overallocated"] = resource["amountCents"] is None or resource["allocatedCents"] > resource["amountCents"]
    goals = []
    for id, name, target, deadline, emergency in goal_rows:
        rows = [{"resourceId": resource_id, "amountCents": amount, "liquidityDays": liquidity,
                 "available": resource_id in available and available[resource_id]["eligible"] and not available[resource_id]["overallocated"]}
                for goal_id, resource_id, amount, liquidity in allocations if goal_id == id]
        funded = sum(row["amountCents"] for row in rows) if all(row["available"] for row in rows) else None
        goals.append({"id": str(id), "name": name, "targetCents": target, "targetDate": deadline.isoformat() if deadline else None,
                      "emergency": emergency, "fundedCents": funded, "remainingCents": max(0, target - funded) if funded is not None else None, "allocations": rows})
    counted = [resource for resource in available.values() if not resource["excluded"]]
    total = sum(resource["amountCents"] for resource in counted if resource["amountCents"] is not None)
    allocated = sum(resource["allocatedCents"] for resource in counted)
    balance_complete = not incomplete and total <= MAX_CENTS and all(resource["eligible"] for resource in counted)
    allocations_valid = (all(not resource["overallocated"] for resource in counted)
                         and all(resource_id in available and available[resource_id]["eligible"] for _, resource_id, _, _ in allocations))
    return response({"asOf": day.isoformat(), "goals": goals, "resources": list(available.values()),
                     "summary": {"totalCents": total if balance_complete else None,
                                 "availableCents": total - allocated if balance_complete and allocations_valid else None,
                                 "stale": any(resource["stale"] for resource in counted),
                                 "incomplete": not balance_complete or not allocations_valid}})


@router.post("")
def save_goal(payload: Goal, owner: UUID = Depends(auth.require_user)):
    try:
        with database.connect() as connection:
            lock(connection, owner)
            connection.execute("""INSERT INTO salvalor.goals (user_id,id,name,target_cents,target_date,emergency)
                VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (user_id,id) DO UPDATE SET
                name=EXCLUDED.name,target_cents=EXCLUDED.target_cents,target_date=EXCLUDED.target_date,emergency=EXCLUDED.emergency""",
                (owner,payload.id,payload.name,payload.targetCents,payload.targetDate,payload.emergency))
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="An emergency goal already exists") from None
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not save goal") from None
    return response({"saved": True})


@router.post("/allocation")
def save_allocation(payload: Allocation, owner: UUID = Depends(auth.require_user)):
    day = datetime.now(REPORT_TIMEZONE).date()
    try:
        with owner_snapshot_lock(owner), database.connect() as connection:
            lock(connection, owner)
            if not connection.execute("SELECT 1 FROM salvalor.goals WHERE user_id=%s AND id=%s", (owner, payload.goalId)).fetchone():
                raise HTTPException(status_code=404, detail="Goal unavailable")
            if payload.amountCents == 0:
                connection.execute("DELETE FROM salvalor.goal_allocations WHERE user_id=%s AND goal_id=%s AND resource_id=%s", (owner,payload.goalId,payload.resourceId))
            else:
                resource = resources(connection, owner, day)[0].get(payload.resourceId)
                other = connection.execute("SELECT COALESCE(SUM(amount_cents),0) FROM salvalor.goal_allocations WHERE user_id=%s AND resource_id=%s AND goal_id<>%s", (owner,payload.resourceId,payload.goalId)).fetchone()[0]
                if not resource or not resource["eligible"] or other + payload.amountCents > resource["amountCents"]:
                    raise HTTPException(status_code=409, detail="Resource balance is unavailable or insufficient")
                connection.execute("""INSERT INTO salvalor.goal_allocations (user_id,goal_id,resource_id,amount_cents,liquidity_days)
                    VALUES (%s,%s,%s,%s,%s) ON CONFLICT (user_id,goal_id,resource_id) DO UPDATE SET
                    amount_cents=EXCLUDED.amount_cents,liquidity_days=EXCLUDED.liquidity_days""",
                    (owner,payload.goalId,payload.resourceId,payload.amountCents,payload.liquidityDays))
    except (KeyError, ValueError, psycopg.Error, investment_store.InvestmentError):
        raise HTTPException(status_code=503, detail="Could not save allocation") from None
    return response({"saved": True})


@router.post("/simulate")
def simulate_goal(payload: Projection, owner: UUID = Depends(auth.require_user)):
    result = goal_simulation.simulate(as_of=payload.asOf, target_cents=payload.targetCents, saved_cents=payload.savedCents,
                                      monthly_cents=payload.monthlyCents, target_date=payload.targetDate, monthly_rate_bps=payload.monthlyRateBps)
    return response(result)
