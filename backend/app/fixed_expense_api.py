"""Owner-scoped fixed expenses and explicitly confirmed transaction matches."""
from uuid import UUID, uuid4

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator

from app import auth, database, pluggy, pluggy_preview as preview, receivable_api
from app.budget_api import parse_month
from app.category_api import CategoryInput, TransactionCategory
from app.financial_snapshot import MAX_CENTS

router = APIRouter(prefix="/_internal/pluggy/fixed-expenses", include_in_schema=False)


class MonthInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    month: str

    @field_validator("month")
    @classmethod
    def validate_month(cls, value: str) -> str:
        parse_month(value)
        return value


class Expense(MonthInput, CategoryInput):
    id: UUID | None = None
    referenceId: str = Field(pattern=r"^[0-9a-f-]{36}(\.[0-9a-f-]{36})?$")
    amountCents: int = Field(strict=True, gt=0, le=MAX_CENTS)
    dueDay: int = Field(strict=True, ge=1, le=31)
    archived: StrictBool = False

    @field_validator("referenceId")
    @classmethod
    def validate_reference(cls, value: str) -> str:
        return TransactionCategory.valid_reference(value)


class ExpenseId(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID


class Match(MonthInput):
    expenseId: UUID
    entryId: str | None = Field(pattern=r"^[0-9a-f-]{36}(\.[0-9a-f-]{36})?$")
    previousEntryId: str | None = Field(default=None, pattern=r"^[0-9a-f-]{36}(\.[0-9a-f-]{36})?$")

    @field_validator("entryId", "previousEntryId")
    @classmethod
    def validate_reference(cls, value: str | None) -> str | None:
        return TransactionCategory.valid_reference(value) if value else None


def lock(connection, owner: UUID) -> None:
    connection.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"salvalor:fixed-expenses:{owner}",))


def expense_at(connection, owner: UUID, expense_id: UUID, month):
    return connection.execute("""SELECT name, reference_id, reference_name, amount_cents, due_day, archived
        FROM salvalor.fixed_expense_versions WHERE user_id = %s AND expense_id = %s AND month <= %s
        ORDER BY month DESC LIMIT 1""", (owner, expense_id, month)).fetchone()


@router.get("")
def list_expenses(month: str, owner: UUID = Depends(auth.require_user)):
    try:
        parsed = parse_month(month)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid month") from None
    try:
        with database.connect() as connection:
            rows = connection.execute("""SELECT DISTINCT ON (v.expense_id) v.expense_id, v.name, v.reference_id,
                v.reference_name, v.amount_cents, v.due_day, v.archived, m.entry_id
                FROM salvalor.fixed_expense_versions v LEFT JOIN salvalor.fixed_expense_matches m
                ON m.user_id = v.user_id AND m.expense_id = v.expense_id AND m.month = %s
                WHERE v.user_id = %s AND v.month <= %s ORDER BY v.expense_id, v.month DESC""",
                (parsed, owner, parsed)).fetchall()
            history = connection.execute("""SELECT expense_id, entry_id, action, changed_at, id FROM salvalor.fixed_expense_match_history
                WHERE user_id = %s AND month = %s ORDER BY changed_at, id""", (owner, parsed)).fetchall()
            allocated = connection.execute("SELECT entry_id FROM salvalor.fixed_expense_matches WHERE user_id = %s", (owner,)).fetchall()
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not load fixed expenses") from None
    return preview.response({"expenses": [{"id": str(r[0]), "name": r[1], "referenceId": r[2], "referenceName": r[3],
        "amountCents": r[4], "dueDay": r[5], "archived": r[6], "entryId": r[7],
        "history": [{"id": str(h[4]), "entryId": h[1], "action": h[2], "changedAt": h[3].isoformat()} for h in history if h[0] == r[0]]} for r in rows],
        "allocated": [r[0] for r in allocated]})


