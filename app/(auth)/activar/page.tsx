import type { Metadata } from "next";

import { ActivateDevice } from "@/components/accounts/activate-device";
import { AuthShell } from "@/components/accounts/auth-shell";

export const metadata: Metadata = { title: "Activar una TV" };

export default function ActivatePage() {
  return (
    <AuthShell
      title="Activá tu TV"
      description="Escribí el código que muestra la TV para que entre con tu cuenta."
    >
      <ActivateDevice />
    </AuthShell>
  );
}
