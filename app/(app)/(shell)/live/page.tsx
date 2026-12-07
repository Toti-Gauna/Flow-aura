import { Radio } from "lucide-react";
import type { Metadata } from "next";

import { SectionPlaceholder } from "@/components/navigation";

export const metadata: Metadata = { title: "En vivo" };

export default function LivePage() {
  return (
    <SectionPlaceholder
      title="En vivo"
      icon={Radio}
      heading="La guía de canales llega muy pronto"
      description="Vas a poder ver qué está en vivo en cada canal y hacer zapping con el control."
    />
  );
}
