import { expect, test } from "@playwright/test";

test("opens net worth from the dashboard in the demo", async ({ page }) => {
  await page.goto("/");
  const summary = page.getByRole("region", { name: "Patrimônio líquido" });
  await expect(summary.getByText("Entre para acompanhar")).toBeVisible();
  await summary.getByRole("link", { name: "Ver patrimônio" }).click();
  await expect(page).toHaveURL(/\/patrimonio$/);
  await expect(page.getByText("Entre na sua conta para acompanhar seu patrimônio.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Adicionar bem ou dívida" })).toBeDisabled();
});
