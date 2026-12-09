import { expect, test } from "@playwright/test";

/**
 * Watch Party (fase 10) entre dos pestañas: el anfitrión la abre desde la ficha, el invitado
 * se suma con el código y los dos se ven, reaccionan y, cuando el anfitrión sale, termina.
 * Los streams se cortan a propósito (como en el spec del player): la sala igual sincroniza.
 */
test("abrir una Watch Party, sumarse con el código y reaccionar", async ({ context }) => {
  await context.route(/\.(mpd|m3u8)(\?|$)/, (route) => route.abort());
  const host = await context.newPage();
  await host.goto("/title/distrito-neon");
  await host.getByRole("button", { name: "Ver Distrito Neón juntos en una Watch Party" }).click();
  await expect(host).toHaveURL(/\/watch\/distrito-neon\/?\?.*party=\d{6}&anfitrion=1/);
  const code = new URL(host.url()).searchParams.get("party") ?? "";
  const hostStatus = host.getByRole("status").filter({ hasText: code });
  await expect(hostStatus).toContainText("1 persona");
  await expect(host.getByText("Invitá a mirar juntos")).toBeVisible();

  const guest = await context.newPage();
  await guest.goto("/party");
  await expect(guest.getByRole("heading", { name: "Sumate a una Watch Party" })).toBeVisible();
  // El teclado físico escribe en el código (una vez que la página hidrató).
  const typed = guest.getByRole("group", { name: /^Código:/ });
  await expect(async () => {
    await guest.keyboard.press("Backspace");
    await guest.keyboard.press(code[0] ?? "");
    await expect(typed).toHaveAccessibleName(`Código: ${code[0]}`, { timeout: 500 });
  }).toPass();
  await guest.keyboard.type(code.slice(1));
  await expect(typed).toHaveAccessibleName(`Código: ${code.split("").join(" ")}`);
  await guest.keyboard.press("Enter");
  await expect(guest).toHaveURL(new RegExp(`/watch/distrito-neon/?\\?.*party=${code}`));
  expect(guest.url()).not.toContain("anfitrion");

  await expect(hostStatus).toContainText("2 personas");
  await expect(guest.getByRole("status").filter({ hasText: code })).toContainText("2 personas");

  await guest.getByRole("button", { name: "Reaccionar: Fuego" }).click();
  await expect(host.locator('[data-reaction="fuego"]').first()).toBeAttached();

  // El anfitrión sale del player: la sala termina para el invitado.
  await host.keyboard.press("Escape");
  await expect(guest.getByRole("alertdialog")).toContainText("La Watch Party terminó");
  await guest.getByRole("button", { name: "Seguir mirando" }).click();
  await expect(guest.getByRole("alertdialog")).toHaveCount(0);
});

test("un código que no existe avisa en /party", async ({ page }) => {
  await page.goto("/party?code=999999");
  await expect(page.getByText(/No encontramos esa sala/)).toBeVisible({ timeout: 15_000 });
});
