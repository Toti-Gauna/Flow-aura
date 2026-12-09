import { ACCOUNTS_BACKEND } from "@/lib/accounts";
import { useActiveProfile } from "@/lib/profiles";

/**
 * Adónde lleva "Salir de Kids": con un perfil de una cuenta, a elegir perfil (el de un adulto
 * puede pedir su PIN); con los perfiles demo, a la Home como siempre.
 */
export function useKidsExit(): { path: string; storage: string } {
  const profile = useActiveProfile();
  const account = profile?.ref.kind === "account";
  return {
    path: account ? "/perfiles" : "/home",
    storage: !account
      ? "Se guarda en este dispositivo."
      : ACCOUNTS_BACKEND === "server"
        ? "Se guarda en tu cuenta y vale en todos tus dispositivos."
        : "Vale para todos los perfiles de tu cuenta.",
  };
}
