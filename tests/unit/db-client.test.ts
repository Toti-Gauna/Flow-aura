// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createPrismaClient } from "@/lib/db/client";

describe("createPrismaClient", () => {
  it("sin DATABASE_URL explica qué falta en lugar de fallar al primer query", () => {
    expect(() => createPrismaClient("")).toThrow(/DATABASE_URL/);
  });

  it("crea el cliente sin conectarse todavía", async () => {
    const prisma = createPrismaClient("postgresql://usuario@localhost:1/nada");
    expect(typeof prisma.title.findMany).toBe("function");
    await prisma.$disconnect();
  });
});
