import type { Metadata } from "next";

import { EntryScreen } from "@/components/accounts/sign-in-screen";
import { defineCopy } from "@/lib/i18n/copy";
import { getLocale } from "@/lib/i18n/server";

const copy = defineCopy({
  es: { title: "Flow Aura · Ingresá" },
  en: { title: "Flow Aura · Sign in" },
});

export async function generateMetadata(): Promise<Metadata> {
  return { title: { absolute: copy[await getLocale()].title } };
}

/**
 * `/`: la entrada. Sin sesión muestra el ingreso; con sesión sigue a elegir perfil. La
 * decisión es del navegador (`EntryScreen`), así que el sitio estático exporta esta página
 * como cualquier otra. La presentación del producto vive en `/conoce`.
 */
export default function EntryPage() {
  return <EntryScreen />;
}
