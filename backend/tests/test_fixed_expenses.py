"""Check fixed expense validation, occurrence ownership and link history."""
import json
from unittest import TestCase, skipUnless
from unittest.mock import patch
from uuid import uuid4

import psycopg
from pydantic import ValidationError

from app import fixed_expense_api
from tests import test_manual_ledger

DATABASE_URL = test_manual_ledger.DATABASE_URL


class FixedExpenseInputTests(TestCase):
    def test_validation(self):
        base = {"month": "2024-02", "name": "Rent", "referenceId": str(uuid4()), "amountCents": 12345, "dueDay": 31}
        self.assertEqual(fixed_expense_api.Expense(**base).amountCents, 12345)
        for changes in ({"month": "2024-13"}, {"amountCents": 1.5}, {"amountCents": 0}, {"dueDay": 32}, {"referenceId": "invalid"}, {"name": "  "}):
            with self.subTest(changes=changes), self.assertRaises(ValidationError):
                fixed_expense_api.Expense(**(base | changes))


@skipUnless(DATABASE_URL, "Set SALVALOR_TEST_DATABASE_URL to a migrated isolated database.")
class FixedExpenseIntegrationTests(TestCase):
    setUp = test_manual_ledger.ManualLedgerTests.setUp
    make_session = test_manual_ledger.ManualLedgerTests.make_session
    app_connection = test_manual_ledger.ManualLedgerTests.app_connection
    request = test_manual_ledger.ManualLedgerTests.request
    save = test_manual_ledger.ManualLedgerTests.save
    account = test_manual_ledger.ManualLedgerTests.account
    movement = test_manual_ledger.ManualLedgerTests.movement
    snapshot = test_manual_ledger.ManualLedgerTests.snapshot

    def clean_users(self):
        with psycopg.connect(DATABASE_URL) as connection:
            for table in ("fixed_expense_match_history", "fixed_expense_matches", "fixed_expense_versions", "fixed_expenses"):
                connection.execute(f"DELETE FROM salvalor.{table} WHERE user_id = ANY(%s)", (self.users,))
        test_manual_ledger.ManualLedgerTests.clean_users(self)

    def rows(self, month, owner=None):
        return json.loads(fixed_expense_api.list_expenses(month, owner or self.owner).body)

    def test_links_corrections_owner_isolation_and_provider_refresh(self):
        reference, feb, replacement = (str(uuid4()) for _ in range(3))
        entries = [{"id": entry_id, "name": "Rent", "kind": "expense", "manualId": entry_id,
                    "accountId": str(uuid4()), "receivableEligible": True, "amountCents": 10000, "date": day}
                   for entry_id, day in ((reference, "2024-01-31"), (feb, "2024-02-29"), (replacement, "2024-02-28"))]
        snapshot = {"transactions": entries}
        with patch.object(fixed_expense_api.receivable_api, "snapshot", return_value=snapshot):
            base = {"month": "2024-01", "name": "Rent", "referenceId": reference, "amountCents": 10000, "dueDay": 31, "archived": False}
            self.assertEqual(self.request("fixed-expenses", base, "")[0], 401)
            self.assertEqual(self.request("fixed-expenses", base)[0], 200)
            expense_id = self.rows("2024-02")["expenses"][0]["id"]
            self.assertEqual(self.rows("2023-12")["expenses"], [])
            self.assertEqual(self.rows("2024-02", self.other_owner)["expenses"], [])
            link = {"expenseId": expense_id, "month": "2024-02", "entryId": feb, "previousEntryId": None}
            self.assertEqual(self.request("fixed-expenses/match", link, self.other_token)[0], 404)
            self.assertEqual(self.request("fixed-expenses/match", {**link, "entryId": reference})[0], 422)
            self.assertEqual(self.request("fixed-expenses/match", link)[0], 200)
            self.assertEqual(self.request("fixed-expenses/match", link)[0], 409)
            self.assertEqual(self.request("fixed-expenses", {**base, "name": "Second"})[0], 200)
            second = next(row for row in self.rows("2024-02")["expenses"] if row["id"] != expense_id)
            self.assertEqual(self.request("fixed-expenses/match", {**link, "expenseId": second["id"]})[0], 409)
            self.assertEqual(self.request("fixed-expenses/match", {**link, "entryId": replacement, "previousEntryId": feb})[0], 200)
            row = next(row for row in self.rows("2024-02")["expenses"] if row["id"] == expense_id)
            self.assertEqual([h["action"] for h in row["history"]].count("linked"), 2)
            self.assertEqual([h["action"] for h in row["history"]].count("unlinked"), 1)
            snapshot["transactions"] = []
            row = next(row for row in self.rows("2024-02")["expenses"] if row["id"] == expense_id)
            self.assertEqual(row["entryId"], replacement)
            self.assertEqual(self.request("fixed-expenses/match", {**link, "entryId": feb, "previousEntryId": replacement})[0], 404)
            self.assertEqual(self.request("fixed-expenses", {**base, "id": expense_id, "month": "2024-03", "archived": True})[0], 200)
            row = next(row for row in self.rows("2024-03")["expenses"] if row["id"] == expense_id)
            self.assertTrue(row["archived"])
            row = next(row for row in self.rows("2024-02")["expenses"] if row["id"] == expense_id)
            self.assertEqual(row["entryId"], replacement)
            self.assertFalse(row["archived"])

    def test_permanent_deletion_removes_all_versions_and_links_only_for_owner(self):
        reference, linked = str(uuid4()), str(uuid4())
        entries = [{"id": entry_id, "name": "Rent", "kind": "expense", "manualId": entry_id,
                    "accountId": str(uuid4()), "receivableEligible": True, "amountCents": 10000, "date": day}
                   for entry_id, day in ((reference, "2024-01-31"), (linked, "2024-02-29"))]
        with patch.object(fixed_expense_api.receivable_api, "snapshot", return_value={"transactions": entries}):
            base = {"month": "2024-01", "name": "Rent", "referenceId": reference, "amountCents": 10000, "dueDay": 31, "archived": False}
            self.assertEqual(self.request("fixed-expenses", base)[0], 200)
            expense_id = self.rows("2024-02")["expenses"][0]["id"]
            link = {"expenseId": expense_id, "month": "2024-02", "entryId": linked, "previousEntryId": None}
            self.assertEqual(self.request("fixed-expenses/match", link)[0], 200)
            self.assertEqual(self.request("fixed-expenses", {**base, "id": expense_id, "month": "2024-03", "archived": True})[0], 200)
            self.assertEqual(self.request("fixed-expenses/delete", {"id": expense_id}, "")[0], 401)
            self.assertEqual(self.request("fixed-expenses/delete", {"id": expense_id}, self.other_token)[0], 404)
            self.assertEqual(self.rows("2024-02")["expenses"][0]["entryId"], linked)
            self.assertEqual(self.request("fixed-expenses/delete", {"id": expense_id})[0], 200)
            self.assertEqual(self.request("fixed-expenses/delete", {"id": expense_id})[0], 404)
            self.assertEqual(self.rows("2024-01")["expenses"], [])
            self.assertEqual(self.rows("2024-03")["expenses"], [])
            self.assertNotIn(linked, self.rows("2024-02")["allocated"])
            with psycopg.connect(DATABASE_URL) as connection:
                for table in ("fixed_expense_versions", "fixed_expense_matches", "fixed_expense_match_history"):
                    count = connection.execute(f"SELECT count(*) FROM salvalor.{table} WHERE user_id = %s AND expense_id = %s", (self.owner, expense_id)).fetchone()[0]
                    self.assertEqual(count, 0)

    def test_deletion_keeps_manual_transaction(self):
        account_id = self.account("Test account")
        entry_id = self.save("manual-movement", self.movement(account_id, "expense", 10000, "2024-02-01"))
        base = {"month": "2024-02", "name": "Rent", "referenceId": entry_id, "amountCents": 10000, "dueDay": 1, "archived": False}
        self.assertEqual(self.request("fixed-expenses", base)[0], 200)
        expense_id = self.rows("2024-02")["expenses"][0]["id"]
        self.assertEqual(self.request("fixed-expenses/match", {"expenseId": expense_id, "month": "2024-02", "entryId": entry_id, "previousEntryId": None})[0], 200)
        self.assertEqual(self.request("fixed-expenses/delete", {"id": expense_id})[0], 200)
        self.assertTrue(any(entry["id"] == entry_id for entry in self.snapshot()["transactions"]))
