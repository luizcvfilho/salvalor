"""Verify goal projections and calendar boundaries."""
from datetime import date
from unittest import TestCase

from app.goal_simulation import simulate


class GoalSimulationTests(TestCase):
    def run_simulation(self, **changes):
        return simulate(**({"as_of": date(2024, 1, 31), "target_cents": 10001, "saved_cents": 1,
                            "monthly_cents": None, "target_date": date(2024, 4, 30), "monthly_rate_bps": 0} | changes))

    def test_deadline_rounds_up_and_month_ends(self):
        result = self.run_simulation()
        self.assertEqual(result, {"status": "ok", "months": 3, "monthlyCents": 3334, "reachedOn": "2024-04-30"})
        reverse = self.run_simulation(monthly_cents=3334, target_date=None)
        self.assertEqual((reverse["months"], reverse["reachedOn"]), (3, "2024-04-30"))

    def test_interest_and_horizon_boundaries(self):
        result = self.run_simulation(target_cents=10502, saved_cents=10000, monthly_rate_bps=100,
                                     target_date=date(2024, 3, 31))
        self.assertEqual(result["monthlyCents"], 150)
        self.assertEqual(self.run_simulation(target_date=date(2125, 1, 31))["status"], "outside_range")

    def test_interest_zero_and_complete(self):
        self.assertEqual(self.run_simulation(saved_cents=10001)["status"], "complete")
        self.assertEqual(self.run_simulation(target_date=date(2024, 2, 28))["status"], "insufficient_time")
        self.assertEqual(self.run_simulation(target_date=None, monthly_cents=0)["status"], "unreachable")
        result = self.run_simulation(target_cents=10201, saved_cents=10000, target_date=None, monthly_cents=0, monthly_rate_bps=100)
        self.assertEqual((result["months"], result["reachedOn"]), (2, "2024-03-31"))
