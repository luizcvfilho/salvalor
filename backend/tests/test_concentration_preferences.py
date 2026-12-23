"""Validate the persisted concentration settings boundary."""
import unittest

from pydantic import ValidationError

from app.investment_api import ConcentrationPreferences


class ConcentrationPreferencesTest(unittest.TestCase):
    def test_threshold_boundaries_and_exclusions(self):
        investment = "provider-investment:00000000-0000-0000-0000-000000000001"
        for threshold in (1, 100):
            self.assertEqual(ConcentrationPreferences(enabled=True, threshold=threshold, excluded=[investment]).threshold, threshold)
        for threshold in (0, 101):
            with self.assertRaises(ValidationError):
                ConcentrationPreferences(enabled=True, threshold=threshold, excluded=[])
        with self.assertRaises(ValidationError):
            ConcentrationPreferences(enabled=True, threshold=30, excluded=[investment, investment])
        with self.assertRaises(ValidationError):
            ConcentrationPreferences(enabled=True, threshold=30, excluded=["provider-account:00000000-0000-0000-0000-000000000001"])
