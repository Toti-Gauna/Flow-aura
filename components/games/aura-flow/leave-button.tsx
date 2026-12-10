"use client";

import { useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import type { AuraFlowClient } from "@/lib/games/aura-flow/client/session";
import { defineCopy } from "@/lib/i18n/copy";

const copy = defineCopy({
  es: { leave: "Salir de la sala", confirm: "Confirmar salida", stay: "Quedarme", exit: "Salir" },
  en: { leave: "Leave the room", confirm: "Confirm leaving", stay: "Stay", exit: "Leave" },
});

/** Salir pide confirmación: es definitivo (el lugar en la sala se libera). */
export function LeaveButton({ client }: { client: AuraFlowClient }) {
  const [confirming, setConfirming] = useState(false);
  const t = copy[useLocale()];
  if (!confirming) {
    return (
      <Button variant="ghost" className="self-center" onClick={() => setConfirming(true)}>
        {t.leave}
      </Button>
    );
  }
  return (
    <div
      role="group"
      aria-label={t.confirm}
      className="flex animate-fade-up items-center justify-center gap-3"
    >
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        {t.stay}
      </Button>
      <Button variant="danger" onClick={() => client.leave()}>
        {t.exit}
      </Button>
    </div>
  );
}
