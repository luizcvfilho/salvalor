"""Validate goals, isolation, and resource allocations."""
from datetime import date, datetime
from unittest import TestCase, skipUnless
from unittest.mock import Mock, patch
from uuid import uuid4

import psycopg
from pydantic import ValidationError

from app import goal_api
from app.goal_api import Allocation, Goal, Projection
from app.net_worth import Component
from app.financial_snapshot import REPORT_TIMEZONE
from tests import test_manual_ledger


class GoalValidationTests(TestCase):
    def test_unresolved_investment_overlap_blocks_goal_resources(self):
        day = date(2025, 1, 1)
        connection = Mock()
        connection.execute.return_value.fetchall.return_value = [(uuid4(),)]
        data = {"accounts": [{"id": "a", "name": "Account", "balanceCents": 10000, "asOf": day.isoformat()}],
                "investments": [{"id": "i", "name": "Fund", "balanceCents": 9000, "asOf": day.isoformat(),
                                 "possibleIncludedAccountIds": ["a"]}]}
        with (patch("app.goal_api.owner_snapshot", return_value=data),
              patch("app.net_worth_api.manual_components", return_value=[]),
              patch("app.net_worth_api.apply_decisions", side_effect=lambda conn, owner, today, manual, remote: (manual, []))):
            resources, incomplete = goal_api.resources(connection, uuid4(), day)
        self.assertTrue(incomplete)
        self.assertFalse(resources["provider-account:a"]["eligible"])
        self.assertFalse(resources["provider-investment:i"]["eligible"])

    def test_strict_money_and_simulation_inputs(self):
        base = {"id": str(uuid4()), "name": "Goal", "targetCents": 100}
        for value in (True, 1.5, -1, 0, 100_000_000_000_001):
            with self.assertRaises(ValidationError):
                Goal(**(base | {"targetCents": value}))
        with self.assertRaises(ValidationError):
            Goal(**(base | {"name": "   "}))
        with self.assertRaises(ValidationError):
            Allocation(goalId=uuid4(), resourceId="other", amountCents=1)
        with self.assertRaises(ValidationError):
            Projection(asOf="2025-01-01", targetCents=100, savedCents=0)
        with self.assertRaises(ValidationError):
            Projection(asOf="2025-01-01", targetCents=100, savedCents=0, monthlyCents=1, targetDate="2025-02-01")

    def test_equal_resource_names_are_disambiguated(self):
        day = date(2025, 1, 1)
        accounts = [Component("provider-account:00000000-0000-0000-0000-000000000001", "Conta", "asset", "open_finance", 100, day),
                    Component("provider-account:00000000-0000-0000-0000-000000000002", "Conta", "asset", "open_finance", 100, day)]
        investment = Component("provider-investment:00000000-0000-0000-0000-000000000003", "Fund", "asset", "open_finance", 50, day, included_in=accounts[0].id)
        labels = {accounts[0].id: "Conta · Banco A", accounts[1].id: "Conta · Banco B"}
        rows, _ = goal_api.compile_resources([], [*accounts, investment], [], False, day, labels)
        self.assertEqual(rows[investment.id]["referenceName"], "Conta · Banco A")
        rows, _ = goal_api.compile_resources([], [*accounts, investment], [], False, day)
        self.assertEqual(rows[investment.id]["referenceName"], "Conta · 00000001")
        self.assertEqual(rows[accounts[1].id]["name"], "Conta · 00000002")

    def test_unrelated_and_large_assets_do_not_block_resources(self):
        day = date(2025, 1, 1)
        components = [Component("manual-item:x", "House", "asset", "manual_item", 100_000_000_000_000, day),
                      Component("manual-account:x", "Account", "asset", "manual_account", 100_000_000_000_000, day),
                      Component("manual-account:y", "Other", "asset", "manual_account", 1, day)]
        result, incomplete = goal_api.compile_resources(components, [], [], False, day)
        self.assertFalse(incomplete)
        self.assertEqual(set(result), {"manual-account:x", "manual-account:y"})
        self.assertEqual(result["manual-account:y"]["amountCents"], 1)


