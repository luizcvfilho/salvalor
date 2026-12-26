import json
from datetime import date, datetime, timedelta
from unittest import TestCase, skipUnless
from unittest.mock import patch
from uuid import uuid4

import psycopg
from pydantic import ValidationError

from app.net_worth import Component, calculate
from app.net_worth_api import Valuation, apply_card_debts, get_report, provider_components, read_capture, report, save_capture
from app.financial_snapshot import REPORT_TIMEZONE
from tests import test_manual_ledger


DAY = date(2026, 1, 31)


def item(id, amount, *, kind="asset", valued_on=DAY, included_in=None):
    return Component(id, id, kind, "manual", amount, valued_on, included_in)


class NetWorthTests(TestCase):
    def test_exact_amounts_and_liabilities(self):
        result = calculate([item("account", 10001), item("debt", 1234, kind="liability")], DAY)
        self.assertEqual(result["netWorthCents"], 8767)

    def test_linked_investment_is_not_counted_twice(self):
        result = calculate([item("account", 10000), item("investment", 6000, included_in="account")], DAY)
        self.assertEqual(result["netWorthCents"], 10000)
        self.assertTrue(result["components"][1]["excluded"])

    def test_transfer_does_not_create_worth(self):
        before = calculate([item("account", 10000), item("investment", 1000)], DAY)
        after = calculate([item("account", 7000), item("investment", 4000)], DAY)
        self.assertEqual(before["netWorthCents"], after["netWorthCents"])

    def test_missing_future_or_unresolved_values_make_total_unavailable(self):
        for component in (item("x", None), item("x", 10, valued_on=None),
                          item("x", 10, valued_on=date(2026, 2, 1)), item("x", 10, included_in="missing")):
            self.assertIsNone(calculate([item("account", 100), component], DAY)["netWorthCents"])

    def test_invalid_amounts_and_duplicate_ids_are_rejected(self):
        for amount in (-1, 1.5, True):
            with self.assertRaises(ValueError):
                calculate([item("x", amount)], DAY)
        with self.assertRaises(ValueError):
            calculate([item("x", 1), item("x", 2)], DAY)

    def test_old_valuation_is_marked_and_unsafe_totals_are_rejected(self):
        self.assertTrue(calculate([item("x", 100, valued_on=date(2025, 12, 1))], DAY)["components"][0]["stale"])
        with self.assertRaises(ValueError):
            calculate([item("x", 100_000_000_000_001)], DAY)

    def test_valuation_validates_input(self):
        base = {"id": str(uuid4()), "name": "House", "kind": "asset", "amountCents": 1, "valuedOn": "2024-01-01"}
        for value in (-1, True, 1.2, 100_000_000_000_001):
            with self.assertRaises(ValidationError):
                Valuation(**{**base, "amountCents": value})
        with self.assertRaises(ValidationError):
            Valuation(**{**base, "name": "  "})

    def test_provider_card_limit_is_not_assumed_to_be_debt(self):
        data = {"cards": [{"id": "card", "name": "Card", "usedCents": 5000}]}
        self.assertIsNone(calculate(provider_components(data, DAY), DAY)["netWorthCents"])

    def test_unresolved_provider_investment_overlap_blocks_net_worth(self):
        data = {"accounts": [{"id": "a", "name": "Account", "balanceCents": 10000, "asOf": "2026-01-31"}],
                "investments": [{"id": "i", "name": "Fund", "balanceCents": 9000, "asOf": "2026-01-30",
                                 "possibleIncludedAccountIds": ["a"]}]}
        self.assertIsNone(calculate(provider_components(data, DAY), DAY)["netWorthCents"])
        data["investments"][0].pop("possibleIncludedAccountIds")
        data["investments"][0]["includedInAccountId"] = "a"
        self.assertEqual(calculate(provider_components(data, DAY), DAY)["netWorthCents"], 10000)
        data["investments"][0].pop("includedInAccountId")
        self.assertEqual(calculate(provider_components(data, DAY), DAY)["netWorthCents"], 19000)

    def test_provider_card_balance_is_an_estimate_with_reference_date(self):
        data = {"cards": [{"id": "card", "name": "Card", "debtEstimateCents": 12345, "debtEstimateAsOf": "2026-01-30"}]}
        result = calculate(provider_components(data, DAY), DAY)
        self.assertEqual(result["netWorthCents"], -12345)
        self.assertTrue(result["components"][0]["estimated"])
        data["cards"][0]["debtEstimateCents"] = -100
        self.assertEqual(calculate(provider_components(data, DAY), DAY)["netWorthCents"], 100)
        data["cards"][0]["debtEstimateAsOf"] = None
        self.assertIsNone(calculate(provider_components(data, DAY), DAY)["netWorthCents"])

    def test_provider_history_is_not_backfilled_from_today(self):
        with patch("app.net_worth_api.manual_components", return_value=[item("account", 100)]), patch("app.net_worth_api.read_capture", return_value=None), patch("app.net_worth_api.apply_card_debts", side_effect=lambda conn, owner, day, rows: rows), patch("app.net_worth_api.apply_decisions", side_effect=lambda conn, owner, day, rows, remote: (rows, [])):
            result = report(None, None, DAY, date(2026, 2, 1), {}, True)
        self.assertIsNone(result["netWorthCents"])
        self.assertEqual(result["assetsCents"], 100)


