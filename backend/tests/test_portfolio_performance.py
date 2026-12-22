"""Verify portfolio reporting uses comparable valuations and identifies gaps."""
from datetime import date
from unittest import TestCase

from app.portfolio_performance import report


def asset(movements, valuations):
    return {'id': 'manual', 'movements': movements, 'valuations': valuations}


def movement(day, amount, quantity, kind='contribution'):
    return {'occurredOn': day, 'amountCents': amount, 'quantity': quantity, 'kind': kind}


def price(day, value):
    return {'pricedOn': day, 'price': value, 'estimated': False}


def capture(day, cents):
    return {'capturedOn': day, 'connectionCount': 1, 'itemIds': ['connection'], 'positions': [
        {'id': 'external', 'valuedOn': day, 'balanceCents': cents}]}


class PortfolioReportTests(TestCase):
    def test_manual_contribution_is_not_return(self):
        assets = [asset([movement('2026-01-01', 100000, '100'), movement('2026-02-15', 50000, '50')],
                        [price('2026-02-28', '10'), price('2026-01-31', '10')])]
        result = report(assets, {}, [], [], date(2026, 2, 28))
        self.assertEqual((result['initialCents'], result['finalCents'], result['netFlowCents']), (100000, 150000, 50000))
        self.assertEqual(result['returnRate'], '0.00000000')
        self.assertEqual([point['valueCents'] for point in result['points']], [100000, 150000])

    def test_price_older_than_movement_is_not_valuation(self):
        assets = [asset([movement('2026-02-15', 50000, '50')], [price('2026-02-01', '10')])]
        result = report(assets, {}, [], [], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'missing_valuation')
        self.assertIsNone(result['returnRate'])

    def test_provider_history_and_flows_are_combined(self):
        captures = [capture('2026-02-01', 100000), capture('2026-02-28', 150000)]
        entry = {'id': 'movement', 'investmentId': 'external', 'date': '2026-02-15',
                 '_evidence': {'operation': 'BUY', 'cash': 50000}}
        result = report([], dict(transactions=[entry]), captures, ['connection'], date(2026, 2, 28))
        self.assertEqual(result['returnRate'], '0.00000000')
        self.assertEqual(result['netFlowCents'], 50000)
        self.assertTrue(result['warnings'])

    def test_interest_credited_to_position_is_return_not_contribution(self):
        captures = [capture('2026-02-01', 100000), capture('2026-02-28', 110000)]
        entry = {'id': 'interest', 'investmentId': 'external', 'date': '2026-02-15',
                 '_evidence': {'operation': 'INTEREST', 'cash': 10000}}
        result = report([], dict(transactions=[entry]), captures, ['connection'], date(2026, 2, 28))
        self.assertEqual((result['netFlowCents'], result['gainCents'], result['returnRate']), (0, 10000, '0.10000000'))

    def test_interest_distributed_outside_portfolio_remains_an_outflow(self):
        captures = [capture('2026-02-01', 100000), capture('2026-02-28', 100000)]
        entry = {'id': 'interest', 'investmentId': 'external', 'date': '2026-02-15',
                 '_evidence': {'operation': 'INTEREST', 'cash': -10000}}
        result = report([], dict(transactions=[entry]), captures, ['connection'], date(2026, 2, 28))
        self.assertEqual((result['netFlowCents'], result['gainCents']), (-10000, 10000))
        self.assertEqual(result['returnRate'], '0.10505837')

    def test_intermediate_asset_missing_from_boundaries_disables_return(self):
        first, middle, last = capture('2026-02-01', 100000), capture('2026-02-15', 100000), capture('2026-02-28', 100000)
        middle['positions'].append({'id': 'sold', 'valuedOn': '2026-02-15', 'balanceCents': 50000})
        result = report([], dict(transactions=[]), [first, middle, last], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'incomplete_flows')
        self.assertIsNone(result['returnRate'])
        self.assertIsNone(result['gainCents'])

    def test_intermediate_asset_with_different_reference_date_is_not_ignored(self):
        first, middle, last = capture('2026-02-01', 100000), capture('2026-02-15', 100000), capture('2026-02-28', 100000)
        middle['positions'].append({'id': 'sold', 'valuedOn': '2026-02-14', 'balanceCents': 50000})
        result = report([], {'transactions': []}, [first, middle, last], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'incomplete_flows')
        self.assertIsNone(result['returnRate'])

    def test_intermediate_asset_from_other_connection_does_not_block_return(self):
        first, middle, last = capture('2026-02-01', 100000), capture('2026-02-15', 100000), capture('2026-02-28', 100000)
        middle['itemIds'] = ['other']
        middle['positions'].append({'id': 'sold', 'valuedOn': '2026-02-15', 'balanceCents': 50000})
        result = report([], dict(transactions=[]), [first, middle, last], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['returnRate'], '0.00000000')

    def test_intermediate_capture_with_old_asset_price_still_blocks_return(self):
        first, last, historical = capture('2026-02-01', 100000), capture('2026-02-28', 100000), capture('2026-02-15', 100000)
        historical['positions'].append({'id': 'sold', 'valuedOn': '2026-01-31', 'balanceCents': 50000})
        result = report([], {'transactions': []}, [first, historical, last], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'incomplete_flows')
        self.assertIsNone(result['returnRate'])

    def test_provider_captures_more_than_31_days_apart_are_used(self):
        captures = [capture('2026-01-01', 100000), capture('2026-02-28', 110000)]
        result = report([], dict(transactions=[]), captures, ['connection'], date(2026, 2, 28))
        self.assertEqual((result['startDate'], result['endDate'], result['returnRate']),
                         ('2026-01-01', '2026-02-28', '0.10000000'))
        self.assertTrue(result['estimated'])
        self.assertTrue(any('não é possível confirmar' in warning for warning in result['warnings']))

    def test_valuations_older_than_provider_history_are_not_used(self):
        captures = [capture('2024-01-01', 100000), capture('2026-02-28', 200000)]
        snapshot = {'investments': [{'id': 'external', 'balanceCents': 200000}], 'transactions': []}
        result = report([], snapshot, captures, ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'insufficient_history')
        self.assertIsNone(result['returnRate'])
        self.assertEqual(result['finalCents'], 200000)

    def test_recent_compatible_period_survives_older_intermediate_asset(self):
        first = capture('2026-01-01', 100000)
        middle = capture('2026-01-15', 100000)
        middle['positions'].append({'id': 'sold', 'valuedOn': '2026-01-15', 'balanceCents': 50000})
        recent = capture('2026-02-01', 100000)
        last = capture('2026-02-28', 110000)
        result = report([], {'transactions': []}, [first, middle, recent, last], ['connection'], date(2026, 2, 28))
        self.assertEqual((result['startDate'], result['endDate'], result['returnRate']),
                         ('2026-02-01', '2026-02-28', '0.10000000'))
        self.assertTrue(result['estimated'])

    def test_consolidated_report_uses_first_period_with_manual_valuations(self):
        captures = [capture(day, 100000) for day in ('2026-02-01', '2026-02-15', '2026-02-20', '2026-02-28')]
        assets = [asset([movement('2026-01-01', 100000, '100')],
                        [price('2026-02-28', '11'), price('2026-02-15', '10')])]
        result = report(assets, {'transactions': []}, captures, ['connection'], date(2026, 2, 28))
        self.assertEqual((result['startDate'], result['endDate']), ('2026-02-15', '2026-02-28'))
        self.assertEqual((result['initialCents'], result['finalCents'], result['returnRate']), (200000, 210000, '0.05000000'))
        self.assertEqual([point['valueCents'] for point in result['points']], [200000, 210000])

    def test_provider_report_uses_period_after_unmatched_transfer(self):
        captures = [capture(day, 100000) for day in ('2026-02-01', '2026-02-15', '2026-02-28')]
        entry = {'id': 'transfer', 'investmentId': 'external', 'date': '2026-02-10',
                 '_evidence': {'operation': 'TRANSFER', 'cash': 10000}}
        result = report([], {'transactions': [entry]}, captures, ['connection'], date(2026, 2, 28))
        self.assertEqual((result['startDate'], result['endDate'], result['returnRate']),
                         ('2026-02-15', '2026-02-28', '0.00000000'))
        self.assertEqual(result['netFlowCents'], 0)

    def test_later_period_does_not_invent_a_missing_final_manual_price(self):
        captures = [capture(day, 100000) for day in ('2026-02-01', '2026-02-15', '2026-02-28')]
        assets = [asset([movement('2026-01-01', 100000, '100'), movement('2026-02-20', 10000, '10')],
                        [price('2026-02-15', '10'), price('2026-01-31', '10')])]
        result = report(assets, {'transactions': []}, captures, ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'missing_valuation')
        self.assertIsNone(result['returnRate'])

    def test_later_unmatched_transfer_keeps_return_unavailable(self):
        captures = [capture(day, 100000) for day in ('2026-02-01', '2026-02-15', '2026-02-28')]
        entry = {'id': 'transfer', 'investmentId': 'external', 'date': '2026-02-20',
                 '_evidence': {'operation': 'TRANSFER', 'cash': 10000}}
        result = report([], {'transactions': [entry]}, captures, ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'incomplete_flows')
        self.assertIsNone(result['returnRate'])

    def test_estimated_history_window_includes_365_day_boundary(self):
        captures = [capture('2025-02-28', 100000), capture('2026-02-28', 110000)]
        result = report([], {'transactions': []}, captures, ['connection'], date(2026, 2, 28))
        self.assertEqual((result['startDate'], result['returnRate']), ('2025-02-28', '0.10000000'))

    def test_manual_report_remains_available_when_provider_history_is_missing(self):
        assets = [asset([movement('2026-01-01', 100000, '100'), movement('2026-02-15', 50000, '50')],
                        [price('2026-02-28', '10'), price('2026-01-31', '10')])]
        result = report(assets, {'investments': [{'balanceCents': 90000}]},
                        [capture('2026-02-28', 90000)], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'insufficient_history')
        manual = result['manualPerformance']
        self.assertEqual((manual['initialCents'], manual['finalCents'], manual['netFlowCents']), (100000, 150000, 50000))
        self.assertEqual(manual['returnRate'], '0.00000000')
        self.assertEqual([point['valueCents'] for point in manual['points']], [100000, 150000])

    def test_each_filter_uses_only_its_own_valuations_and_flows(self):
        assets = [asset([movement('2026-01-01', 100000, '100'), movement('2026-02-15', 50000, '50')],
                        [price('2026-02-28', '10'), price('2026-01-31', '10')])]
        captures = [capture('2026-02-01', 200000), capture('2026-02-28', 230000)]
        entry = {'id': 'movement', 'investmentId': 'external', 'date': '2026-02-15',
                 '_evidence': {'operation': 'BUY', 'cash': 30000}}
        result = report(assets, dict(transactions=[entry]), captures, ['connection'], date(2026, 2, 28))
        self.assertEqual((result['initialCents'], result['finalCents'], result['netFlowCents']), (300000, 380000, 80000))
        self.assertEqual((result['manualPerformance']['initialCents'], result['manualPerformance']['finalCents'],
                          result['manualPerformance']['netFlowCents']), (100000, 150000, 50000))
        self.assertEqual((result['providerPerformance']['initialCents'], result['providerPerformance']['finalCents'],
                          result['providerPerformance']['netFlowCents']), (200000, 230000, 30000))
        self.assertTrue(all(r['returnRate'] == '0.00000000' for r in
                            (result, result['manualPerformance'], result['providerPerformance'])))

    def test_empty_filters_are_explicit(self):
        result = report([], {}, [], [], date(2026, 2, 28))
        self.assertEqual(result['manualPerformance']['unavailableReason'], 'no_investments')
        self.assertEqual(result['providerPerformance']['unavailableReason'], 'no_investments')

    def test_manual_report_does_not_invent_missing_prices(self):
        assets = [asset([movement('2026-01-01', 100000, '100')], [price('2026-02-28', '10')])]
        result = report(assets, {'failedConnections': 1}, [], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['manualPerformance']['unavailableReason'], 'missing_valuation')
        self.assertIsNone(result['manualPerformance']['returnRate'])

    def test_provider_uses_reference_dates_not_capture_dates(self):
        first, last = capture('2026-02-01', 100000), capture('2026-02-28', 100000)
        first['positions'][0]['valuedOn'] = '2026-01-31'
        last['positions'][0]['valuedOn'] = '2026-02-27'
        result = report([], dict(), [first, last], ['connection'], date(2026, 2, 28))
        self.assertEqual((result['startDate'], result['endDate'], result['returnRate']),
                         ('2026-01-31', '2026-02-27', '0.00000000'))

    def test_changed_positions_and_repeated_reference_date_are_unavailable(self):
        first, last = capture('2026-02-01', 100000), capture('2026-02-28', 100000)
        last['positions'][0]['valuedOn'] = '2026-02-01'
        result = report([], {}, [first, last], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'insufficient_history')
        last['positions'] = []
        result = report([], {}, [first, last], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'insufficient_history')

    def test_latest_value_is_visible_without_a_previous_capture(self):
        latest = capture('2026-02-28', 150000)
        snapshot = {'investments': [{'id': 'external', 'balanceCents': 150000, 'asOf': '2026-02-27'}]}
        result = report([], snapshot, [latest], ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'insufficient_history')
        self.assertEqual(result['finalCents'], 150000)
        self.assertIsNone(result['returnRate'])
        self.assertIsNone(result['startDate'])
        self.assertIsNone(result['valuationDate'])
        self.assertTrue(result['warnings'])

    def test_unmatched_transfer_is_unavailable(self):
        captures = [capture('2026-02-01', 100000), capture('2026-02-28', 100000)]
        entry = {'id': 'movement', 'investmentId': 'external', 'date': '2026-02-15',
                 '_evidence': {'operation': 'TRANSFER', 'cash': 50000}}
        result = report([], dict(transactions=[entry]), captures, ['connection'], date(2026, 2, 28))
        self.assertEqual(result['unavailableReason'], 'incomplete_flows')
        self.assertIsNone(result['gainCents'])
