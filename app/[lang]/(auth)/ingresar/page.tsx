import { SignInScreen } from "@/components/accounts/sign-in-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Ingresar" },
  en: { title: "Sign in" },
});

export default function SignInPage() {
  return <SignInScreen />;
}