@router.post("")
def save_expense(payload: Expense, owner: UUID = Depends(auth.require_user)):
    month = parse_month(payload.month)
    try:
        with preview.owner_snapshot_lock(owner), database.connect() as connection:
            lock(connection, owner)
            existing = expense_at(connection, owner, payload.id, month) if payload.id else None
            if payload.id and not existing:
                raise HTTPException(status_code=404, detail="Fixed expense is unavailable")
            if existing and payload.referenceId == existing[1]:
                reference_name = existing[2]
            else:
                reference = receivable_api.available(receivable_api.snapshot(owner, connection), payload.referenceId, ("expense",))
                reference_name = reference["name"]
            expense_id = payload.id or uuid4()
            if not payload.id:
                connection.execute("INSERT INTO salvalor.fixed_expenses (user_id, id) VALUES (%s, %s)", (owner, expense_id))
            connection.execute("""INSERT INTO salvalor.fixed_expense_versions
                (user_id, expense_id, month, name, reference_id, reference_name, amount_cents, due_day, archived)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (user_id, expense_id, month) DO UPDATE SET name = EXCLUDED.name,
                reference_id = EXCLUDED.reference_id, reference_name = EXCLUDED.reference_name,
                amount_cents = EXCLUDED.amount_cents, due_day = EXCLUDED.due_day, archived = EXCLUDED.archived""",
                (owner, expense_id, month, payload.name, payload.referenceId, reference_name, payload.amountCents, payload.dueDay, payload.archived))
    except (KeyError, psycopg.Error, pluggy.PluggyError):
        raise HTTPException(status_code=503, detail="Could not save fixed expense") from None
    return preview.response({"saved": True})


@router.post("/delete")
def delete_expense(payload: ExpenseId, owner: UUID = Depends(auth.require_user)):
    try:
        with database.connect() as connection:
            lock(connection, owner)
            if not connection.execute("SELECT 1 FROM salvalor.fixed_expenses WHERE user_id = %s AND id = %s", (owner, payload.id)).fetchone():
                raise HTTPException(status_code=404, detail="Fixed expense is unavailable")
            for table in ("fixed_expense_match_history", "fixed_expense_matches", "fixed_expense_versions"):
                connection.execute(f"DELETE FROM salvalor.{table} WHERE user_id = %s AND expense_id = %s", (owner, payload.id))
            connection.execute("DELETE FROM salvalor.fixed_expenses WHERE user_id = %s AND id = %s", (owner, payload.id))
    except (KeyError, psycopg.Error):
        raise HTTPException(status_code=503, detail="Could not delete fixed expense") from None
    return preview.response({"deleted": True})


@router.post("/match")
def save_match(payload: Match, owner: UUID = Depends(auth.require_user)):
    month = parse_month(payload.month)
    try:
        with preview.owner_snapshot_lock(owner), database.connect() as connection:
            lock(connection, owner)
            expense = expense_at(connection, owner, payload.expenseId, month)
            if not expense or expense[5]:
                raise HTTPException(status_code=404, detail="Fixed expense is unavailable")
            current = connection.execute("SELECT entry_id FROM salvalor.fixed_expense_matches WHERE user_id = %s AND expense_id = %s AND month = %s",
                (owner, payload.expenseId, month)).fetchone()
            old = current[0] if current else None
            if old != payload.previousEntryId:
                raise HTTPException(status_code=409, detail="The match has changed")
            if old == payload.entryId:
                return preview.response({"saved": True})
            if payload.entryId:
                entry = receivable_api.available(receivable_api.snapshot(owner, connection), payload.entryId, ("expense",))
                if entry["date"][:7] != payload.month:
                    raise HTTPException(status_code=422, detail="The transaction must belong to the selected month")
                if connection.execute("SELECT 1 FROM salvalor.fixed_expense_matches WHERE user_id = %s AND entry_id = %s", (owner, payload.entryId)).fetchone():
                    raise HTTPException(status_code=409, detail="Transaction is already allocated")
            if old:
                connection.execute("DELETE FROM salvalor.fixed_expense_matches WHERE user_id = %s AND expense_id = %s AND month = %s", (owner, payload.expenseId, month))
                connection.execute("INSERT INTO salvalor.fixed_expense_match_history (user_id, expense_id, month, entry_id, action) VALUES (%s, %s, %s, %s, 'unlinked')", (owner, payload.expenseId, month, old))
            if payload.entryId:
                connection.execute("INSERT INTO salvalor.fixed_expense_matches (user_id, expense_id, month, entry_id) VALUES (%s, %s, %s, %s)", (owner, payload.expenseId, month, payload.entryId))
                connection.execute("INSERT INTO salvalor.fixed_expense_match_history (user_id, expense_id, month, entry_id, action) VALUES (%s, %s, %s, %s, 'linked')", (owner, payload.expenseId, month, payload.entryId))
    except (KeyError, psycopg.Error, pluggy.PluggyError):
        raise HTTPException(status_code=503, detail="Could not save fixed expense match") from None
    return preview.response({"saved": True})
