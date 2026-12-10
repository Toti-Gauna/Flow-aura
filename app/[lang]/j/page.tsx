import { Suspense } from "react";

import { PhoneQueryRoute, PhoneScreenFallback } from "@/components/games/aura-flow/phone-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Entrar a una sala · Aura Flow" },
  en: { title: "Join a room · Aura Flow" },
});

/** Entrada manual del código; con `?code=` abre la sala (así entra la demo estática). */
export default function JoinPage() {
  return (
    <Suspense fallback={<PhoneScreenFallback />}>
      <PhoneQueryRoute />
    </Suspense>
  );
}
