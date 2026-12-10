import { SignUpForm } from "@/components/accounts/auth-forms";
import { AuthShell } from "@/components/accounts/auth-shell";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Crear cuenta" },
  en: { title: "Create account" },
});

export default async function SignUpPage() {
  const en = (await getLocale()) === "en";
  return (
    <AuthShell
      title={en ? "Create your account" : "Creá tu cuenta"}
      description={
        en
          ? "Free, no card needed. Up to 6 profiles, each with its own aura."
          : "Gratis y sin tarjeta. Hasta 6 perfiles, cada uno con su aura."
      }
    >
      <SignUpForm />
    </AuthShell>
  );
}
