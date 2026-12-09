import type { Metadata } from "next";

import { SignUpForm } from "@/components/accounts/auth-forms";
import { AuthShell } from "@/components/accounts/auth-shell";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function SignUpPage() {
  return (
    <AuthShell
      title="Creá tu cuenta"
      description="Gratis y sin tarjeta. Hasta 6 perfiles, cada uno con su aura."
    >
      <SignUpForm />
    </AuthShell>
  );
}
