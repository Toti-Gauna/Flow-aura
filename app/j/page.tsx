import type { Metadata } from "next";
import { Suspense } from "react";

import { PhoneQueryRoute, PhoneScreenFallback } from "@/components/games/aura-flow/phone-screen";

export const metadata: Metadata = {
  title: "Entrar a una sala · Aura Flow",
};

/** Entrada manual del código; con `?code=` abre la sala (así entra la demo estática). */
export default function JoinPage() {
  return (
    <Suspense fallback={<PhoneScreenFallback />}>
      <PhoneQueryRoute />
    </Suspense>
  );
}
