import { Suspense } from "react";

import { PhoneRoute, PhoneScreenFallback } from "@/components/games/aura-flow/phone-screen";
import { localizedMetadata } from "@/lib/i18n/server";

// Los códigos de sala son efímeros: no tiene sentido indexarlos.
export const generateMetadata = localizedMetadata({
  es: { title: "Sala · Aura Flow", robots: { index: false, follow: false } },
  en: { title: "Room · Aura Flow", robots: { index: false, follow: false } },
});

/**
 * Entrada corta del QR. El código se lee en el cliente (`useParams`), así que la página
 * se prerenderiza con un estado de carga y el resto llega en el navegador.
 */
export default function JoinRoomPage() {
  return (
    <Suspense fallback={<PhoneScreenFallback />}>
      <PhoneRoute />
    </Suspense>
  );
}
