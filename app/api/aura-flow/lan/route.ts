import { networkInterfaces } from "node:os";

import { connection } from "next/server";

import { privateIPv4Addresses } from "@/lib/games/aura-flow/network";

/**
 * IPs de la red local de la máquina que corre el servidor de desarrollo. La TV la usa
 * para armar un QR al que los celulares puedan llegar cuando se abrió como localhost.
 * En producción no expone nada: la URL pública ya sirve.
 */
export async function GET() {
  await connection();
  const addresses =
    process.env.NODE_ENV === "production" ? [] : privateIPv4Addresses(networkInterfaces());
  return Response.json({ addresses }, { headers: { "Cache-Control": "no-store" } });
}
