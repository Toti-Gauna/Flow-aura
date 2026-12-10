import { manifestResponse } from "@/lib/pwa/manifest";

/** Manifest de la PWA en el build con servidor. */
export function GET(): Response {
  return manifestResponse();
}
