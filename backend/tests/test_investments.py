"""Verify exact investment calculations and dated manual positions."""
from datetime import date
from decimal import Decimal
from unittest import TestCase
from uuid import uuid4

from pydantic import ValidationError

from app.investment_api import Movement
from app.investment_store import monthly_snapshots, read
from test_manual_ledger import ManualLedgerTests, DATABASE_URL


class Rows:
    def __init__(self, rows):
        self.rows = rows

    def fetchall(self):
        return self.rows


class InvestmentCalculationTests(TestCase):
    def test_unpriced_zero_position_does_not_hide_portfolio_value(self):
        asset_id, movement_id = uuid4(), uuid4()

        class Connection:
            def __init__(self, movements):
                self.movements = movements

            def execute(self, sql, args):
                if "advisory" in sql:
                    return Rows([])
                if "investment_assets" in sql:
                    return Rows([(asset_id, "Ativo", "Fundo")])
                if "investment_movements" in sql:
                    return Rows(self.movements)
                return Rows([])

        movement = (movement_id, asset_id, "contribution", Decimal("1"), 100, date(2025, 1, 1), None)
        empty = read(Connection([]), uuid4(), date(2025, 3, 5))[0]
        self.assertEqual(empty["balanceCents"], 0)
        self.assertIsNone(empty["price"])
        self.assertIsNone(read(Connection([movement]), uuid4(), date(2025, 3, 5))[0]["balanceCents"])

    def test_exact_dated_quantity_and_price(self):
        asset_id, movement_id, price_id = uuid4(), uuid4(), uuid4()
        class Connection:
            def execute(self, sql, args):
                if "advisory" in sql:
                    return Rows([])
                if "investment_assets" in sql:
                    return Rows([(asset_id, "Ativo", "Fundo")])
                if "investment_movements" in sql:
                    return Rows([(movement_id, asset_id, "contribution", Decimal("0.12345678"), 123, date(2025, 1, 1), None)])
                return Rows([(price_id, asset_id, Decimal("10.12345678"), date(2025, 2, 1), True)])
        asset = read(Connection(), uuid4(), date(2025, 3, 5))[0]
        self.assertEqual(asset["quantity"], "0.12345678")
        self.assertEqual(asset["balanceCents"], 125)
        self.assertTrue(asset["stale"])
        history = monthly_snapshots([asset], date(2025, 3, 5))
        self.assertNotIn("2025-01", history)
        self.assertEqual(history["2025-02"][0]["balanceCents"], 125)

    def test_decimal_input_rejects_floats_and_excess_scale(self):
        base = dict(id=uuid4(), create=True, assetId=uuid4(), kind="contribution", amountCents=100, occurredOn="2025-01-01")
        for value in [0.1, "1.000000001", "NaN", "0"]:
            with self.assertRaises(ValidationError):
                Movement(**base, quantity=value)


class InvestmentIntegrationTests(ManualLedgerTests):
    def test_performance_requires_session_and_is_owner_scoped(self):
        status, _ = self.request("investments/performance", token="")
        self.assertEqual(status, 401)
        self.save("investments/asset", {"id": str(uuid4()), "create": True, "name": "Private", "category": "Fund"})
        status, result = self.request("investments/performance", token=self.other_token)
        self.assertEqual(status, 200)
        self.assertEqual(result["unavailableReason"], "no_investments")

    def clean_users(self):
        import psycopg
        with psycopg.connect(DATABASE_URL) as connection:
            connection.execute("DELETE FROM salvalor.investment_prices WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.investment_movements WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.investment_assets WHERE user_id = ANY(%s)", (self.users,))
        super().clean_users()

    def test_owned_portfolio_cash_and_dates(self):
        account = self.account("Conta", 10000)
        asset = str(uuid4())
        self.save("investments/asset", {"id": asset, "create": True, "name": "Ativo", "category": "Fundo"})
        movement = {"id": str(uuid4()), "create": True, "assetId": asset, "kind": "contribution",
                    "quantity": "0.10000001", "amountCents": 2500, "occurredOn": "2025-01-02", "accountId": account}
        self.save("investments/movement", movement)
        self.save("investments/movement", movement)
        price = {"id": str(uuid4()), "create": True, "assetId": asset, "price": "100.12345678", "pricedOn": "2025-01-03", "estimated": False}
        self.save("investments/valuation", price)
        data = self.snapshot()
        self.assertEqual(data["accounts"][0]["balanceCents"], 7500)
        self.assertEqual(data["investments"][0]["balanceCents"], 1001)
        self.assertEqual(data["transactions"][0]["internalTransfer"], "investment")
        with self.app_connection() as connection:
            self.assertIsNone(read(connection, self.owner, date(2025, 1, 2))[0]["balanceCents"])
        self.assertEqual(self.request("investments", token=self.other_token)[1]["assets"], [])
        self.assertEqual(self.request("investments/movement", {**movement, "id": str(uuid4())}, self.other_token)[0], 404)
        self.assertEqual(self.request("manual-account-remove", {"id": account})[1]["detail"], "account_has_investment_movements")
        self.save("investments/movement", {**movement, "create": False, "amountCents": 3000})
        self.assertEqual(self.snapshot()["accounts"][0]["balanceCents"], 7000)
        redemption = {**movement, "id": str(uuid4()), "kind": "redemption", "quantity": "0.10000002"}
        self.assertEqual(self.request("investments/movement", redemption)[1]["detail"], "insufficient_quantity")
        self.assertEqual(self.snapshot()["accounts"][0]["balanceCents"], 7000)

    def test_remove_asset_deletes_linked_cash_and_reactivates_account(self):
        account = self.account("Conta", 2500)
        asset = str(uuid4())
        self.save("investments/asset", {"id": asset, "create": True, "name": "Ativo", "category": "Fundo"})
        self.save("investments/movement", {"id": str(uuid4()), "create": True, "assetId": asset,
                  "kind": "contribution", "quantity": "1", "amountCents": 2500,
                  "occurredOn": "2025-01-02", "accountId": account})
        self.save("investments/valuation", {"id": str(uuid4()), "create": True, "assetId": asset,
                  "price": "25", "pricedOn": "2025-01-03", "estimated": False})
        self.save("manual-account-archive", {"id": account, "archived": True})
        self.assertEqual(self.request("investments/asset-remove", {"id": asset}, self.other_token)[0], 404)
        self.assertEqual(len(self.snapshot()["investments"]), 1)
        self.save("investments/asset-remove", {"id": asset})
        data = self.snapshot()
        self.assertEqual(data["investments"], [])
        self.assertEqual(data["transactions"], [])
        self.assertEqual(data["accounts"][0]["balanceCents"], 2500)
        self.assertEqual(self.request("investments/asset-remove", {"id": asset})[0], 404)
