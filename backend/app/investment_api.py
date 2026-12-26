"""Authenticated endpoints for the manual investment portfolio."""
import re
from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, field_validator

from app import auth, database, investment_store, manual_store, pluggy, pluggy_valuations, portfolio_performance
from app.financial_snapshot import MAX_CENTS, REPORT_TIMEZONE
from app.manual_api import visible_text
from app.pluggy_preview import owner_items, owner_snapshot, owner_snapshot_lock, response

router = APIRouter(prefix="/_internal/pluggy/investments", include_in_schema=False)


class ConcentrationPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: StrictBool
    threshold: StrictInt = Field(ge=1, le=100)
    excluded: list[str] = Field(max_length=1000)

    @field_validator("excluded")
    @classmethod
    def valid_resources(cls, values):
        if len(set(values)) != len(values) or any(not re.fullmatch(r"(?:manual|provider)-investment:[0-9a-fA-F-]{36}", value) for value in values):
            raise ValueError("Invalid investment identifiers.")
        return values


@router.get("/concentration")
def concentration_preferences(owner: UUID = Depends(auth.require_user)):
    try:
        with database.connect() as connection:
            row = connection.execute("SELECT enabled, threshold, excluded FROM salvalor.concentration_preferences WHERE user_id=%s", (owner,)).fetchone()
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not load concentration preferences") from None
    return response(dict(zip(("enabled", "threshold", "excluded"), row)) if row else {"enabled": False, "threshold": 30, "excluded": []})


@router.post("/concentration")
def save_concentration_preferences(payload: ConcentrationPreferences, owner: UUID = Depends(auth.require_user)):
    try:
        with database.connect() as connection:
            connection.execute("""INSERT INTO salvalor.concentration_preferences (user_id, enabled, threshold, excluded)
                VALUES (%s,%s,%s,%s) ON CONFLICT (user_id) DO UPDATE SET
                enabled=EXCLUDED.enabled, threshold=EXCLUDED.threshold, excluded=EXCLUDED.excluded""",
                (owner, payload.enabled, payload.threshold, Jsonb(payload.excluded)))
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not save concentration preferences") from None
    return response({"saved": True})


def decimal_value(value, *, positive):
    if not isinstance(value, str) or not re.fullmatch(r"\d{1,16}(?:\.\d{1,8})?", value):
        raise ValueError("Use a decimal string with at most eight fractional digits.")
    result = Decimal(value)
    if result < 0 or (positive and result == 0):
        raise ValueError("The decimal value is out of range.")
    return result


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID
    create: StrictBool


class AssetRemoval(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID


class Asset(Input):
    name: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=80)

    @field_validator("name", "category", mode="before")
    @classmethod
    def text(cls, value):
        return visible_text(value) if isinstance(value, str) else value


class Movement(Input):
    assetId: UUID
    kind: Literal["contribution", "redemption"]
    quantity: Decimal
    amountCents: StrictInt = Field(gt=0, le=MAX_CENTS)
    occurredOn: date
    accountId: UUID | None = None

    @field_validator("quantity", mode="before")
    @classmethod
    def quantity_value(cls, value):
        return decimal_value(value, positive=True)

    @field_validator("occurredOn")
    @classmethod
    def valid_date(cls, value):
        return reporting_date(value)


class Valuation(Input):
    assetId: UUID
    price: Decimal
    pricedOn: date
    estimated: StrictBool

    @field_validator("price", mode="before")
    @classmethod
    def price_value(cls, value):
        return decimal_value(value, positive=False)

    @field_validator("pricedOn")
    @classmethod
    def valid_date(cls, value):
        return reporting_date(value)


def reporting_date(value):
    if not date(1900, 1, 1) <= value <= datetime.now(REPORT_TIMEZONE).date():
        raise ValueError("Select a supported date on or before the current reporting date.")
    return value


def perform(save, payload, owner):
    try:
        with database.connect() as connection:
            save(connection, owner, payload)
            today = datetime.now(REPORT_TIMEZONE).date()
            assets = investment_store.read(connection, owner, today)
            investment_store.monthly_snapshots(assets, today)
    except (investment_store.InvestmentError, manual_store.LedgerError) as error:
        raise HTTPException(status_code=error.status, detail=error.code) from None
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not save investment data") from None
    return response({"id": str(payload.id)})


@router.get("")
def list_investments(asOf: date | None = None, owner: UUID = Depends(auth.require_user)):
    try:
        today = datetime.now(REPORT_TIMEZONE).date()
        if asOf is not None:
            try:
                reporting_date(asOf)
            except ValueError:
                raise HTTPException(status_code=422, detail="Invalid reporting date") from None
        with database.connect() as connection:
            assets = investment_store.read(connection, owner, asOf or today)
    except investment_store.InvestmentError as error:
        raise HTTPException(status_code=error.status, detail=error.code) from None
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not load investment data") from None
    return response({"assets": assets})


@router.get("/performance")
def performance(owner: UUID = Depends(auth.require_user)):
    try:
        today = datetime.now(REPORT_TIMEZONE).date()
        items = owner_items(owner)
        with owner_snapshot_lock(owner), database.connect() as connection:
            if items:
                try:
                    data = owner_snapshot(owner, items, connection)
                except pluggy.PluggyError:
                    data = {"failedConnections": len(items)}
            else:
                data = {}
            assets = investment_store.read(connection, owner, today)
            captures = pluggy_valuations.read(connection, owner) if items else []
            result = portfolio_performance.report(assets, data, captures, items, today)
    except (KeyError, psycopg.Error, investment_store.InvestmentError):
        raise HTTPException(status_code=503, detail="Could not load investment performance") from None
    return response(result)


@router.post("/asset")
def asset(payload: Asset, owner: UUID = Depends(auth.require_user)):
    return perform(investment_store.save_asset, payload, owner)


@router.post("/asset-remove")
def remove_asset(payload: AssetRemoval, owner: UUID = Depends(auth.require_user)):
    return perform(investment_store.remove_asset, payload, owner)


@router.post("/movement")
def movement(payload: Movement, owner: UUID = Depends(auth.require_user)):
    return perform(investment_store.save_movement, payload, owner)


@router.post("/valuation")
def valuation(payload: Valuation, owner: UUID = Depends(auth.require_user)):
    return perform(investment_store.save_price, payload, owner)
