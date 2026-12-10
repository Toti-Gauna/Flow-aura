import { ActivateDevice } from "@/components/accounts/activate-device";
import { AuthShell } from "@/components/accounts/auth-shell";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Activar una TV" },
  en: { title: "Activate a TV" },
});

export default async function ActivatePage() {
  const en = (await getLocale()) === "en";
  return (
    <AuthShell
      title={en ? "Activate your TV" : "Activá tu TV"}
      description={
        en
          ? "Enter the code shown on the TV so it signs in with your account."
          : "Escribí el código que muestra la TV para que entre con tu cuenta."
      }
    >
      <ActivateDevice />
    </AuthShell>
  );
}
