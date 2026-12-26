"""Authenticated owner-scoped monthly category budgets."""
import re
from datetime import date
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app import auth, category_store, database
from app.financial_snapshot import MAX_CENTS
from app.pluggy_preview import response

router = APIRouter(prefix="/_internal/pluggy/budgets", include_in_schema=False)


def parse_month(value: str) -> date:
    if not re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", value):
        raise ValueError("Use a valid month in YYYY-MM format.")
    try:
        result = date.fromisoformat(value + "-01")
    except ValueError:
        raise ValueError("Use a valid month in YYYY-MM format.") from None
    if result.year < 1900:
        raise ValueError("The month is out of range.")
    return result


class BudgetKey(BaseModel):
    model_config = ConfigDict(extra="forbid")
    categoryId: UUID
    month: str

    @field_validator("month")
    @classmethod
    def valid_month(cls, value: str) -> str:
        parse_month(value)
        return value


class Budget(BudgetKey):
    limitCents: StrictInt = Field(ge=0, le=MAX_CENTS)


@router.get("")
def list_budgets(month: str, owner: UUID = Depends(auth.require_user)):
    try:
        parsed = parse_month(month)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid budget month") from None
    try:
        with database.connect() as connection:
            rows = connection.execute(
                "SELECT category_id, limit_cents FROM salvalor.budgets WHERE user_id = %s AND month = %s ORDER BY category_id",
                (owner, parsed),
            ).fetchall()
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not load budgets") from None
    return response({"budgets": [{"categoryId": str(row[0]), "month": month, "limitCents": row[1]} for row in rows]})


@router.post("")
def save_budget(payload: Budget, owner: UUID = Depends(auth.require_user)):
    try:
        with database.connect() as connection:
            category_store.lock_owner(connection, owner)
            if not connection.execute(
                """SELECT 1 FROM salvalor.categories WHERE user_id = %s AND id = %s
                AND (archived_at IS NULL OR EXISTS (
                    SELECT 1 FROM salvalor.budgets WHERE user_id = %s AND category_id = %s AND month = %s
                ))""",
                (owner, payload.categoryId, owner, payload.categoryId, parse_month(payload.month)),
            ).fetchone():
                raise HTTPException(status_code=404, detail="The category is unavailable for this owner")
            connection.execute("""
                INSERT INTO salvalor.budgets (user_id, category_id, month, limit_cents)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (user_id, category_id, month) DO UPDATE SET limit_cents = EXCLUDED.limit_cents
                """, (owner, payload.categoryId, parse_month(payload.month), payload.limitCents))
    except category_store.CategoryNotFound:
        raise HTTPException(status_code=404, detail="The category owner is unavailable") from None
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not save budget") from None
    return response({"saved": True})


@router.post("/remove")
def remove_budget(payload: BudgetKey, owner: UUID = Depends(auth.require_user)):
    try:
        with database.connect() as connection:
            row = connection.execute(
                "DELETE FROM salvalor.budgets WHERE user_id = %s AND category_id = %s AND month = %s RETURNING category_id",
                (owner, payload.categoryId, parse_month(payload.month)),
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="The budget is unavailable for this owner")
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not remove budget") from None
    return response({"deleted": True})
