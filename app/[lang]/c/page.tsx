import { Suspense } from "react";

import { ControllerFallback, ControllerScreen } from "@/components/games/sala/controller-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Control · Aura", description: "Tu celular es el control de los juegos de Aura." },
  en: { title: "Controller · Aura", description: "Your phone is the controller for Aura games." },
});

/** El celular como control de un juego de Aura: `/c?sala=CODE` (o el código a mano). */
export default function ControllerPage() {
  return (
    <Suspense fallback={<ControllerFallback />}>
      <ControllerScreen />
    </Suspense>
  );
}
