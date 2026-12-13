import { gameArts } from "@/components/games/hub/art";
import { GamesHub } from "@/components/games/hub/games-hub";
import { GAMES } from "@/lib/games/registry";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Aura · Juegos",
    description: "Juegos para toda la casa: con el celular, con el cuerpo, online o de a uno.",
  },
  en: {
    title: "Aura · Games",
    description: "Games for the whole house: with phones, with your body, online or solo.",
  },
});

/**
 * Aura es el hub de juegos: lista lo que hay en `lib/games/registry.ts`, por familia. La
 * gamificación ("Tu Aura": nivel, racha, logros) vive en `/cuenta/aura`.
 */
export default async function AuraGamesPage() {
  const featured = GAMES[0];
  if (!featured) return null;
  return <GamesHub locale={await getLocale()} featured={featured} arts={gameArts(GAMES)} />;
}
