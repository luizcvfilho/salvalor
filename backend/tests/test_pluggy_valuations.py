"""Verify owner-scoped capture and incomplete-provider handling."""
from datetime import date
from unittest import TestCase
from uuid import uuid4

from app import pluggy_valuations


class Rows:
    def __init__(self, rows):
        self.rows = rows

    def fetchall(self):
        return self.rows


class Connection:
    def __init__(self):
        self.calls = []
        self.rows = []

    def execute(self, sql, args):
        self.calls.append((sql, args))
        return Rows(self.rows.pop(0) if self.rows else [])


class PluggyValuationTests(TestCase):
    def test_partial_provider_data_cannot_replace_a_complete_capture(self):
        owner, item = uuid4(), uuid4()
        for update in ({"failedConnections": 1}, {"failedInvestments": 1}, {"investments": [{"id": str(uuid4())}]}):
            connection = Connection()
            pluggy_valuations.save(connection, owner, (item,), {"asOf": "2026-01-01", "investments": [], **update})
            self.assertEqual(connection.calls, [])

    def test_read_preserves_dates_missing_values_and_connection_coverage(self):
        owner, item, investment = uuid4(), uuid4(), uuid4()
        day, valued = date(2026, 1, 5), date(2026, 1, 2)
        connection = Connection()
        connection.rows = [[(day, 2)], [(day, item)], [(day, investment, item, valued, None, True)]]
        captures = pluggy_valuations.read(connection, owner)
        self.assertEqual(captures, [{"capturedOn": "2026-01-05", "connectionCount": 2, "itemIds": [str(item)],
            "positions": [{"id": str(investment), "itemId": str(item), "valuedOn": "2026-01-02",
                           "balanceCents": None, "includedInAccount": True}]}])
        self.assertTrue(all(args == (owner,) for _, args in connection.calls))


class PluggyValuationDatabaseTests(TestCase):
    def test_owner_isolation_replacement_and_connection_removal(self):
        import os
        import psycopg
        from unittest import SkipTest

        database_url = os.getenv('SALVALOR_TEST_DATABASE_URL')
        if not database_url:
            raise SkipTest('Set SALVALOR_TEST_DATABASE_URL to a migrated isolated database.')
        connection = psycopg.connect(database_url)
        self.addCleanup(connection.close)
        owner, other, item, investment = uuid4(), uuid4(), uuid4(), uuid4()
        connection.execute('INSERT INTO salvalor.users (id) VALUES (%s), (%s)', (owner, other))
        connection.execute('INSERT INTO salvalor.pluggy_connections (item_id,user_id) VALUES (%s,%s)', (item, owner))
        connection.execute('SET LOCAL ROLE salvalor_app')
        data = {'asOf': '2026-02-01', 'investments': [{'id': str(investment), '_itemId': str(item),
                'asOf': '2026-02-01', 'balanceCents': 1234}], 'failedConnections': 0, 'failedInvestments': 0}
        pluggy_valuations.save(connection, owner, (item,), data)
        pluggy_valuations.save(connection, owner, (item,), data)
        self.assertEqual(pluggy_valuations.read(connection, owner)[0]['positions'][0]['balanceCents'], 1234)
        self.assertEqual(pluggy_valuations.read(connection, other), [])
        connection.execute('RESET ROLE')
        connection.execute('DELETE FROM salvalor.pluggy_connections WHERE item_id=%s', (item,))
        capture = pluggy_valuations.read(connection, owner)[0]
        self.assertEqual((capture['connectionCount'], capture['itemIds'], capture['positions']), (1, [], []))
        connection.rollback()
