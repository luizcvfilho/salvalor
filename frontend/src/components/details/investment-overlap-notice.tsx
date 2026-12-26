import Link from "next/link";
import { useFinancialReports } from "../../data/financial-reports";

export function InvestmentOverlapNotice() {
  const { pendingInvestmentOverlaps } = useFinancialReports();
  if (!pendingInvestmentOverlaps.length) return null;
  return <div className="report-muted" role="status">
    <p>Há investimentos que podem estar incluídos no saldo de uma conta. Confirme a composição para calcular o saldo consolidado.</p>
    <ul>{pendingInvestmentOverlaps.map(investment => <li key={investment.id}>
      <Link className="report-link" href={`/contas?investimento=${encodeURIComponent(investment.id)}`}>Revisar {investment.name} · {investment.bank}</Link>
    </li>)}</ul>
  </div>;
}
