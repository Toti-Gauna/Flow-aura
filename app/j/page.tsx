import type { Metadata } from "next";

import { CodeEntry } from "@/components/games/aura-flow/code-entry";

export const metadata: Metadata = {
  title: "Entrar a una sala · Aura Flow",
};

export default function JoinPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <main id="main" className="flex w-full max-w-sm justify-center">
        <CodeEntry />
      </main>
    </div>
  );
}
