import { existsSync } from "node:fs";

import { defineConfig } from "prisma/config";

// Prisma 7 no lee .env por su cuenta: se cargan los mismos archivos que usa Next.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Opcional: `prisma generate` funciona sin base. migrate y seed sí la necesitan.
  datasource: { url: process.env.DATABASE_URL },
});
