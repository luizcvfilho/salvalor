"""Owner-scoped manual investments with exact quantities and linked cash entries."""
from calendar import monthrange
from datetime import date
from decimal import Decimal, ROUND_HALF_UP, localcontext
from uuid import UUID

from app import manual_store, receivable_store
from app.financial_snapshot import MAX_CENTS


class InvestmentError(ValueError):
    def __init__(self, code: str, status: int = 409):
        self.code, self.status = code, status
        super().__init__(code)


def lock(connection, owner):
    manual_store.lock_owner(connection, owner)


def require_asset(connection, owner, asset_id):
    if not connection.execute("SELECT 1 FROM salvalor.investment_assets WHERE user_id = %s AND id = %s", (owner, asset_id)).fetchone():
        raise InvestmentError("asset_unavailable", 404)


def remove_asset(connection, owner, payload):
    receivable_store.lock(connection, owner)
    lock(connection, owner)
    require_asset(connection, owner, payload.id)
    entries = connection.execute("""SELECT t.id, t.account_id FROM salvalor.investment_movements m
        JOIN salvalor.transactions t ON t.user_id = m.user_id AND t.id = m.cash_transaction_id
        WHERE m.user_id = %s AND m.asset_id = %s""", (owner, payload.id)).fetchall()
    connection.execute("DELETE FROM salvalor.investment_prices WHERE user_id = %s AND asset_id = %s", (owner, payload.id))
    connection.execute("DELETE FROM salvalor.investment_movements WHERE user_id = %s AND asset_id = %s", (owner, payload.id))
    if entries:
        ids = [entry_id for entry_id, _ in entries]
        connection.execute("DELETE FROM salvalor.transaction_tags WHERE user_id = %s AND entry_id = ANY(%s)",
                           (owner, [str(entry_id) for entry_id in ids]))
        connection.execute("DELETE FROM salvalor.transactions WHERE user_id = %s AND id = ANY(%s)", (owner, ids))
    connection.execute("DELETE FROM salvalor.investment_assets WHERE user_id = %s AND id = %s", (owner, payload.id))
    for account_id in {account_id for _, account_id in entries}:
        account = manual_store.get_account(connection, owner, account_id)
        if account and account.archived and manual_store.has_unsettled_balance(connection, owner, account):
            manual_store.archive_account(connection, owner, account_id, archived=False)
    manual_store.check_total(connection, owner)


def save_asset(connection, owner, payload):
    lock(connection, owner)
    if payload.create:
        row = connection.execute("""INSERT INTO salvalor.investment_assets (id, user_id, name, category)
            VALUES (%s, %s, %s, %s) ON CONFLICT (id) DO NOTHING RETURNING id""",
            (payload.id, owner, payload.name, payload.category)).fetchone()
        if not row:
            existing = connection.execute("SELECT name, category FROM salvalor.investment_assets WHERE id = %s AND user_id = %s", (payload.id, owner)).fetchone()
            if existing != (payload.name, payload.category):
                raise InvestmentError("asset_unavailable", 404)
    else:
        row = connection.execute("UPDATE salvalor.investment_assets SET name = %s, category = %s WHERE id = %s AND user_id = %s RETURNING id",
                                 (payload.name, payload.category, payload.id, owner)).fetchone()
        if not row:
            raise InvestmentError("asset_unavailable", 404)


