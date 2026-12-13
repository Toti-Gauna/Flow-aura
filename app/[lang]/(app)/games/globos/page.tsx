import { GlobosScreen } from "@/components/games/globos/globos-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Globos",
    description: "Para los más chicos: reventá los globos con las manos. No se pierde nunca.",
  },
  en: {
    title: "Balloons",
    description: "For the little ones: pop the balloons with your hands. You can't lose.",
  },
});

/** Globos: juego con el sensor de movimiento. Todo pasa en el navegador. */
export default function GlobosPage() {
  return <GlobosScreen />;
}