@skipUnless(test_manual_ledger.DATABASE_URL, "Set SALVALOR_TEST_DATABASE_URL to a migrated isolated database.")
class GoalsIntegrationTests(TestCase):
    setUp = test_manual_ledger.ManualLedgerTests.setUp
    make_session = test_manual_ledger.ManualLedgerTests.make_session
    app_connection = test_manual_ledger.ManualLedgerTests.app_connection
    request = test_manual_ledger.ManualLedgerTests.request
    save = test_manual_ledger.ManualLedgerTests.save
    account = test_manual_ledger.ManualLedgerTests.account
    movement = test_manual_ledger.ManualLedgerTests.movement

    def clean_users(self):
        with psycopg.connect(test_manual_ledger.DATABASE_URL) as connection:
            connection.execute("DELETE FROM salvalor.investment_prices WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.investment_movements WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.investment_assets WHERE user_id = ANY(%s)", (self.users,))
            connection.execute("DELETE FROM salvalor.goals WHERE user_id = ANY(%s)", (self.users,))
        test_manual_ledger.ManualLedgerTests.clean_users(self)

    def test_allocations_are_isolated_and_cannot_exceed_balance(self):
        account = self.account("Goal account", 10001)
        resource = f"manual-account:{account}"
        first, second = str(uuid4()), str(uuid4())
        for id in (first, second):
            self.assertEqual(self.request("goals", {"id": id, "name": "Goal", "targetCents": 8000})[0], 200)
        allocation = {"goalId": first, "resourceId": resource, "amountCents": 8000, "liquidityDays": 0}
        self.assertEqual(self.request("goals/allocation", allocation, "")[0], 401)
        self.assertEqual(self.request("goals/allocation", allocation, self.other_token)[0], 404)
        self.assertEqual(self.request("goals/allocation", allocation)[0], 200)
        self.assertEqual(self.request("goals/allocation", {**allocation, "goalId": second, "amountCents": 2002})[0], 409)
        self.assertEqual(self.request("goals/allocation", {**allocation, "goalId": second, "amountCents": 2001})[0], 200)
        goals = self.request("goals")[1]["goals"]
        self.assertEqual({row["fundedCents"] for row in goals}, {8000, 2001})
        self.assertEqual(self.request("goals", token=self.other_token)[1]["goals"], [])
        today = datetime.now(REPORT_TIMEZONE).date()
        self.save("manual-movement", self.movement(account, "expense", 1, when=today.isoformat()))
        goals = self.request("goals")[1]["goals"]
        self.assertTrue(all(row["fundedCents"] is None for row in goals))
        self.assertEqual(self.request("goals/allocation", {**allocation, "amountCents": 0})[0], 200)
        goals = self.request("goals")[1]["goals"]
        self.assertEqual(next(row for row in goals if row["id"] == second)["fundedCents"], 2001)

    def test_stale_investment_and_emergency_goal(self):
        asset, goal = str(uuid4()), str(uuid4())
        self.save("investments/asset", {"id": asset, "create": True, "name": "Fund", "category": "Fund"})
        self.save("investments/movement", {"id": str(uuid4()), "create": True, "assetId": asset,
                  "kind": "contribution", "quantity": "1", "amountCents": 2500, "occurredOn": "2024-01-02"})
        self.save("investments/valuation", {"id": str(uuid4()), "create": True, "assetId": asset,
                  "price": "25", "pricedOn": "2024-01-03", "estimated": False})
        payload = {"id": goal, "name": "Reserve", "targetCents": 5000, "emergency": True}
        self.assertEqual(self.request("goals", payload)[0], 200)
        self.assertEqual(self.request("goals", {**payload, "id": str(uuid4())})[0], 409)
        self.assertEqual(self.request("goals/allocation", {"goalId": goal, "resourceId": f"manual-investment:{asset}",
                         "amountCents": 2500, "liquidityDays": None})[0], 200)
        data = self.request("goals")[1]
        self.assertTrue(next(row for row in data["resources"] if row["id"] == f"manual-investment:{asset}")["stale"])
        self.assertEqual(data["goals"][0]["remainingCents"], 2500)
        self.assertIsNone(data["goals"][0]["allocations"][0]["liquidityDays"])

    def test_report_reads_resources_goals_and_allocations_from_one_snapshot(self):
        self.account("Account", 10000)
        goal_id = uuid4()
        original = goal_api.resources
        def insert_after_resource_read(connection, owner, day):
            result = original(connection, owner, day)
            with psycopg.connect(test_manual_ledger.DATABASE_URL) as other:
                other.execute("INSERT INTO salvalor.goals (user_id,id,name,target_cents) VALUES (%s,%s,%s,%s)",
                              (owner, goal_id, "Concurrent goal", 100))
            return result
        with patch("app.goal_api.resources", side_effect=insert_after_resource_read):
            self.assertEqual(self.request("goals")[1]["goals"], [])
        self.assertEqual(self.request("goals")[1]["goals"][0]["id"], str(goal_id))

    def test_provider_resources_respect_links_balance_and_owner(self):
        day = datetime.now(REPORT_TIMEZONE).date()
        connection, account, included, investment, goal = (uuid4() for _ in range(5))
        with psycopg.connect(test_manual_ledger.DATABASE_URL) as db:
            db.execute("INSERT INTO salvalor.pluggy_connections (user_id,item_id) VALUES (%s,%s)", (self.owner, connection))
        data = {"accounts": [{"id": str(account), "name": "Bank", "bank": "Institution A", "balanceCents": 10000, "asOf": day.isoformat(), "_balanceValuedOn": day.isoformat()}],
                "investments": [{"id": str(included), "name": "Included", "balanceCents": 3000, "asOf": day.isoformat(), "includedInAccountId": str(account)},
                                {"id": str(investment), "name": "Fund", "balanceCents": 5000, "asOf": "2024-01-03"}],
                "cards": [], "failedConnections": 0, "failedInvestments": 0}
        payload = {"id": str(goal), "name": "Trip", "targetCents": 10000}
        self.assertEqual(self.request("goals", payload)[0], 200)
        allocation = {"goalId": str(goal), "resourceId": f"provider-account:{account}", "amountCents": 3000, "liquidityDays": 0}
        with patch("app.goal_api.owner_snapshot", return_value=data):
            self.assertEqual(self.request("goals/allocation", {**allocation, "resourceId": f"provider-investment:{included}"})[0], 409)
            self.assertEqual(self.request("goals/allocation", allocation, self.other_token)[0], 404)
            self.assertEqual(self.request("goals/allocation", allocation)[0], 200)
            result = self.request("goals")[1]
            self.assertEqual(result["summary"]["totalCents"], 15000)
            self.assertEqual(result["summary"]["availableCents"], 12000)
            self.assertTrue(result["summary"]["stale"])
            linked = next(row for row in result["resources"] if row["id"] == f"provider-investment:{included}")
            self.assertTrue(linked["excluded"])
            self.assertEqual((linked["referenceName"], linked["referenceType"]), ("Bank · Institution A", "included"))
            self.assertEqual(self.request("goals", token=self.other_token)[1]["resources"], [])
            data["accounts"][0]["balanceCents"] = 2000
            result = self.request("goals")[1]
            self.assertEqual(result["summary"]["totalCents"], 7000)
            self.assertIsNone(result["summary"]["availableCents"])
            self.assertIsNone(result["goals"][0]["fundedCents"])
            data["accounts"][0]["_balanceValuedOn"] = None
            self.assertIsNone(self.request("goals")[1]["summary"]["totalCents"])
            self.assertEqual(self.request("goals/allocation", allocation)[0], 409)
            data["failedConnections"] = 1
            self.assertEqual(self.request("goals/allocation", allocation)[0], 409)
            self.assertTrue(self.request("goals")[1]["summary"]["incomplete"])

    def test_unresolved_and_duplicate_resources_are_not_allocatable(self):
        day = datetime.now(REPORT_TIMEZONE).date()
        account = self.account("Manual account", 10000)
        connection, provider_id, goal = (uuid4() for _ in range(3))
        self.assertEqual(self.request("goals", {"id": str(goal), "name": "Goal", "targetCents": 10000})[0], 200)
        manual = f"manual-account:{account}"
        provider = f"provider-account:{provider_id}"
        with psycopg.connect(test_manual_ledger.DATABASE_URL) as db:
            db.execute("INSERT INTO salvalor.pluggy_connections (user_id,item_id) VALUES (%s,%s)", (self.owner, connection))
        data = {"accounts": [{"id": str(provider_id), "name": "Bank", "balanceCents": 10000, "asOf": day.isoformat()}],
                "investments": [], "cards": [], "failedConnections": 0, "failedInvestments": 0}
        allocation = {"goalId": str(goal), "resourceId": provider, "amountCents": 10000}
        with patch("app.goal_api.owner_snapshot", return_value=data):
            result = self.request("goals")[1]
            self.assertIsNone(result["summary"]["totalCents"])
            self.assertEqual(self.request("goals/allocation", allocation)[0], 409)
            with psycopg.connect(test_manual_ledger.DATABASE_URL) as db:
                db.execute("INSERT INTO salvalor.net_worth_overlap_decisions (user_id,manual_id,provider_id,effective_on,decision) VALUES (%s,%s,%s,%s,'duplicate')", (self.owner, manual, provider, day))
            self.assertEqual(self.request("goals/allocation", {**allocation, "resourceId": manual})[0], 409)
            self.assertEqual(self.request("goals/allocation", allocation)[0], 200)
            result = self.request("goals")[1]
            linked = next(row for row in result["resources"] if row["id"] == manual)
            self.assertEqual((linked["referenceName"], linked["referenceType"]), ("Bank", "duplicate"))
            self.assertEqual(result["summary"]["totalCents"], 10000)
            self.assertEqual(result["summary"]["availableCents"], 0)
        with psycopg.connect(test_manual_ledger.DATABASE_URL) as db:
            db.execute("DELETE FROM salvalor.net_worth_overlap_decisions WHERE user_id=%s", (self.owner,))
