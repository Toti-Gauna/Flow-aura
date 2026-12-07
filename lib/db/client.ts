import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "./generated/client";

/**
 * Cliente de Prisma compartido (driver adapter de pg). Solo servidor y scripts.
 * En desarrollo se guarda en globalThis para que el hot reload no abra conexiones nuevas.
 */
export function createPrismaClient(databaseUrl = process.env.DATABASE_URL): PrismaClient {
  if (!databaseUrl) {
    throw new Error(
      "Falta DATABASE_URL: la base de datos es opcional para `pnpm dev`, no para usar Prisma.",
    );
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  globalForPrisma.prisma ??= createPrismaClient();
  return globalForPrisma.prisma;
}

export type { PrismaClient } from "./generated/client";
