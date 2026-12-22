import { FinancialPage } from "../../components/preview/financial-page";
import { BudgetsPage } from "../../ui/pages/budgets-page";

export default async function Page() {
  return <FinancialPage showDemoWhenSignedOut><BudgetsPage /></FinancialPage>;
}
