"use client";

import { useEffect } from "react";

import { accountsBackend, ACCOUNTS_BACKEND } from "@/lib/accounts";
import { createAccountSync } from "@/lib/accounts/sync";

/**
 * Sincroniza los datos de los perfiles con la cuenta mientras la app está abierta (solo con
 * servidor: sin servidor, los datos ya viven en este navegador).
 */
export function AccountSync() {
  useEffect(() => {
    if (ACCOUNTS_BACKEND !== "server") return;
    const sync = createAccountSync({ backend: accountsBackend(), storage: window.localStorage });
    void sync.pull();
    return () => sync.stop();
  }, []);
  return null;
}
