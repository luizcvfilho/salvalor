import { FinancialPage } from "../../components/preview/financial-page";
import { authEnabled, financialRequest, sessionView } from "../../data/session";
import { InvestmentsPage, type ManualInvestment } from "../../ui/pages/investments-page";

export default async function Page() {
  const active = authEnabled() && (await sessionView()).status === "active";
  const response = active ? await financialRequest("investments") : undefined;
  const result: { assets: ManualInvestment[] } | undefined = response?.ok ? await response.json() : undefined;
  return <FinancialPage showDemoWhenSignedOut><InvestmentsPage assets={result?.assets ?? []} unavailable={active && !result} /></FinancialPage>;
}
