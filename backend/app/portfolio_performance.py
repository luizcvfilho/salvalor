"""Build a dated portfolio report from owned positions and provider captures."""
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP, localcontext

from app.investment_performance import calculate_performance


def manual_value(assets, day):
    total = 0
    warnings = set()
    for asset in assets:
        movements = [m for m in asset['movements'] if date.fromisoformat(m['occurredOn']) <= day]
        with localcontext() as ctx:
            ctx.prec = 60
            quantity = sum((Decimal(m['quantity']) * (1 if m['kind'] == 'contribution' else -1) for m in movements), Decimal(0))
            if quantity == 0:
                continue
            prices = [p for p in asset['valuations'] if date.fromisoformat(p['pricedOn']) <= day]
            if not prices:
                return None, warnings
            price = prices[0]
            if any(m['occurredOn'] > price['pricedOn'] for m in movements):
                return None, warnings
            if price['estimated'] or (day - date.fromisoformat(price['pricedOn'])).days > 30:
                warnings.add('A avaliação manual inclui preços estimados ou desatualizados.')
            elif date.fromisoformat(price['pricedOn']) != day:
                warnings.add('A avaliação manual usa o último preço disponível até a data indicada.')
            total += int((quantity * Decimal(price['price']) * 100).quantize(Decimal('1'), rounding=ROUND_HALF_UP))
    return total, warnings


