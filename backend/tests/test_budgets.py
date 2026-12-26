"""Validate monthly budget input and owner-scoped persistence."""
import json
from unittest import TestCase, skipUnless
from uuid import uuid4

import psycopg
from pydantic import ValidationError

from app import budget_api
from tests import test_manual_ledger

DATABASE_URL = test_manual_ledger.DATABASE_URL


class BudgetInputTests(TestCase):
    def test_month_and_exact_cent_validation(self):
        base = {"categoryId": str(uuid4()), "month": "2025-01", "limitCents": 0}
        self.assertEqual(budget_api.Budget(**base).limitCents, 0)
        for month in ("0000-01", "1899-12", "2025-00", "2025-13", "2025-1", "2025-01-01"):
            with self.assertRaises(ValidationError):
                budget_api.Budget(**{**base, "month": month})
        for value in (-1, True, 1.5, "100", 10**14 + 1):
            with self.assertRaises(ValidationError):
                budget_api.Budget(**{**base, "limitCents": value})


@skipUnless(DATABASE_URL, "Set SALVALOR_TEST_DATABASE_URL to a migrated isolated database.")
class BudgetIntegrationTests(TestCase):
    setUp = test_manual_ledger.ManualLedgerTests.setUp
    make_session = test_manual_ledger.ManualLedgerTests.make_session
    app_connection = test_manual_ledger.ManualLedgerTests.app_connection
    request = test_manual_ledger.ManualLedgerTests.request

    def clean_users(self):
        with psycopg.connect(DATABASE_URL) as connection:
            connection.execute("DELETE FROM salvalor.budgets WHERE user_id = ANY(%s)", (self.users,))
        test_manual_ledger.ManualLedgerTests.clean_users(self)

    def rows(self, month, owner=None):
        result = budget_api.list_budgets(month, owner or self.owner)
        return json.loads(result.body)["budgets"]

    def test_owner_month_updates_and_category_lifecycle(self):
        category = self.request("category-create", {"name": "Budget category"})[1]["category"]["id"]
        foreign = self.request("category-create", {"name": "Foreign"}, self.other_token)[1]["category"]["id"]
        budget = {"categoryId": category, "month": "2025-12", "limitCents": 0}
        self.assertEqual(self.request("budgets", budget, "")[0], 401)
        self.assertEqual(self.request("budgets", {**budget, "categoryId": foreign})[0], 404)
        self.assertEqual(self.request("budgets", budget)[0], 200)
        self.assertEqual(self.request("budgets", {**budget, "limitCents": 12345})[0], 200)
        self.assertEqual(self.request("budgets", {**budget, "month": "2026-01", "limitCents": 42})[0], 200)
        self.assertEqual(self.rows("2025-12"), [{**budget, "limitCents": 12345}])
        self.assertEqual(self.rows("2026-01"), [{**budget, "month": "2026-01", "limitCents": 42}])
        self.assertEqual(self.rows("2025-12", self.other_owner), [])
        self.assertEqual(self.request("budgets/remove", {"categoryId": category, "month": "2025-12"}, self.other_token)[0], 404)
        self.assertEqual(self.request("category-delete", {"categoryId": category})[0], 409)
        self.assertEqual(self.request("category-update", {"categoryId": category, "archived": True})[0], 200)
        self.assertEqual(self.request("budgets", {**budget, "limitCents": 100})[0], 200)
        self.assertEqual(self.request("budgets", {**budget, "month": "2026-02"})[0], 404)
        self.assertEqual(self.request("budgets/remove", {"categoryId": category, "month": "2025-12"})[0], 200)
        self.assertEqual(self.rows("2025-12"), [])
