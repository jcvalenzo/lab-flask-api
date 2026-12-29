import { expect, test } from "@playwright/test";

test.use({ actionTimeout: 2000 });

async function setScenario(page, scenario, method, path) {
  await page.route("**/posts**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const selected = request.method() === method && url.pathname === path;
    await route.continue({
      headers: {
        ...request.headers(),
        ...(selected ? { "x-test-scenario": scenario } : {}),
      },
    });
  });
}

function waitForApi(page, method, path) {
  return page.waitForResponse((response) =>
    response.request().method() === method && new URL(response.url()).pathname === path
  );
}

test("filtra publicaciones por usuario", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("row").filter({ hasText: "Primera" })).toBeVisible();
  await page.getByLabel("Filtrar por ID de usuario").fill("2");
  const pending = waitForApi(page, "GET", "/posts");
  await page.getByRole("button", { name: "Filtrar publicaciones" }).click();
  const response = await pending;
  expect(new URL(response.url()).searchParams.get("userId")).toBe("2");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual([{ id: 1, userId: 2, title: "Primera", body: "Contenido" }]);
  await expect(page.getByRole("row").filter({ hasText: "Primera" })).toBeVisible();
});

test("el filtro más reciente prevalece si las respuestas llegan desordenadas", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("row").filter({ hasText: "Primera" })).toBeVisible();
  let releaseFirst;
  let firstQueued;
  const queued = new Promise((resolve) => { firstQueued = resolve; });
  await page.route("**/posts?*", async (route) => {
    if (new URL(route.request().url()).searchParams.get("userId") === "3") {
      await new Promise((resolve) => { releaseFirst = resolve; firstQueued(); });
    }
    await route.continue();
  });
  const filter = page.getByLabel("Filtrar por ID de usuario");
  await filter.fill("3");
  const first = page.waitForResponse((response) =>
    new URL(response.url()).searchParams.get("userId") === "3"
  );
  await page.getByRole("button", { name: "Filtrar publicaciones" }).click();
  await queued;
  await filter.fill("2");
  const second = page.waitForResponse((response) =>
    new URL(response.url()).searchParams.get("userId") === "2"
  );
  await page.getByRole("button", { name: "Filtrar publicaciones" }).click();
  await second;
  await expect(page.getByRole("row").filter({ hasText: "Primera" })).toBeVisible();
  releaseFirst();
  await (await first).finished();
  await page.evaluate(() => new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  ));
  await expect(page.getByRole("row").filter({ hasText: "Primera" })).toBeVisible();
});

test("consulta una publicación y sus comentarios por ID", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("ID de publicación para consulta").fill("1");
  let pending = waitForApi(page, "GET", "/posts/1");
  await page.getByRole("button", { name: "Consultar publicación" }).click();
  let response = await pending;
  expect(response.status()).toBe(200);
  expect((await response.json()).title).toBe("Primera");
  await expect(page.getByRole("region", { name: "Resultado de consulta" })).toContainText("Primera");

  pending = waitForApi(page, "GET", "/posts/1/comments");
  await page.getByRole("button", { name: "Consultar comentarios" }).click();
  response = await pending;
  expect(response.status()).toBe(200);
  expect((await response.json())[0].body).toBe("Texto");
  await expect(page.getByRole("region", { name: "Resultado de consulta" })).toContainText("Texto");
});

test("la consulta más reciente prevalece si las respuestas llegan desordenadas", async ({ page }) => {
  await page.goto("/");
  let releaseFirst;
  let firstQueued;
  const queued = new Promise((resolve) => { firstQueued = resolve; });
  await page.route("**/posts/1", async (route) => {
    await new Promise((resolve) => { releaseFirst = resolve; firstQueued(); });
    await route.continue();
  });
  await page.getByLabel("ID de publicación para consulta").fill("1");
  const first = waitForApi(page, "GET", "/posts/1");
  await page.getByRole("button", { name: "Consultar publicación" }).click();
  await queued;
  const second = waitForApi(page, "GET", "/posts/1/comments");
  await page.getByRole("button", { name: "Consultar comentarios" }).click();
  await second;
  const result = page.getByRole("region", { name: "Resultado de consulta" });
  await expect(result).toContainText("Texto");
  releaseFirst();
  await (await first).finished();
  await page.evaluate(() => new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  ));
  await expect(result).toContainText("Texto");
});

