import { FinancialPage } from "../../components/preview/financial-page";
import { authEnabled, financialRequest, sessionView } from "../../data/session";
import { InvestmentsPage, type ManualInvestment, type PortfolioPerformance } from "../../ui/pages/investments-page";

export default async function Page() {
  const active = authEnabled() && (await sessionView()).status === "active";
  const [response, performanceResponse] = active ? await Promise.all([
    financialRequest("investments"), financialRequest("investments/performance"),
  ]) : [];
  const result: { assets: ManualInvestment[] } | undefined = response?.ok ? await response.json() : undefined;
  const performance: PortfolioPerformance | undefined = performanceResponse?.ok ? await performanceResponse.json() : undefined;
  return <FinancialPage showDemoWhenSignedOut><InvestmentsPage assets={result?.assets ?? []} unavailable={active && !result} performance={performance} performanceUnavailable={active && !performance} /></FinancialPage>;
}
