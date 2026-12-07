import { Bookmark } from "lucide-react";
import type { Metadata } from "next";

import { SectionPlaceholder } from "@/components/navigation";

export const metadata: Metadata = { title: "Mi Lista" };

export default function MyListPage() {
  return (
    <SectionPlaceholder
      title="Mi Lista"
      icon={Bookmark}
      heading="Tu lista está vacía"
      description="Guardá películas y series para verlas cuando quieras."
    />
  );
}
