import { GalleryScreen } from "@/components/games/aura-flow/gallery-screen";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Galería · Aura Flow",
    description: "Los dibujos que el equipo guardó en esta pantalla.",
  },
  en: {
    title: "Gallery · Aura Flow",
    description: "The drawings the team saved on this screen.",
  },
});

export default function AuraFlowGalleryPage() {
  return <GalleryScreen />;
}
