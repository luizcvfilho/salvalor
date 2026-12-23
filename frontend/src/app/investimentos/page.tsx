import { FinancialPage } from "../../components/preview/financial-page";
import { authEnabled, financialRequest, sessionView } from "../../data/session";
import { InvestmentsPage, type ManualInvestment, type PortfolioPerformance } from "../../ui/pages/investments-page";
import type { GoalData } from "../../components/preview/goal-actions";
import type { ConcentrationPreferences } from "../../components/preview/concentration-actions";

export default async function Page() {
  const active = authEnabled() && (await sessionView()).status === "active";
  const [response, performanceResponse, goalsResponse, preferencesResponse] = active ? await Promise.all([
    financialRequest("investments"), financialRequest("investments/performance"), financialRequest("goals"), financialRequest("investments/concentration"),
  ]) : [];
  const result: { assets: ManualInvestment[] } | undefined = response?.ok ? await response.json() : undefined;
  const performance: PortfolioPerformance | undefined = performanceResponse?.ok ? await performanceResponse.json() : undefined;
  const goals: GoalData | null = goalsResponse?.ok ? await goalsResponse.json() : null;
  const preferences: ConcentrationPreferences | null = preferencesResponse?.ok ? await preferencesResponse.json() : null;
  return <FinancialPage showDemoWhenSignedOut><InvestmentsPage assets={result?.assets ?? []} unavailable={active && !result} performance={performance} performanceUnavailable={active && !performance} concentration={preferences} goalData={goals} /></FinancialPage>;
}
