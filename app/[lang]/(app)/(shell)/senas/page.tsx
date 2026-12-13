import { SignPlayground } from "@/components/signs/sign-playground";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Señas" },
  en: { title: "Signs" },
});

/**
 * Señas: un personaje seña lo que se escribe o se dice, con el alfabeto manual y un
 * vocabulario inicial. Las señas son un borrador sin revisar (docs/SIGNS.md).
 */
export default function SignsPage() {
  return <SignPlayground />;
}
