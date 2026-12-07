import type { Metadata } from "next";

import { GalleryScreen } from "@/components/games/aura-flow/gallery-screen";

export const metadata: Metadata = {
  title: "Galería · Aura Flow",
  description: "Los dibujos que el equipo guardó en esta pantalla.",
};

export default function AuraFlowGalleryPage() {
  return <GalleryScreen />;
}
