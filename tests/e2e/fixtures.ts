import { test as base, type Browser, type BrowserContext, type Page } from "@playwright/test";

export * from "@playwright/test";

/** Cuánto se espera, como mucho, a que la app termine de activarse después de cargar. */
const HYDRATION_TIMEOUT = 20_000;

/**
 * Después de cada carga completa, espera la marca `data-hydrated` que la app pone cuando ya
 * responde a clics y teclas. Sin esto, en máquinas lentas un clic puede llegar antes de que
 * la página esté activa y perderse. Las páginas que no son de la app siguen de largo.
 */
async function waitForApp(page: Page): Promise<void> {
  await page
    .waitForFunction(() => document.documentElement.dataset.hydrated === "true", null, {
      timeout: HYDRATION_TIMEOUT,
    })
    .catch(() => undefined);
}

function armPage(page: Page): Page {
  const goto = page.goto.bind(page);
  const reload = page.reload.bind(page);
  page.goto = async (...args) => {
    const response = await goto(...args);
    await waitForApp(page);
    return response;
  };
  page.reload = async (...args) => {
    const response = await reload(...args);
    await waitForApp(page);
    return response;
  };
  return page;
}

function armContext(context: BrowserContext): BrowserContext {
  const newPage = context.newPage.bind(context);
  context.newPage = async () => armPage(await newPage());
  return context;
}

function armBrowser(browser: Browser): Browser {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => armContext(await newContext(...args));
  return browser;
}

/** `test` de Playwright con todas las páginas esperando a que la app esté activa. */
export const test = base.extend<object, { armedBrowser: void }>({
  armedBrowser: [
    async ({ browser }, run) => {
      armBrowser(browser);
      await run();
    },
    { scope: "worker", auto: true },
  ],
  context: async ({ context }, run) => {
    await run(armContext(context));
  },
});