def save_movement(connection, owner, payload):
    lock(connection, owner)
    require_asset(connection, owner, payload.assetId)
    existing = connection.execute("""SELECT asset_id, kind, quantity, amount_cents, occurred_on, cash_transaction_id
        FROM salvalor.investment_movements WHERE user_id = %s AND id = %s""", (owner, payload.id)).fetchone()
    if payload.create and existing:
        account = connection.execute("SELECT account_id FROM salvalor.transactions WHERE user_id = %s AND id = %s", (owner, existing[5])).fetchone() if existing[5] else None
        if existing[:5] != (payload.assetId, payload.kind, payload.quantity, payload.amountCents, payload.occurredOn) or (account[0] if account else None) != payload.accountId:
            raise InvestmentError("create_conflict")
        return
    if not payload.create and not existing:
        raise InvestmentError("movement_unavailable", 404)
    if existing and existing[0] != payload.assetId:
        raise InvestmentError("movement_asset_conflict")
    if payload.accountId:
        account = manual_store.active_account(connection, owner, payload.accountId)
        if account.kind != "bank" or (account.opening_on and payload.occurredOn < account.opening_on):
            raise InvestmentError("invalid_movement_account", 422)
    cash_id = existing[5] if existing else None
    if cash_id:
        old_account = connection.execute("SELECT account_id FROM salvalor.transactions WHERE user_id = %s AND id = %s", (owner, cash_id)).fetchone()[0]
        manual_store.active_account(connection, owner, old_account)
    if cash_id and not payload.accountId:
        if connection.execute("SELECT 1 FROM salvalor.transaction_tags WHERE user_id = %s AND entry_id = %s LIMIT 1", (owner, str(cash_id))).fetchone():
            raise InvestmentError("movement_has_tags")
        connection.execute("UPDATE salvalor.investment_movements SET cash_transaction_id = NULL WHERE user_id = %s AND id = %s", (owner, payload.id))
        connection.execute("DELETE FROM salvalor.transactions WHERE user_id = %s AND id = %s", (owner, cash_id))
        cash_id = None
    if payload.accountId:
        description = "Aplicação em investimento" if payload.kind == "contribution" else "Resgate de investimento"
        direction = "debit" if payload.kind == "contribution" else "credit"
        if cash_id:
            connection.execute("""UPDATE salvalor.transactions SET account_id=%s, occurred_on=%s, description=%s,
                amount=%s::numeric / 100, direction=%s, updated_at=CURRENT_TIMESTAMP WHERE user_id=%s AND id=%s""",
                (payload.accountId, payload.occurredOn, description, payload.amountCents, direction, owner, cash_id))
        else:
            cash_id = payload.id
            row = connection.execute("""INSERT INTO salvalor.transactions (id, user_id, account_id, occurred_on, description, amount,
                currency, direction, status, kind) VALUES (%s, %s, %s, %s, %s, %s::numeric / 100, 'BRL', %s, 'posted', 'transfer')
                ON CONFLICT (id) DO NOTHING RETURNING id""", (cash_id, owner, payload.accountId, payload.occurredOn,
                description, payload.amountCents, direction)).fetchone()
            if not row:
                raise InvestmentError("movement_unavailable", 404)
    if payload.create:
        row = connection.execute("""INSERT INTO salvalor.investment_movements (id, user_id, asset_id, kind, quantity, amount_cents, occurred_on, cash_transaction_id)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (id) DO NOTHING RETURNING id""",
            (payload.id, owner, payload.assetId, payload.kind, payload.quantity, payload.amountCents, payload.occurredOn, cash_id)).fetchone()
        if not row:
            raise InvestmentError("movement_unavailable", 404)
    else:
        connection.execute("""UPDATE salvalor.investment_movements SET kind=%s, quantity=%s, amount_cents=%s, occurred_on=%s, cash_transaction_id=%s
            WHERE user_id=%s AND id=%s""", (payload.kind, payload.quantity, payload.amountCents, payload.occurredOn, cash_id, owner, payload.id))
    rows = connection.execute("""SELECT occurred_on, sum(CASE kind WHEN 'contribution' THEN quantity ELSE -quantity END)
        FROM salvalor.investment_movements WHERE user_id=%s AND asset_id=%s GROUP BY occurred_on ORDER BY occurred_on""", (owner, payload.assetId)).fetchall()
    quantity = Decimal(0)
    for _, change in rows:
        quantity += change
        if quantity < 0:
            raise InvestmentError("insufficient_quantity", 422)
    manual_store.check_total(connection, owner)


