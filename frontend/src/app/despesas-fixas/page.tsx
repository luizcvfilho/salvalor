import { FinancialPage } from "../../components/preview/financial-page";
import { FixedExpensesPage } from "../../ui/pages/fixed-expenses-page";

export default async function Page() {
  return <FinancialPage showDemoWhenSignedOut><FixedExpensesPage /></FinancialPage>;
}
