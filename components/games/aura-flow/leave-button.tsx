"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { AuraFlowClient } from "@/lib/games/aura-flow/client/session";

/** Salir pide confirmación: es definitivo (el lugar en la sala se libera). */
export function LeaveButton({ client }: { client: AuraFlowClient }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="ghost" className="self-center" onClick={() => setConfirming(true)}>
        Salir de la sala
      </Button>
    );
  }
  return (
    <div
      role="group"
      aria-label="Confirmar salida"
      className="flex animate-fade-up items-center justify-center gap-3"
    >
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Quedarme
      </Button>
      <Button variant="danger" onClick={() => client.leave()}>
        Salir
      </Button>
    </div>
  );
}