test("informa cuando una publicación no tiene comentarios", async ({ page }) => {
  await setScenario(page, "empty_comments", "GET", "/posts/1/comments");
  await page.goto("/");
  await page.getByLabel("ID de publicación para consulta").fill("1");
  const pending = waitForApi(page, "GET", "/posts/1/comments");
  await page.getByRole("button", { name: "Consultar comentarios" }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual([]);
  await expect(page.getByRole("region", { name: "Resultado de consulta" })).toContainText(
    "No hay comentarios."
  );
});

for (const { name, method, path, status } of [
  { name: "Crear publicación", method: "POST", path: "/posts", status: 201 },
  { name: "Reemplazar publicación", method: "PUT", path: "/posts/1", status: 200 },
  { name: "Actualizar parcialmente", method: "PATCH", path: "/posts/1", status: 200 },
]) {
  test(`${name}: envía datos y advierte que no se guardan`, async ({ page }) => {
    await page.goto("/");
    const form = page.getByRole("form", { name });
    if (method !== "POST") await form.getByLabel("ID de publicación", { exact: true }).fill("1");
    if (method === "PATCH") {
      await form.getByLabel("Modificar título").check();
    } else {
      await form.getByLabel("ID de usuario", { exact: true }).fill("2");
      await form.getByLabel("Contenido", { exact: true }).fill("Nuevo contenido");
    }
    await form.getByLabel("Título", { exact: true }).fill("Nuevo título");
    const pending = waitForApi(page, method, path);
    await form.getByRole("button", { name }).click();
    const response = await pending;
    expect(response.status()).toBe(status);
    expect(response.request().postDataJSON()).toEqual(
      method === "PATCH"
        ? { title: "Nuevo título" }
        : { userId: 2, title: "Nuevo título", body: "Nuevo contenido" }
    );
    expect((await response.json()).title).toBe("Nuevo título");
    await expect(page.getByRole("region", { name: "Resultado de operación" })).toContainText(
      "no se guardan"
    );
    await expect(page.getByRole("row").filter({ hasText: "Primera" })).toBeVisible();
  });
}

test("muestra el resultado junto al formulario que envió la operación", async ({ page }) => {
  await page.goto("/");
  const form = page.getByRole("form", { name: "Crear publicación" });
  await form.getByLabel("ID de usuario", { exact: true }).fill("2");
  await form.getByLabel("Título", { exact: true }).fill("Título");
  await form.getByLabel("Contenido", { exact: true }).fill("Contenido");
  const pending = waitForApi(page, "POST", "/posts");
  await form.getByRole("button", { name: "Crear publicación" }).click();
  expect((await pending).status()).toBe(201);
  await expect(form.getByRole("region", { name: "Resultado de operación" })).toContainText(
    "no se guardan"
  );
});

test("PATCH permite vaciar un campo marcado y exige seleccionar uno", async ({ page }) => {
  await page.goto("/");
  const form = page.getByRole("form", { name: "Actualizar parcialmente" });
  await form.getByLabel("ID de publicación", { exact: true }).fill("1");
  await form.getByRole("button", { name: "Actualizar parcialmente" }).click();
  await expect(form.getByRole("alert")).toContainText("Selecciona al menos un campo");
  await form.getByLabel("Modificar título").check();
  const pending = waitForApi(page, "PATCH", "/posts/1");
  await form.getByRole("button", { name: "Actualizar parcialmente" }).click();
  const response = await pending;
  expect(response.request().postDataJSON()).toEqual({ title: "" });
  expect(response.status()).toBe(200);
});

test("DELETE requiere confirmación y acepta una respuesta vacía", async ({ page }) => {
  await page.goto("/");
  const form = page.getByRole("form", { name: "Eliminar publicación" });
  await form.getByLabel("ID de publicación", { exact: true }).fill("1");
  let deletes = 0;
  page.on("request", (request) => { if (request.method() === "DELETE") deletes += 1; });
  page.once("dialog", (dialog) => dialog.dismiss());
  await form.getByRole("button", { name: "Eliminar publicación" }).click();
  expect(deletes).toBe(0);
  page.once("dialog", (dialog) => dialog.accept());
  const pending = waitForApi(page, "DELETE", "/posts/1");
  await form.getByRole("button", { name: "Eliminar publicación" }).click();
  const response = await pending;
  expect(response.status()).toBe(204);
  expect(await response.text()).toBe("");
  await expect(page.getByRole("region", { name: "Resultado de operación" })).toContainText(
    "no se guardan"
  );
});

test("DELETE acepta una respuesta 200 sin contenido", async ({ page }) => {
  await setScenario(page, "delete_empty", "DELETE", "/posts/1");
  await page.goto("/");
  const form = page.getByRole("form", { name: "Eliminar publicación" });
  await form.getByLabel("ID de publicación", { exact: true }).fill("1");
  page.once("dialog", (dialog) => dialog.accept());
  const pending = waitForApi(page, "DELETE", "/posts/1");
  await form.getByRole("button", { name: "Eliminar publicación" }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  expect(await response.text()).toBe("");
  await expect(page.getByRole("region", { name: "Resultado de operación" })).toContainText(
    "no se guardan"
  );
});

for (const { method, name, path } of [
  { method: "POST", name: "Crear publicación", path: "/posts" },
  { method: "PATCH", name: "Actualizar parcialmente", path: "/posts/1" },
]) {
  test(`${method} con timeout no ofrece reintento`, async ({ page }) => {
    await setScenario(page, "timeout", method, path);
    await page.goto("/");
    const form = page.getByRole("form", { name });
    if (method === "PATCH") {
      await form.getByLabel("ID de publicación", { exact: true }).fill("1");
      await form.getByLabel("Modificar título").check();
    } else {
      await form.getByLabel("ID de usuario", { exact: true }).fill("2");
      await form.getByLabel("Contenido", { exact: true }).fill("Contenido");
    }
    await form.getByLabel("Título", { exact: true }).fill("Título");
    const pending = waitForApi(page, method, path);
    await form.getByRole("button", { name }).click();
    const response = await pending;
    expect(response.status()).toBe(504);
    expect((await response.json()).retryable).toBe(false);
    const result = page.getByRole("region", { name: "Resultado de operación" });
    await expect(result.getByRole("alert")).toContainText("no respondió a tiempo");
    await expect(result.getByRole("button", { name: "Reintentar" })).toHaveCount(0);
  });
}

test("la consulta distingue un 404 de una falla del servicio", async ({ page }) => {
  await setScenario(page, "not_found", "GET", "/posts/1");
  await page.goto("/");
  await page.getByLabel("ID de publicación para consulta").fill("1");
  const pending = waitForApi(page, "GET", "/posts/1");
  await page.getByRole("button", { name: "Consultar publicación" }).click();
  const response = await pending;
  expect(response.status()).toBe(404);
  expect((await response.json()).category).toBe("not_found");
  const result = page.getByRole("region", { name: "Resultado de consulta" });
  await expect(result.getByRole("alert")).toContainText("No se encontró el recurso");
  await expect(result.getByRole("button", { name: "Reintentar" })).toHaveCount(0);
});

for (const width of [320, 1280]) {
  test(`el diseño contiene una tabla con texto largo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await setScenario(page, "long", "GET", "/posts");
    await page.goto("/");
    const table = page.getByRole("region", { name: "Tabla de publicaciones" });
    await expect(table).toBeVisible();
    await expect(table.getByRole("cell", { name: "L".repeat(300) })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await table.focus();
    await expect(table).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => table.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  });
}
