import { expect, test, type Page } from "@playwright/test";

/**
 * Garabato (dibujar y adivinar online) entre dos pestañas contra el servicio realtime: crear la
 * sala, entrar con la invitación, dibujar, que el trazo llegue, recargar sin perder el lugar y
 * adivinar.
 */
async function enter(page: Page, name: string, action: "Crear sala" | "Entrar") {
  const button = page.getByRole("button", { name: action });
  // El botón se habilita cuando la página hidrató y el cliente existe.
  await expect(button).toBeEnabled();
  await page.getByLabel("Tu nombre").fill(name);
  await button.click();
}

/** Cuenta los píxeles de la pizarra que ya no son papel. */
const inkedPixels = (page: Page) =>
  page.getByTestId("garabato-board").evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext("2d");
    if (!context) return 0;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let inked = 0;
    for (let index = 0; index < data.length; index += 4) {
      if ((data[index] ?? 255) < 128) inked += 1;
    }
    return inked;
  });

test("una partida de Garabato entre dos pestañas", async ({ context }) => {
  const ana = await context.newPage();
  await ana.goto("/games/garabato");
  await enter(ana, "Ana", "Crear sala");
  const code = (await ana.getByTestId("garabato-code").textContent())?.trim() ?? "";
  expect(code).toMatch(/^[A-Z]{4}$/);

  const beto = await context.newPage();
  await beto.goto(`/games/garabato?sala=${code}`);
  await enter(beto, "Beto", "Entrar");
  await expect(ana.getByText("Jugadores · 2/8")).toBeVisible();

  await ana.getByRole("button", { name: "Empezar" }).click();
  await expect(ana.getByText("Elegí qué dibujar")).toBeVisible();
  await expect(beto.getByText("Ana está eligiendo qué dibujar…")).toBeVisible();
  await ana.locator(".glass-strong").getByRole("button").first().click();
  const word = (await ana.getByTestId("garabato-word").textContent())?.trim() ?? "";
  expect(word.length).toBeGreaterThan(1);

  // Quien adivina ve la máscara, no la palabra.
  await expect(beto.getByTestId("garabato-mask")).toBeVisible();
  await expect(beto.getByTestId("garabato-word")).toHaveCount(0);

  const board = ana.getByTestId("garabato-board");
  const box = (await board.boundingBox())!;
  await ana.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
  await ana.mouse.down();
  for (let step = 0; step <= 20; step++) {
    await ana.mouse.move(
      box.x + box.width * (0.2 + (0.6 * step) / 20),
      box.y + box.height * (0.5 + 0.2 * Math.sin(step / 3)),
    );
  }
  await ana.mouse.up();
  await expect.poll(() => inkedPixels(beto)).toBeGreaterThan(200);

  await beto.getByPlaceholder("Escribí qué es…").fill("zapallo");
  await beto.keyboard.press("Enter");
  await expect(ana.getByText("zapallo")).toBeVisible();

  // Recargar no saca a nadie de la sala: vuelve el lugar y el dibujo.
  await beto.reload();
  await expect(beto.getByTestId("garabato-mask")).toBeVisible();
  await expect.poll(() => inkedPixels(beto)).toBeGreaterThan(200);

  await beto.getByPlaceholder("Escribí qué es…").fill(word);
  await beto.keyboard.press("Enter");
  await expect(ana.getByText("La palabra era")).toBeVisible();
  await expect(beto.getByText("La palabra era")).toBeVisible();
  await expect(ana.getByText("Beto adivinó")).toBeVisible();
});
