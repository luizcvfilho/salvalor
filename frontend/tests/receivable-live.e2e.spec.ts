import { expect, test } from "@playwright/test";

const fixture = "http://127.0.0.1:8106";

function entryId(suffix: number) {
  return `10000000-0000-0000-0000-000000000001.20000000-0000-0000-0000-00000000000${suffix}`;
}

test("splits imported expenses and reports only the owner's net expense", async ({ page, request }) => {
  test.setTimeout(60_000);
  expect((await request.post(`${fixture}/reset`)).ok()).toBe(true);
  expect((await request.post(`${fixture}/controls`, { data: { receivablesEnabled: true } })).ok()).toBe(true);
  await page.goto("/acesso");
  await page.getByLabel("E-mail").fill("browser-owner@category-e2e.example.test");
  await page.getByLabel("Senha", { exact: true }).fill("salvalor-category-browser-tests-only-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto(`/lancamentos?lancamento=${entryId(2)}`);
  await page.getByRole("button", { name: "Definir valores a receber" }).click();
  const plan = page.getByRole("dialog", { name: "Definir valores a receber" });
  await expect(plan).toBeVisible();
  for (const [index, name] of ["Ana", "Bruno"].entries()) {
    await page.getByRole("button", { name: "Adicionar pessoa" }).click();
    await page.getByLabel(`Nome ${index + 1}`, { exact: true }).fill(name);
    if (index === 0) {
      await plan.getByRole("button", { name: "Cancelar" }).click();
      const discard = page.getByRole("dialog", { name: "Descartar alterações?" });
      await expect(discard).toBeVisible();
      await discard.getByRole("button", { name: "Continuar editando" }).click();
      await expect(plan.getByLabel("Nome 1", { exact: true })).toHaveValue("Ana");
      await page.keyboard.press("Escape");
      await expect(discard).toBeVisible();
      await discard.getByRole("button", { name: "Descartar alterações" }).click();
      await expect(plan).toHaveCount(0);
      await page.getByRole("button", { name: "Definir valores a receber" }).click();
      await plan.getByRole("button", { name: "Adicionar pessoa" }).click();
      await plan.getByLabel("Nome 1", { exact: true }).fill("Ana");
    }
  }
  const includeSelf = page.getByRole("checkbox", { name: "Incluir minha parte na divisão" });
  const split = page.getByRole("button", { name: "Dividir igualmente", exact: true });
  const amounts = page.getByLabel("Valor a receber (R$)", { exact: true });
  await includeSelf.uncheck();
  await split.click();
  await expect(amounts.nth(0)).toHaveValue("50,00");
  await expect(amounts.nth(1)).toHaveValue("50,00");
  await includeSelf.check();
  await split.click();
  for (const amount of await amounts.all()) {
    await expect(amount).toHaveValue(/^33,3[34]$/);
    await amount.fill("33,33");
  }
  await page.getByRole("button", { name: "Salvar valores" }).click();
  await expect(plan).toHaveCount(0);
  await expect(page.getByText("Valores a receber salvos.")).toBeVisible();
  await page.getByRole("button", { name: "Definir valores a receber" }).click();
  await plan.getByRole("button", { name: "Remover pessoa" }).nth(1).click();
  await plan.getByRole("button", { name: "Adicionar pessoa" }).click();
  await plan.getByLabel("Nome 2", { exact: true }).fill("Bruno");
  await plan.getByLabel("Valor a receber (R$)", { exact: true }).nth(1).fill("33,33");
  await plan.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("dialog", { name: "Descartar alterações?" }).getByRole("button", { name: "Descartar alterações" }).click();
  await expect(plan).toHaveCount(0);

  for (const [credit, name] of [[3, "Ana"], [4, "Bruno"]] as const) {
    await page.goto(`/lancamentos?lancamento=${entryId(credit)}`);
    await page.getByRole("button", { name: "Vincular a uma despesa" }).click();
    await page.getByRole("combobox", { name: "Despesa", exact: true }).selectOption(entryId(2));
    await page.getByRole("combobox", { name: "Pessoa (opcional)", exact: true }).selectOption({ label: name });
    await page.getByRole("button", { name: "Salvar vínculo" }).click();
    await expect(page.getByText("Vínculo atual: Jantar dividido", { exact: true })).toBeVisible();
    if (name === "Ana") {
      await page.getByRole("button", { name: "Corrigir vínculo", exact: true }).click();
      const editor = page.getByRole("dialog", { name: "Corrigir vínculo" });
      await editor.getByLabel("Parcela deste crédito (R$)").fill("10,00");
      await page.keyboard.press("Escape");
      const discard = page.getByRole("dialog", { name: "Descartar alterações?" });
      await expect(discard).toBeVisible();
      await discard.getByRole("button", { name: "Continuar editando" }).click();
      await expect(editor.getByLabel("Parcela deste crédito (R$)")).toHaveValue("10,00");
      await editor.getByRole("button", { name: "Cancelar" }).click();
      await discard.getByRole("button", { name: "Descartar alterações" }).click();
      await page.getByRole("button", { name: "Corrigir vínculo", exact: true }).click();
      await expect(editor.getByLabel("Parcela deste crédito (R$)")).not.toHaveValue("10,00");
      await editor.getByRole("button", { name: "Cancelar" }).click();
    }
  }

  await page.goto(`/lancamentos?lancamento=${entryId(6)}`);
  await page.getByRole("button", { name: "Vincular a uma despesa" }).click();
  await page.getByRole("combobox", { name: "Despesa", exact: true }).selectOption(entryId(5));
  await page.getByRole("button", { name: "Salvar vínculo" }).click();
  await expect(page.getByText("Vínculo atual: Compra da empresa", { exact: true })).toBeVisible();

  await page.goto("/lancamentos");
  await page.getByRole("navigation", { name: "Detalhes do extrato" }).getByRole("link", { name: "A receber" }).click();
  await expect(page).toHaveURL(/\/a-receber$/);
  await expect(page.getByRole("link", { name: /Jantar dividido/ })).toBeVisible();
  await expect(page.getByText(/Aplicado a: Ana.*Bruno/)).toBeVisible();
  await expect(page.getByText(/^R\$\s3,34$/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("link", { name: /Jantar dividido/ }).click();
  await expect(page.getByRole("heading", { name: "Jantar dividido", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Voltar para A receber" }).click();
  await expect(page).toHaveURL(/\/a-receber$/);

  await page.goto("/gastos?mes=2026-10");
  await expect(page.getByRole("link", { name: "Jantar dividido", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Compra da empresa", exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Compras no período" }).locator("dl").getByText(/^R\$\s33,34$/)).toBeVisible();
  await page.getByRole("combobox", { name: "Valor", exact: true }).click();
  await page.getByRole("option", { name: "Bruto", exact: true }).click();
  await expect(page.getByRole("link", { name: "Compra da empresa", exact: true })).toBeVisible();

  expect((await request.post(`${fixture}/controls`, { data: { missingCredit: true } })).ok()).toBe(true);
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Extrato" }).click();
  await page.getByRole("navigation", { name: "Detalhes do extrato" }).getByRole("link", { name: "A receber" }).click();
  await expect(page).toHaveURL(/\/a-receber$/);
  await expect(page.getByText("Crédito indisponível", { exact: true })).toBeVisible();
  await expect(page.getByText(/parte do valor vinculado está indisponível/)).toBeVisible();
  await page.goto(`/lancamentos?lancamento=${entryId(2)}`);
  const unavailable = page.getByText("Corrigir vínculo: crédito indisponível", { exact: true }).locator("..");
  await unavailable.getByRole("button", { name: "Corrigir vínculo" }).click();
  const unavailableDialog = page.getByRole("dialog", { name: "Corrigir vínculo" });
  await expect(unavailableDialog.getByRole("button", { name: "Remover vínculo" })).toBeVisible();
  await unavailableDialog.getByRole("button", { name: "Fechar" }).click();
});
