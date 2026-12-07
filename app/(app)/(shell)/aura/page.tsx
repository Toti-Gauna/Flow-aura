import { Sparkles } from "lucide-react";
import type { Metadata } from "next";

import { SectionPlaceholder } from "@/components/navigation";

export const metadata: Metadata = { title: "Aura" };

export default function AuraPage() {
  return (
    <SectionPlaceholder
      title="Aura"
      icon={Sparkles}
      heading="Tu Aura se está encendiendo"
      description="Niveles, logros, misiones y el pase de temporada llegan muy pronto."
    />
  );
}
