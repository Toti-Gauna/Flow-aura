import { defineConfig } from "vitest/config";

/**
 * Tests contra Postgres (`pnpm test:db`): la API de cuentas con una base real. Necesitan
 * DATABASE_URL con las migraciones aplicadas; en CI corren en el job de la base.
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
