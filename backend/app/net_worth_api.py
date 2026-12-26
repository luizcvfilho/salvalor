"""Authenticated net-worth records and dated reporting."""
from calendar import monthrange
from dataclasses import replace
from datetime import date, datetime
from typing import Literal
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app import auth, database, investment_store, manual_store, net_worth, pluggy
from app.financial_snapshot import MAX_CENTS, REPORT_TIMEZONE
from app.manual_api import report_date, visible_text
from app.pluggy_preview import owner_items, owner_snapshot, owner_snapshot_lock, response

router = APIRouter(prefix="/_internal/pluggy/net-worth", include_in_schema=False)


class Valuation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    name: str = Field(min_length=1, max_length=100)
    kind: Literal["asset", "liability"]
    amountCents: StrictInt = Field(ge=0, le=MAX_CENTS)
    valuedOn: date

    @field_validator("name", mode="before")
    @classmethod
    def valid_name(cls, value):
        result = visible_text(value) if isinstance(value, str) else value
        if not result:
            raise ValueError("Name is required.")
        return result

    @field_validator("valuedOn")
    @classmethod
    def valid_date(cls, value):
        return report_date(value)


class ItemKey(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID


class OverlapDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    manualId: str = Field(max_length=80)
    providerId: str = Field(max_length=80)
    decision: Literal["distinct", "duplicate", "unknown"]


class CardDebt(BaseModel):
    model_config = ConfigDict(extra="forbid")
    cardId: UUID
    amountCents: StrictInt | None = Field(ge=0, le=MAX_CENTS)
    valuedOn: date

    @field_validator("valuedOn")
    @classmethod
    def valid_date(cls, value):
        return report_date(value)


def manual_components(connection, owner, day):
    ledger = manual_store.read(connection, owner, day)
    components = []
    for account in [*ledger["accounts"], *ledger["archivedAccounts"], *ledger["cards"], *ledger["archivedCards"]]:
        opening = account["manual"]["openingOn"]
        if opening and opening > day.isoformat():
            continue
        is_card = "usedCents" in account
        if is_card:
            debt = account["manual"]["openingCents"] + sum(
                row["amountCents"] * (1 if row["kind"] == "expense" else -1)
                for row in ledger["transactions"] if row.get("cardId") == account["id"])
            amount = -debt
        else:
            amount = account["balanceCents"]
        kind = "liability" if amount < 0 or (is_card and amount == 0) else "asset"
        components.append(net_worth.Component(f"manual-account:{account['id']}", account["name"], kind,
            "manual_card" if is_card else "manual_account", abs(amount) if opening else None, day if opening else None))
    for asset in investment_store.read(connection, owner, day):
        if not asset["movements"]:
            continue
        components.append(net_worth.Component(f"manual-investment:{asset['id']}", asset["name"], "asset",
            "manual_investment", asset["balanceCents"], date.fromisoformat(asset["priceOn"]) if asset["priceOn"] else (day if asset["balanceCents"] == 0 else None)))
    rows = connection.execute("""SELECT i.id, i.name, i.kind, v.amount_cents, v.valued_on
        FROM salvalor.net_worth_items i JOIN LATERAL (
          SELECT amount_cents, valued_on FROM salvalor.net_worth_valuations
          WHERE user_id=i.user_id AND item_id=i.id AND valued_on<=%s ORDER BY valued_on DESC LIMIT 1
        ) v ON true WHERE i.user_id=%s ORDER BY i.name,i.id""", (day, owner)).fetchall()
    components.extend(net_worth.Component(f"manual-item:{id}", name, kind, "manual_item", amount, valued)
                      for id, name, kind, amount, valued in rows)
    return components


def provider_components(data, day):
    components = []
    for account in data.get("accounts", []):
        amount = account["balanceCents"]
        components.append(net_worth.Component(f"provider-account:{account['id']}", account["name"],
            "liability" if amount is not None and amount < 0 else "asset", "open_finance",
            abs(amount) if amount is not None else None, date.fromisoformat(account["asOf"]) if account.get("asOf") else None))
    for investment in data.get("investments", []):
        linked = investment.get("includedInAccountId")
        components.append(net_worth.Component(f"provider-investment:{investment['id']}", investment["name"], "asset", "open_finance",
            investment["balanceCents"], date.fromisoformat(investment["asOf"]) if investment.get("asOf") else None,
            f"provider-account:{linked}" if linked else None))
    for card in data.get("cards", []):
        amount = card.get("debtEstimateCents")
        valued = card.get("debtEstimateAsOf")
        components.append(net_worth.Component(f"provider-card:{card['id']}", card["name"] or "Cartão",
            "asset" if amount is not None and amount < 0 else "liability", "open_finance",
            abs(amount) if amount is not None else None, date.fromisoformat(valued) if valued else None, estimated=True))
    if data.get("failedConnections") or data.get("failedInvestments"):
        components.append(net_worth.Component("provider:unavailable", "Open Finance", "asset", "open_finance", None, None))
    if any(investment.get("possibleIncludedAccountIds") for investment in data.get("investments", [])):
        components.append(net_worth.Component("provider:investment-overlap", "Possível duplicação de investimento", "asset", "open_finance", None, None))
    return components


def save_capture(connection, owner, day, components):
    connection.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"salvalor:net-worth-capture:{owner}",))
    connection.execute("DELETE FROM salvalor.net_worth_provider_captures WHERE user_id=%s AND captured_on=%s", (owner, day))
    connection.execute("INSERT INTO salvalor.net_worth_provider_captures (user_id,captured_on) VALUES (%s,%s)", (owner, day))
    for item in components:
        connection.execute("""INSERT INTO salvalor.net_worth_provider_values
            (user_id,captured_on,component_id,name,kind,amount_cents,valued_on,included_in)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
            (owner, day, item.id, item.name, item.kind, item.amount_cents, item.valued_on, item.included_in))


def read_capture(connection, owner, day):
    capture = connection.execute("""SELECT captured_on FROM salvalor.net_worth_provider_captures
        WHERE user_id=%s AND captured_on<=%s ORDER BY captured_on DESC LIMIT 1""", (owner, day)).fetchone()
    if not capture:
        return None
    rows = connection.execute("""SELECT component_id,name,kind,amount_cents,valued_on,included_in
        FROM salvalor.net_worth_provider_values WHERE user_id=%s AND captured_on=%s ORDER BY component_id""", (owner, capture[0])).fetchall()
    return capture[0], [net_worth.Component(id, name, kind, "open_finance", amount, valued, included, estimated=id.startswith("provider-card:"))
                        for id, name, kind, amount, valued, included in rows]


def overlap_pairs(manual, remote):
    for local in manual:
        for provider in remote:
            if provider.included_in:
                continue
            compatible = ((local.source in ("manual_account", "manual_investment") and
                           provider.id.startswith(("provider-account:", "provider-investment:"))) or
                          (local.source == "manual_card" and provider.id.startswith("provider-card:")))
            if compatible:
                yield local, provider


def apply_decisions(connection, owner, day, manual, remote):
    decisions = {(manual_id, provider_id): decision for manual_id, provider_id, decision in connection.execute("""
        SELECT DISTINCT ON (manual_id, provider_id) manual_id, provider_id, decision
        FROM salvalor.net_worth_overlap_decisions WHERE user_id=%s AND effective_on<=%s
        ORDER BY manual_id, provider_id, effective_on DESC""", (owner, day)).fetchall()}
    pairs = list(overlap_pairs(manual, remote))
    duplicates = {local.id: provider.id for local, provider in pairs if decisions.get((local.id, provider.id)) == "duplicate"}
    candidates = [{"manualId": local.id, "manualName": local.name, "providerId": provider.id,
                   "providerName": provider.name, "decision": decisions.get((local.id, provider.id), "unknown")}
                  for local, provider in pairs if local.id not in duplicates or duplicates[local.id] == provider.id]
    manual = [replace(component, duplicate_of=duplicates[component.id]) if component.id in duplicates else component for component in manual]
    return manual, candidates


def apply_card_debts(connection, owner, day, components):
    debts = {str(card): (valued, amount) for card, valued, amount in connection.execute("""
        SELECT DISTINCT ON (card_id) card_id, valued_on, amount_cents FROM salvalor.net_worth_card_debts
        WHERE user_id=%s AND valued_on<=%s ORDER BY card_id, valued_on DESC""", (owner, day)).fetchall()}
    result = []
    for component in components:
        debt = debts.get(component.id.removeprefix("provider-card:")) if component.id.startswith("provider-card:") else None
        if debt and debt[1] is not None:
            component = replace(component, kind="liability", source="manual_card_debt", amount_cents=debt[1], valued_on=debt[0], estimated=False)
        result.append(component)
    return result


def report(connection, owner, day, today, provider, has_connections):
    components = manual_components(connection, owner, day)
    captured_on = None
    if has_connections:
        if day != today:
            capture = read_capture(connection, owner, day)
            if capture is None:
                remote = [net_worth.Component("provider:history", "Histórico Open Finance", "asset", "open_finance", None, None)]
            else:
                captured_on, remote = capture
        else:
            remote = provider_components(provider, day)
        remote = apply_card_debts(connection, owner, day, remote)
        components, candidates = apply_decisions(connection, owner, day, components, remote)
        if any(candidate["decision"] == "unknown" for candidate in candidates):
            components.append(net_worth.Component("provider:overlap", "Possível sobreposição de registros", "asset", "open_finance", None, None))
        components.extend(remote)
    else:
        candidates = []
    result = net_worth.calculate(components, day)
    result["capturedOn"] = captured_on.isoformat() if captured_on else (
        today.isoformat() if has_connections and day == today and not provider.get("failedConnections") and not provider.get("failedInvestments") else None)
    result["overlapCandidates"] = candidates
    return result


def month_end(day, months_back):
    index = day.year * 12 + day.month - 1 - months_back
    year, month = divmod(index, 12)
    return date(year, month + 1, monthrange(year, month + 1)[1])


@router.get("")
def get_report(asOf: date | None = None, owner: UUID = Depends(auth.require_user)):
    today = datetime.now(REPORT_TIMEZONE).date()
    day = asOf or today
    try:
        report_date(day)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid reporting date") from None
    try:
        items = owner_items(owner)
        with owner_snapshot_lock(owner), database.connect() as connection:
            provider = {}
            if items and day == today:
                try:
                    provider = owner_snapshot(owner, items, connection)
                except pluggy.PluggyError:
                    provider = {"failedConnections": len(items)}
                if not provider.get("failedConnections") and not provider.get("failedInvestments"):
                    save_capture(connection, owner, today, provider_components(provider, today))
            current = report(connection, owner, day, today, provider, bool(items))
            history = [report(connection, owner, end, today, {}, bool(items)) for offset in range(5, -1, -1)
                       if (end := month_end(day, offset)) < day and end.year >= 1900]
            rows = connection.execute("""SELECT i.id,i.name,i.kind,v.valued_on,v.amount_cents
                FROM salvalor.net_worth_items i JOIN salvalor.net_worth_valuations v ON v.user_id=i.user_id AND v.item_id=i.id
                WHERE i.user_id=%s ORDER BY i.name,i.id,v.valued_on DESC""", (owner,)).fetchall()
    except (KeyError, ValueError, psycopg.Error, investment_store.InvestmentError):
        raise HTTPException(status_code=503, detail="Could not load net worth") from None
    return response({"report": current, "history": history, "valuations": [
        {"id": str(id), "name": name, "kind": kind, "valuedOn": valued.isoformat(), "amountCents": amount}
        for id, name, kind, valued, amount in rows]})


@router.post("/valuation")
def save_valuation(payload: Valuation, owner: UUID = Depends(auth.require_user)):
    try:
        with database.connect() as connection:
            manual_store.lock_owner(connection, owner)
            row = connection.execute("""INSERT INTO salvalor.net_worth_items (id,user_id,name,kind)
                VALUES (%s,%s,%s,%s) ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name
                WHERE net_worth_items.user_id=EXCLUDED.user_id AND net_worth_items.kind=EXCLUDED.kind RETURNING id""",
                (payload.id, owner, payload.name, payload.kind)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Item unavailable")
            connection.execute("""INSERT INTO salvalor.net_worth_valuations (user_id,item_id,valued_on,amount_cents)
                VALUES (%s,%s,%s,%s) ON CONFLICT (user_id,item_id,valued_on)
                DO UPDATE SET amount_cents=EXCLUDED.amount_cents""", (owner, payload.id, payload.valuedOn, payload.amountCents))
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not save valuation") from None
    return response({"saved": True})


@router.post("/remove")
def remove_item(payload: ItemKey, owner: UUID = Depends(auth.require_user)):
    try:
        with database.connect() as connection:
            manual_store.lock_owner(connection, owner)
            connection.execute("DELETE FROM salvalor.net_worth_valuations WHERE user_id=%s AND item_id=%s", (owner, payload.id))
            row = connection.execute("DELETE FROM salvalor.net_worth_items WHERE user_id=%s AND id=%s RETURNING id", (owner, payload.id)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Item unavailable")
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not remove item") from None
    return response({"deleted": True})


@router.post("/overlap")
def save_overlap(payload: OverlapDecision, owner: UUID = Depends(auth.require_user)):
    try:
        items = owner_items(owner)
        if not items:
            raise HTTPException(status_code=404, detail="Resources unavailable")
        today = datetime.now(REPORT_TIMEZONE).date()
        with owner_snapshot_lock(owner), database.connect() as connection:
            data = owner_snapshot(owner, items, connection)
            if data.get("failedConnections") or data.get("failedInvestments"):
                raise HTTPException(status_code=409, detail="Provider data unavailable")
            manual_store.lock_owner(connection, owner)
            manual = manual_components(connection, owner, today)
            remote = provider_components(data, today)
            if (payload.manualId, payload.providerId) not in {(a.id, b.id) for a, b in overlap_pairs(manual, remote)}:
                raise HTTPException(status_code=404, detail="Resources unavailable")
            if payload.decision == "duplicate":
                current = connection.execute("""SELECT DISTINCT ON (provider_id) provider_id,decision
                    FROM salvalor.net_worth_overlap_decisions WHERE user_id=%s AND manual_id=%s AND effective_on<=%s
                    ORDER BY provider_id,effective_on DESC""", (owner, payload.manualId, today)).fetchall()
                if any(provider != payload.providerId and decision == "duplicate" for provider, decision in current):
                    raise HTTPException(status_code=409, detail="Resource already linked")
            connection.execute("""INSERT INTO salvalor.net_worth_overlap_decisions (user_id,manual_id,provider_id,effective_on,decision)
                VALUES (%s,%s,%s,%s,%s) ON CONFLICT (user_id,manual_id,provider_id,effective_on)
                DO UPDATE SET decision=EXCLUDED.decision""", (owner, payload.manualId, payload.providerId, today, payload.decision))
    except (KeyError, ValueError, psycopg.Error, pluggy.PluggyError, investment_store.InvestmentError):
        raise HTTPException(status_code=503, detail="Could not save overlap decision") from None
    return response({"saved": True})


@router.post("/card-debt")
def save_card_debt(payload: CardDebt, owner: UUID = Depends(auth.require_user)):
    try:
        items = owner_items(owner)
        if not items:
            raise HTTPException(status_code=404, detail="Card unavailable")
        with owner_snapshot_lock(owner), database.connect() as connection:
            data = owner_snapshot(owner, items, connection)
            if data.get("failedConnections"):
                raise HTTPException(status_code=409, detail="Provider data unavailable")
            if str(payload.cardId) not in {card["id"] for card in data.get("cards", [])}:
                raise HTTPException(status_code=404, detail="Card unavailable")
            connection.execute("""INSERT INTO salvalor.net_worth_card_debts (user_id,card_id,valued_on,amount_cents)
                VALUES (%s,%s,%s,%s) ON CONFLICT (user_id,card_id,valued_on)
                DO UPDATE SET amount_cents=EXCLUDED.amount_cents""", (owner, payload.cardId, payload.valuedOn, payload.amountCents))
    except (KeyError, ValueError, psycopg.Error, pluggy.PluggyError):
        raise HTTPException(status_code=503, detail="Could not save card debt") from None
    return response({"saved": True})