def _report_once(assets, snapshot, captures, items, today, after_start=None):
    """Use only complete, comparable boundary valuations; do not reverse flows for return."""
    start = today.replace(day=1) - timedelta(days=1)
    end = today
    external = bool(items)
    warnings = set()
    if assets:
        warnings.add('Os preços manuais podem não refletir impostos e taxas.' +
                     (' A Pluggy informa saldos líquidos.' if external else ''))
    reason = None
    selected_start = None
    initial_external = final_external = 0
    if snapshot.get('failedConnections') or snapshot.get('failedInvestments'):
        reason = 'connection_failure'
    if external and not reason:
        eligible = {}
        for capture in captures:
            if capture['connectionCount'] != len(items) or set(capture['itemIds']) != set(map(str, items)):
                continue
            capture_day = date.fromisoformat(capture['capturedOn'])
            dates = {date.fromisoformat(p['valuedOn']) for p in capture['positions']}
            if len(dates) > 1 or any(p['balanceCents'] is None for p in capture['positions']):
                continue
            valued_on = next(iter(dates), capture_day)
            if today - timedelta(days=365) <= valued_on <= capture_day <= today:
                eligible[valued_on] = capture
        if len(eligible) < 2:
            reason = 'insufficient_history'
        else:
            end = max(eligible)
            last = eligible[end]
            after = {p['id']: p for p in last['positions']}
            blocked = False
            for candidate in sorted(day for day in eligible if day < end and (after_start is None or day > after_start)):
                before = {p['id']: p for p in eligible[candidate]['positions']}
                if before.keys() != after.keys():
                    continue
                if any(
                    position['id'] not in before and (
                        candidate < date.fromisoformat(capture['capturedOn']) < end
                        or candidate < date.fromisoformat(position['valuedOn']) < end
                    )
                    for capture in captures
                    if capture['connectionCount'] == len(items) and set(capture['itemIds']) == set(map(str, items))
                    and date.fromisoformat(capture['capturedOn']) <= today
                    for position in capture['positions']
                ):
                    blocked = True
                    continue
                start = candidate
                selected_start = candidate
                initial_external = sum(p['balanceCents'] for p in before.values())
                final_external = sum(p['balanceCents'] for p in after.values())
                break
            else:
                reason = 'incomplete_flows' if blocked else 'insufficient_history'
        warnings.add('Estimativa: não é possível confirmar se o histórico do Open Finance contém todas as movimentações do período.')
    initial_manual, initial_warnings = manual_value(assets, start)
    final_manual, final_warnings = manual_value(assets, end)
    warnings.update(initial_warnings | final_warnings)
    initial = None if initial_manual is None or reason else initial_manual + initial_external
    final = None if final_manual is None or reason else final_manual + final_external
    valuation_date = end.isoformat()
    if reason == 'insufficient_history':
        current_manual, current_warnings = manual_value(assets, today)
        warnings.update(current_warnings)
        positions = snapshot.get('investments', [])
        if current_manual is not None and all(p.get('balanceCents') is not None for p in positions):
            final = current_manual + sum(p['balanceCents'] for p in positions)
            valuation_date = None
            warnings.add('O valor final usa os últimos preços disponíveis; as datas de referência podem variar entre investimentos.')
    flows = []
    manual_flows = []
    for asset in assets:
        for movement in asset['movements']:
            day = date.fromisoformat(movement['occurredOn'])
            if start < day <= end:
                amount = movement['amountCents'] * (1 if movement['kind'] == 'contribution' else -1)
                manual_flows.append((day, amount, asset['id']))
                flows.append((day, amount))
    # Manual investment transfers are not reconciled; avoid treating them as external flows.
    if any(a[2] != b[2] and a[1] == -b[1] and abs((a[0] - b[0]).days) <= 3
           for i, a in enumerate(manual_flows) for b in manual_flows[i + 1:]):
        reason = reason or 'incomplete_flows'
    entries = {e['id']: e for e in snapshot.get('transactions', [])}
    provider_flows = []
    for entry in entries.values():
        if not entry.get('investmentId'):
            continue
        day = date.fromisoformat(entry['date'])
        if not start < day <= end:
            continue
        evidence = entry.get('_evidence')
        if not evidence:
            reason = reason or 'incomplete_flows'
            continue
        kind = evidence['operation']
        other = entries.get(entry.get('counterpartId'))
        if other and other.get('investmentId'):
            continue
        if kind == 'TRANSFER':
            reason = reason or 'incomplete_flows'
        elif kind == 'INTEREST' and evidence['cash'] > 0:
            continue
        elif kind in ('BUY', 'SELL', 'INTEREST', 'AMORTIZATION'):
            flows.append((day, evidence['cash']))
            provider_flows.append((day, evidence['cash']))
        elif kind != 'TAX':
            reason = reason or 'incomplete_flows'
    if any(a[1] == -b[1] and abs((a[0] - b[0]).days) <= 3
           for a in manual_flows for b in provider_flows):
        reason = reason or 'incomplete_flows'
    if not assets and not snapshot.get('investments') and not external:
        reason = reason or 'no_investments'
    result = calculate_performance(start, end, initial, final, flows)
    if reason:
        result.update(unavailableReason=reason, returnRate=None, gainCents=None, netFlowCents=None)
        if reason == 'insufficient_history':
            result.update(startDate=None, endDate=None)
    result.update(valuationDate=valuation_date, estimated=external, warnings=sorted(warnings), points=[
        {'date': start.isoformat(), 'valueCents': initial}, {'date': end.isoformat(), 'valueCents': final}
    ] if initial is not None and final is not None and not reason else [])
    return result, selected_start


def _report(assets, snapshot, captures, items, today):
    result, selected_start = _report_once(assets, snapshot, captures, items, today)
    while selected_start is not None and result['unavailableReason'] in (
        'missing_valuation', 'incomplete_flows', 'nonpositive_base', 'negative_valuation'
    ):
        candidate, candidate_start = _report_once(assets, snapshot, captures, items, today, after_start=selected_start)
        if candidate_start is None:
            break
        result, selected_start = candidate, candidate_start
    return result


def report(assets, snapshot, captures, items, today):
    """Report each source separately as well as the consolidated portfolio."""
    result = _report(assets, snapshot, captures, items, today)
    result['manualPerformance'] = _report(assets, {}, [], [], today)
    result['providerPerformance'] = _report([], snapshot, captures, items, today)
    return result
