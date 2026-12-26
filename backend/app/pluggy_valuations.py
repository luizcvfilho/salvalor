"""Persist only the investment facts needed for dated portfolio reporting."""


def save(connection, owner, items, data):
    """Replace today's capture only after a complete provider fetch."""
    if (not items or data.get("failedConnections") or data.get("failedInvestments")
            or any(not {"id", "_itemId", "asOf", "balanceCents"}.issubset(position)
                   for position in data.get("investments", []))):
        return
    connection.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"salvalor:pluggy-valuations:{owner}",))
    day = data["asOf"]
    connection.execute("""INSERT INTO salvalor.pluggy_investment_captures (user_id,captured_on,connection_count)
        VALUES (%s,%s,%s) ON CONFLICT (user_id,captured_on) DO UPDATE SET connection_count=EXCLUDED.connection_count""",
        (owner, day, len(items)))
    connection.execute("DELETE FROM salvalor.pluggy_investment_capture_items WHERE user_id=%s AND captured_on=%s", (owner, day))
    for item in items:
        connection.execute("""INSERT INTO salvalor.pluggy_investment_capture_items (user_id,captured_on,item_id)
            SELECT %s,%s,item_id FROM salvalor.pluggy_connections WHERE item_id=%s AND user_id=%s""", (owner, day, item, owner))
    for position in data["investments"]:
        connection.execute("""INSERT INTO salvalor.pluggy_investment_valuations
            (user_id,captured_on,investment_id,item_id,valued_on,balance_cents,included_in_account)
            VALUES (%s,%s,%s,%s,%s,%s,%s)""",
            (owner, day, position["id"], position["_itemId"], position["asOf"],
             position["balanceCents"], bool(position.get("includedInAccountId"))))


def read(connection, owner):
    """Return ordered captures and their positions for the authenticated owner."""
    captures = connection.execute("""SELECT captured_on,connection_count FROM salvalor.pluggy_investment_captures
        WHERE user_id=%s ORDER BY captured_on""", (owner,)).fetchall()
    items = connection.execute("""SELECT captured_on,item_id FROM salvalor.pluggy_investment_capture_items
        WHERE user_id=%s ORDER BY captured_on,item_id""", (owner,)).fetchall()
    valuations = connection.execute("""SELECT captured_on,investment_id,item_id,valued_on,balance_cents,included_in_account
        FROM salvalor.pluggy_investment_valuations WHERE user_id=%s ORDER BY captured_on,investment_id""", (owner,)).fetchall()
    by_date = {day: {"capturedOn": day.isoformat(), "itemIds": [], "positions": [], "connectionCount": count}
               for day, count in captures}
    for day, item in items:
        by_date[day]["itemIds"].append(str(item))
    for day, investment, item, valued_on, balance, included in valuations:
        by_date[day]["positions"].append({"id": str(investment), "itemId": str(item),
            "valuedOn": valued_on.isoformat(), "balanceCents": balance, "includedInAccount": included})
    return list(by_date.values())
