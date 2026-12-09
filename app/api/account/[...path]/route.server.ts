import { connection } from "next/server";

import { handleAccountApi } from "@/lib/accounts/server/router";
import { getPrisma } from "@/lib/db/client";

/**
 * API de cuentas (solo en el build con servidor). Las reglas viven en
 * `lib/accounts/server/router.ts`; sin `DATABASE_URL`, responde que no está disponible y la
 * app usa las cuentas del navegador.
 */
async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  await connection();
  if (!process.env.DATABASE_URL) {
    return Response.json(
      { error: "unavailable", message: "Las cuentas necesitan DATABASE_URL en el servidor." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const { path } = await params;
  return handleAccountApi(request, path, { db: getPrisma() });
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
