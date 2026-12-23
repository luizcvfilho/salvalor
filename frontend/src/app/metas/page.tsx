import { FinancialPage } from "../../components/preview/financial-page";
import { GoalsPage } from "../../ui/pages/goals-page";

export default async function Page() {
  return <FinancialPage showDemoWhenSignedOut><GoalsPage /></FinancialPage>;
}
