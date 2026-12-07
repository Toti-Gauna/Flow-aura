import { Search } from "lucide-react";
import type { Metadata } from "next";

import { SectionPlaceholder } from "@/components/navigation";

export const metadata: Metadata = { title: "Buscar" };

export default function SearchPage() {
  return (
    <SectionPlaceholder
      title="Buscar"
      icon={Search}
      heading="Muy pronto vas a poder buscar"
      description="Por título, género o elenco, con sugerencias mientras escribís."
    />
  );
}
