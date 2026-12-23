import { FinancialPage } from "../../components/preview/financial-page";
import { NetWorthPage } from "../../ui/pages/net-worth-page";

export default async function Page() {
  return <FinancialPage showDemoWhenSignedOut><NetWorthPage /></FinancialPage>;
}
