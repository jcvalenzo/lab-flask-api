import { expect, test } from "@playwright/test";

async function useScenario(page, scenario) {
  await page.route("**/posts", async (route) => {
    await route.continue({
      headers: { ...route.request().headers(), "x-test-scenario": scenario },
    });
  });
}

test("muestra la respuesta de Flask en una tabla", async ({ page }) => {
  await useScenario(page, "posts");
  const responsePromise = page.waitForResponse((response) =>
    response.url().endsWith("/posts") && response.request().method() === "GET"
  );

  await page.goto("/");

  const response = await responsePromise;
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual([
    { id: 1, userId: 2, title: "Primera", body: "Contenido" },
  ]);
  const row = page.getByRole("row").filter({ hasText: "Primera" });
  await expect(row).toContainText("1");
  await expect(row).toContainText("2");
  await expect(row).toContainText("Contenido");
});

test("muestra un estado vacío cuando no hay publicaciones", async ({ page }) => {
  await useScenario(page, "empty");

  await page.goto("/");

  await expect(page.getByText("No hay publicaciones.")).toBeVisible();
});

for (const { scenario, message, retryable } of [
  { scenario: "server", message: "No fue posible comunicarse con JSONPlaceholder", retryable: true },
  { scenario: "timeout", message: "JSONPlaceholder no respondió a tiempo", retryable: true },
  { scenario: "not_found", message: "No fue posible comunicarse con JSONPlaceholder", retryable: false },
  { scenario: "invalid_json", message: "No fue posible comunicarse con JSONPlaceholder", retryable: false },
]) {
  test(`muestra el error ${scenario} y respeta si puede reintentarse`, async ({ page }) => {
    await useScenario(page, scenario);

    await page.goto("/");

    await expect(page.getByRole("alert")).toContainText(message);
    await expect(page.getByText("No se encontró el recurso.")).toHaveCount(
      scenario === "not_found" ? 1 : 0
    );
    const retry = page.getByRole("button", { name: "Reintentar" });
    if (retryable) {
      await expect(retry).toBeVisible();
      const responsePromise = page.waitForResponse((response) => response.url().endsWith("/posts"));
      await retry.click();
      await responsePromise;
      await expect(page.getByRole("alert")).toContainText(message);
    } else {
      await expect(retry).toHaveCount(0);
    }
  });
}
