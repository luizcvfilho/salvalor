"""Verify dated, flow-adjusted portfolio performance."""

from datetime import date
from unittest import TestCase

from app.investment_performance import calculate_performance


class InvestmentPerformanceTests(TestCase):
    def test_contribution_and_redemption_are_not_returns(self):
        for final, flow in [(150000, 50000), (60000, -40000)]:
            result = calculate_performance(date(2025, 1, 1), date(2025, 1, 31), 100000, final,
                                           [(date(2025, 1, 16), flow)])
            self.assertEqual(result["gainCents"], 0)
            self.assertEqual(result["returnRate"], "0.00000000")
            self.assertEqual(result["netFlowCents"], flow)

    def test_known_dietz_example_and_flow_timing(self):
        # A 500 contribution halfway through a 30-day period weights at 50%.
        start, end = date(2025, 1, 1), date(2025, 1, 31)
        half = calculate_performance(start, end, 100000, 160000, [(date(2025, 1, 16), 50000)])
        late = calculate_performance(start, end, 100000, 160000, [(end, 50000)])
        self.assertEqual(half["gainCents"], 10000)
        self.assertEqual(half["returnRate"], "0.08000000")
        self.assertEqual(late["returnRate"], "0.10000000")

    def test_closing_boundaries_and_leap_day(self):
        result = calculate_performance(date(2024, 2, 28), date(2024, 3, 1), 10000, 12201,
                                       [(date(2024, 2, 28), 9999), (date(2024, 2, 29), 2000),
                                        (date(2024, 3, 2), 9999)])
        self.assertEqual(result["netFlowCents"], 2000)
        self.assertEqual(result["gainCents"], 201)
        self.assertEqual(result["returnRate"], "0.01827273")

    def test_missing_zero_and_negative_bases_are_explicit(self):
        start, end = date(2025, 1, 1), date(2025, 1, 2)
        for initial, final, flows, reason in [
            (None, 100, [], "missing_valuation"),
            (100, None, [], "missing_valuation"),
            (-1, 100, [], "negative_valuation"),
            (0, 100, [(end, 100)], "nonpositive_base"),
            (100, 0, [(start, -200)], None),
        ]:
            with self.subTest(reason=reason):
                result = calculate_performance(start, end, initial, final, flows)
                self.assertEqual(result["unavailableReason"], reason)
        self.assertEqual(calculate_performance(start, start, 100, 100, [])["unavailableReason"], "invalid_period")

    def test_full_redemption_at_period_end_preserves_return(self):
        result = calculate_performance(date(2025, 1, 1), date(2025, 1, 31), 100000, 0,
                                       [(date(2025, 1, 31), -110000)])
        self.assertEqual(result["gainCents"], 10000)
        self.assertEqual(result["returnRate"], "0.10000000")