@skipUnless(test_manual_ledger.DATABASE_URL, "Set SALVALOR_TEST_DATABASE_URL to a migrated isolated database.")
class NetWorthIntegrationTests(TestCase):
    setUp = test_manual_ledger.ManualLedgerTests.setUp
    make_session = test_manual_ledger.ManualLedgerTests.make_session
    app_connection = test_manual_ledger.ManualLedgerTests.app_connection
    request = test_manual_ledger.ManualLedgerTests.request
    save = test_manual_ledger.ManualLedgerTests.save
    account = test_manual_ledger.ManualLedgerTests.account
    movement = test_manual_ledger.ManualLedgerTests.movement

    def clean_users(self):
        with psycopg.connect(test_manual_ledger.DATABASE_URL) as connection:
            connection.execute("DELETE FROM salvalor.net_worth_overlap_decisions WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.net_worth_card_debts WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.net_worth_provider_captures WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.net_worth_valuations WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.net_worth_items WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.investment_prices WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.investment_movements WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.investment_assets WHERE user_id = ANY(%s)", (self.users,))
        test_manual_ledger.ManualLedgerTests.clean_users(self)

    def test_dated_values_transfers_and_owner_isolation(self):
        account = self.account("Account", 10_000)
        reserve = self.account("Reserve")
        self.save("manual-movement", self.movement(account, "transfer", 3_000, destinationId=reserve))
        item_id = str(uuid4())
        value = {"id": item_id, "name": "House", "kind": "asset", "amountCents": 20_001, "valuedOn": "2024-01-01"}
        self.assertEqual(self.request("net-worth/valuation", value, "")[0], 401)
        self.assertEqual(self.request("net-worth/valuation", value)[0], 200)
        self.assertEqual(self.request("net-worth/valuation", {**value, "amountCents": 30_001, "valuedOn": "2024-02-01"})[0], 200)
        self.assertEqual(self.request("net-worth/valuation", value, self.other_token)[0], 404)
        self.assertEqual(self.request("net-worth")[0], 200)
        self.assertEqual(self.request("net-worth", token="")[0], 401)
        january = json.loads(get_report(date(2024, 1, 31), self.owner).body)
        self.assertEqual(january["report"]["netWorthCents"], 30_001)
        self.assertEqual(json.loads(get_report(date(2024, 2, 28), self.owner).body)["report"]["netWorthCents"], 40_001)
        self.assertEqual(json.loads(get_report(date(2024, 2, 28), self.other_owner).body)["report"]["netWorthCents"], 0)
        self.assertEqual(self.request("net-worth/remove", {"id": item_id}, self.other_token)[0], 404)
        self.assertEqual(self.request("net-worth/remove", {"id": item_id})[0], 200)

    def test_capture_is_dated_and_owner_scoped(self):
        with self.app_connection() as connection:
            save_capture(connection, self.owner, date(2024, 1, 10), [item("provider-account:x", 125, valued_on=date(2024, 1, 9))])
        with self.app_connection() as connection:
            self.assertIsNone(read_capture(connection, self.owner, date(2024, 1, 9)))
            day, values = read_capture(connection, self.owner, date(2024, 1, 31))
            self.assertEqual((day, values[0].amount_cents, values[0].valued_on), (date(2024, 1, 10), 125, date(2024, 1, 9)))
            self.assertIsNone(read_capture(connection, self.other_owner, date(2024, 1, 31)))

    def test_linked_investment_and_card_debt(self):
        account = self.account("Account", 10_000)
        card = {"id": str(uuid4()), "create": True, "kind": "credit_card", "name": "Card",
                "openingCents": 1200, "openingOn": "2024-01-01", "closingDay": 10, "dueDay": 20}
        self.save("manual-account", card)
        asset = str(uuid4())
        self.save("investments/asset", {"id": asset, "create": True, "name": "Fund", "category": "Fund"})
        self.save("investments/movement", {"id": str(uuid4()), "create": True, "assetId": asset,
            "kind": "contribution", "quantity": "1", "amountCents": 2500,
            "occurredOn": "2024-01-02", "accountId": account})
        self.save("investments/valuation", {"id": str(uuid4()), "create": True, "assetId": asset,
            "price": "25", "pricedOn": "2024-01-03", "estimated": False})
        before = json.loads(get_report(date(2024, 1, 2), self.owner).body)["report"]
        after = json.loads(get_report(date(2024, 1, 3), self.owner).body)["report"]
        self.assertIsNone(before["netWorthCents"])
        self.assertEqual(after["netWorthCents"], 8_800)
        self.save("manual-movement", self.movement(account, "transfer", 1500, when="2024-01-04", destinationId=card["id"]))
        overpaid = json.loads(get_report(date(2024, 1, 4), self.owner).body)["report"]
        self.assertEqual(overpaid["netWorthCents"], 8_800)

    def test_overlap_and_dated_card_debt_are_owner_scoped(self):
        account = self.account("Manual", 10000)
        remote = str(uuid4())
        card = str(uuid4())
        today = datetime.now(REPORT_TIMEZONE).date()
        data = {"accounts": [{"id": remote, "name": "Bank", "balanceCents": 20000, "asOf": today.isoformat()}],
                "cards": [{"id": card, "name": "Card", "debtEstimateCents": 3000, "debtEstimateAsOf": today.isoformat()}],
                "investments": [], "failedConnections": 0, "failedInvestments": 0}
        with patch("app.net_worth_api.owner_items", return_value=(uuid4(),)), patch("app.net_worth_api.owner_snapshot", side_effect=lambda owner, items, conn: data if owner == self.owner else {"accounts": [], "cards": [], "investments": []}):
            report_now = lambda: json.loads(get_report(today, self.owner).body)["report"]
            self.assertIsNone(report_now()["netWorthCents"])
            decision = {"manualId": f"manual-account:{account}", "providerId": f"provider-account:{remote}", "decision": "distinct"}
            self.assertEqual(self.request("net-worth/overlap", decision, self.other_token)[0], 404)
            self.assertEqual(self.request("net-worth/overlap", decision)[0], 200)
            self.assertEqual(report_now()["netWorthCents"], 27000)
            data["accounts"].append({"id": str(uuid4()), "name": "New bank", "balanceCents": 1, "asOf": today.isoformat()})
            self.assertIsNone(report_now()["netWorthCents"])
            data["accounts"].pop()
            debt = {"cardId": card, "amountCents": 4001, "valuedOn": today.isoformat()}
            self.assertEqual(self.request("net-worth/card-debt", debt, self.other_token)[0], 404)
            self.assertEqual(self.request("net-worth/card-debt", debt, "")[0], 401)
            self.assertEqual(self.request("net-worth/card-debt", debt)[0], 200)
            self.assertEqual(report_now()["netWorthCents"], 25999)
            with self.app_connection() as connection:
                original = provider_components(data, today)
                before = apply_card_debts(connection, self.owner, today - timedelta(days=1), original)
                foreign = apply_card_debts(connection, self.other_owner, today, original)
                self.assertEqual(before[-1].amount_cents, 3000)
                self.assertEqual(foreign[-1].amount_cents, 3000)
            self.assertEqual(self.request("net-worth/overlap", {**decision, "decision": "duplicate"})[0], 200)
            self.assertEqual(report_now()["netWorthCents"], 15999)
            self.assertEqual(self.request("net-worth/card-debt", {**debt, "amountCents": None})[0], 200)
            self.assertEqual(report_now()["netWorthCents"], 17000)
