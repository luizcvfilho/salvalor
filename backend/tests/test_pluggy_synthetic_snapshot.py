"""Exercise synthetic Pluggy responses shaped from live field names and types."""
import json
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit
from uuid import UUID

from app import pluggy
from app.financial_snapshot import load_snapshot


ITEM = UUID(int=1)
BANK = str(UUID(int=2))
CARD = str(UUID(int=3))
FUND = str(UUID(int=8))


class SyntheticPluggySnapshotTests(TestCase):
    def setUp(self):
        path = Path(__file__).parent / "fixtures" / "pluggy_synthetic.json"
        self.data = json.loads(path.read_text(), parse_float=Decimal)
        self.paths = []

    def request(self, path, *, api_key):
        self.assertEqual(api_key, "synthetic-key")
        self.paths.append(path)
        url = urlsplit(path)
        query = parse_qs(url.query)
        if url.path == f"/items/{ITEM}":
            return self.data["item"]
        if url.path == "/payments/recipients/institutions":
            return {"results": [], "page": 1, "totalPages": 1}
        if url.path == "/accounts":
            return {"results": self.data["accounts"]}
        if url.path == "/v2/transactions":
            account = query["accountId"][0]
            if account == BANK:
                page = int(query.get("page", ["1"])[0])
                return {"results": [self.data["bankTransactions"][page - 1]],
                        "next": f"?accountId={BANK}&page=2" if page == 1 else None}
            self.assertEqual(account, CARD)
            return {"results": self.data["cardTransactions"], "next": None}
        if url.path == "/investments":
            return {"results": self.data["investments"], "page": 1, "totalPages": 1}
        if url.path == f"/investments/{FUND}/transactions":
            return {"results": [], "page": 1, "totalPages": 1}
        self.fail(f"Unexpected endpoint: {url.path}")

    def snapshot(self):
        with (patch.object(pluggy, "request", side_effect=self.request),
              patch("app.financial_snapshot.datetime", wraps=datetime) as clock):
            clock.now.return_value = datetime(2026, 11, 14)
            return load_snapshot((ITEM,), "synthetic-key")

    def test_paginated_responses_produce_complete_financial_snapshot(self):
        result = self.snapshot()
        self.assertEqual((result["failedConnections"], result["failedInvestments"]), (0, 0))
        self.assertEqual(result["accounts"][0]["balanceCents"], 125035)
        self.assertEqual(result["investments"][0]["balanceCents"], 234567)
        self.assertEqual(result["investments"][0]["fund"]["lastTwelveMonthsRateBps"], 876)
        self.assertEqual(len(result["cards"]), 1)
        self.assertEqual((result["cards"][0]["debtEstimateCents"], result["cards"][0]["debtEstimateAsOf"]), (60000, "2026-11-14"))
        entries = {entry["name"]: entry for entry in result["transactions"]}
        self.assertEqual((entries["Pix para loja fictícia"]["kind"], entries["Pix para loja fictícia"]["amountCents"],
                          entries["Pix para loja fictícia"]["paymentMethod"]), ("expense", 4567, "pix"))
        self.assertEqual(entries["Transferência fictícia"]["internalTransfer"], "account")
        self.assertEqual((entries["Mercado fictício"]["amountCents"], entries["Mercado fictício"]["installment"]),
                         (7525, {"number": 1, "count": 3}))
        self.assertEqual([plan["number"] for plan in result["cards"][0]["installments"]], [2, 3])
        self.assertTrue(any("page=2" in path for path in self.paths))
        self.assertNotIn("taxNumber", result["accounts"][0])
        self.assertTrue(all("paymentData" not in entry for entry in result["transactions"]))

    def test_failed_investment_request_keeps_account_and_card_data(self):
        request = self.request

        def unavailable(path, *, api_key):
            if urlsplit(path).path == "/investments":
                raise pluggy.PluggyError("Synthetic provider failure")
            return request(path, api_key=api_key)

        self.request = unavailable
        result = self.snapshot()
        self.assertEqual((result["failedConnections"], result["failedInvestments"]), (0, 1))
        self.assertEqual((len(result["accounts"]), len(result["cards"]), len(result["transactions"])), (1, 1, 3))
        self.assertEqual(result["investments"], [])

    def test_card_credit_and_missing_amount_are_not_fabricated(self):
        card = self.data["accounts"][1]
        card["balance"] = Decimal("-12.34")
        self.assertEqual(self.snapshot()["cards"][0]["debtEstimateCents"], -1234)
        card["balance"] = None
        card["creditData"] = {}
        self.assertIsNone(self.snapshot()["cards"][0]["debtEstimateCents"])

    def test_foreign_account_cursor_rejects_the_connection(self):
        request = self.request

        def foreign_cursor(path, *, api_key):
            response = request(path, api_key=api_key)
            if urlsplit(path).path == "/v2/transactions":
                return {**response, "next": f"?accountId={CARD}"}
            return response

        self.request = foreign_cursor
        result = self.snapshot()
        self.assertEqual((result["failedConnections"], result["accounts"], result["transactions"]), (1, [], []))