def save_price(connection, owner, payload):
    lock(connection, owner)
    require_asset(connection, owner, payload.assetId)
    if payload.create:
        row = connection.execute("""INSERT INTO salvalor.investment_prices (id,user_id,asset_id,price,priced_on,estimated)
            VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (id) DO NOTHING RETURNING id""",
            (payload.id, owner, payload.assetId, payload.price, payload.pricedOn, payload.estimated)).fetchone()
        if not row:
            existing = connection.execute("SELECT asset_id,price,priced_on,estimated FROM salvalor.investment_prices WHERE id=%s AND user_id=%s", (payload.id,owner)).fetchone()
            if existing != (payload.assetId, payload.price, payload.pricedOn, payload.estimated):
                raise InvestmentError("price_unavailable", 404)
    else:
        row = connection.execute("""UPDATE salvalor.investment_prices SET price=%s, priced_on=%s, estimated=%s
            WHERE id=%s AND user_id=%s AND asset_id=%s RETURNING id""", (payload.price,payload.pricedOn,payload.estimated,payload.id,owner,payload.assetId)).fetchone()
        if not row:
            raise InvestmentError("price_unavailable", 404)


def read(connection, owner: UUID, as_of: date):
    manual_store.lock_owner(connection, owner, read_only=True)
    assets = connection.execute("SELECT id,name,category FROM salvalor.investment_assets WHERE user_id=%s ORDER BY name,id", (owner,)).fetchall()
    movements = connection.execute("""SELECT m.id,m.asset_id,m.kind,m.quantity,m.amount_cents,m.occurred_on,t.account_id
        FROM salvalor.investment_movements m LEFT JOIN salvalor.transactions t ON t.user_id=m.user_id AND t.id=m.cash_transaction_id
        WHERE m.user_id=%s AND m.occurred_on<=%s ORDER BY m.occurred_on,m.id""", (owner,as_of)).fetchall()
    prices = connection.execute("""SELECT id,asset_id,price,priced_on,estimated FROM salvalor.investment_prices
        WHERE user_id=%s AND priced_on<=%s ORDER BY priced_on DESC,id DESC""", (owner,as_of)).fetchall()
    result = []
    for asset_id, name, category in assets:
        activity = [{"id":str(i),"kind":kind,"quantity":str(q),"amountCents":amount,"occurredOn":day.isoformat(),"accountId":str(account) if account else None}
                    for i, a, kind, q, amount, day, account in movements if a == asset_id]
        valuations = [{"id":str(i),"price":str(price),"pricedOn":day.isoformat(),"estimated":estimated}
                      for i,a,price,day,estimated in prices if a == asset_id]
        with localcontext() as context:
            context.prec = 60
            quantity = sum((Decimal(m["quantity"]) * (1 if m["kind"] == "contribution" else -1) for m in activity), Decimal(0))
        latest = valuations[0] if valuations else None
        with localcontext() as context:
            context.prec = 60
            cents = int((quantity * Decimal(latest["price"]) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP)) if latest else (0 if quantity == 0 else None)
        if cents is not None and cents > MAX_CENTS:
            raise InvestmentError("amount_out_of_range", 422)
        result.append({"id":str(asset_id),"name":name,"category":category,"quantity":str(quantity),"balanceCents":cents,
                       "price":latest["price"] if latest else None,"priceOn":latest["pricedOn"] if latest else None,
                       "estimated":latest["estimated"] if latest else None,
                       "stale":(as_of - date.fromisoformat(latest["pricedOn"])).days > 30 if latest else True,
                       "movements":activity,"valuations":valuations})
    return result


def monthly_snapshots(assets, as_of):
    snapshots = {}
    for asset in assets:
        if not asset["movements"]:
            continue
        first = date.fromisoformat(asset["movements"][0]["occurredOn"]).replace(day=1)
        month = first
        while month <= as_of:
            closing = min(as_of, month.replace(day=monthrange(month.year, month.month)[1]))
            history = [movement for movement in asset["movements"] if movement["occurredOn"] <= closing.isoformat()]
            prices = [price for price in asset["valuations"] if price["pricedOn"] <= closing.isoformat()]
            if history and prices:
                with localcontext() as context:
                    context.prec = 60
                    quantity = sum((Decimal(row["quantity"]) * (1 if row["kind"] == "contribution" else -1) for row in history), Decimal(0))
                    cents = int((quantity * Decimal(prices[0]["price"]) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
                if cents > MAX_CENTS:
                    raise InvestmentError("amount_out_of_range", 422)
                snapshots.setdefault(month.strftime("%Y-%m"), []).append({"id": asset["id"], "bank": "Manual", "balanceCents": cents})
            month = date(month.year + (month.month == 12), month.month % 12 + 1, 1)
    return snapshots
