import { expect, test } from "@playwright/test";

test("confirms overlap and replaces a connected-card estimate", async ({ page, request }) => {
  await request.post("http://127.0.0.1:8106/reset");
  await request.post("http://127.0.0.1:8106/controls", { data: { netWorthTesting: true } });
  await page.goto("/acesso");
  await page.getByLabel("E-mail").fill("browser-owner@category-e2e.example.test");
  await page.getByLabel("Senha", { exact: true }).fill("salvalor-category-browser-tests-only-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/patrimonio");
  await expect(page.getByText("Aguardando confirmação", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: /São distintos: Conta manual e Conta conectada/ }).click();
  await expect(page.getByText("R$ 270,00", { exact: true })).toBeVisible();
  await expect(page.getByText(/limite utilizado pode diferir da dívida real/)).toBeVisible();
  await page.getByRole("button", { name: "Informar dívida de Cartão conectado" }).click();
  const dialog = page.getByRole("dialog", { name: "Dívida do cartão" });
  await dialog.getByLabel("Dívida em reais").fill("40,01");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("R$ 259,99", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Mesmo recurso: Conta manual e Conta conectada/ }).click();
  await expect(page.getByText("R$ 159,99", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("R$ 159,99", { exact: true })).toBeVisible();
});

test("preserves an allocation draft and saves after confirming the dialog", async ({ page, request, isMobile }) => {
  await request.post("http://127.0.0.1:8106/reset");
  await request.post("http://127.0.0.1:8106/controls", { data: { goalsTesting: true } });
  await page.goto("/acesso");
  await page.getByLabel("E-mail").fill("browser-owner@category-e2e.example.test");
  await page.getByLabel("Senha", { exact: true }).fill("salvalor-category-browser-tests-only-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/metas");
  await page.getByRole("button", { name: "Destinar recursos" }).click();
  const editor = page.getByRole("dialog", { name: "Destinar recursos: Viagem" });
  const editorBox = await editor.boundingBox();
  if (isMobile) expect(editorBox?.width).toBe(page.viewportSize()?.width);
  await editor.getByLabel("Valor destinado em reais (zero remove)").fill("50,00");
  await page.keyboard.press("Escape");
  const confirm = page.getByRole("dialog", { name: "Descartar alterações?" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Continuar editando" }).click();
  await expect(editor.getByLabel("Valor destinado em reais (zero remove)")).toHaveValue("50,00");
  await editor.getByRole("button", { name: "Salvar" }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByText(/Reservado: R\$\s*50,00/)).toBeVisible();
});
