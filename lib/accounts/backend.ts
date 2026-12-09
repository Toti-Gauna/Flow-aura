import type {
  AccountSnapshot,
  AccountsBackendKind,
  ActivationPoll,
  ActivationRequest,
  ActivationTicket,
  DevicePlatform,
  LinkedDevice,
  ProfileInput,
  SyncedEntries,
} from "./types";
import type { SignInInput, SignUpInput } from "./validation";

/**
 * Operaciones de cuentas. Hay dos implementaciones con el mismo contrato: `device`
 * (localStorage, la demo estática sin servidor) y `server` (la API de `/api/account`, con
 * Postgres). Los errores se lanzan como `AccountError`.
 */
export interface AccountsBackend {
  readonly kind: AccountsBackendKind;
  /** Sesión actual (`null`: sin sesión). */
  session(): Promise<AccountSnapshot | null>;
  signUp(input: SignUpInput): Promise<AccountSnapshot>;
  signIn(input: SignInInput): Promise<AccountSnapshot>;
  signOut(): Promise<void>;

  createProfile(input: ProfileInput): Promise<AccountSnapshot>;
  updateProfile(id: string, input: ProfileInput): Promise<AccountSnapshot>;
  deleteProfile(id: string): Promise<AccountSnapshot>;
  /** Comprueba el PIN de un perfil (lanza `wrong-pin`). */
  unlockProfile(id: string, pin: string): Promise<void>;

  /** La TV pide un código. */
  startActivation(platform: DevicePlatform, name: string): Promise<ActivationTicket>;
  /** La TV pregunta si ya lo aprobaron; si sí, queda con sesión. */
  pollActivation(deviceCode: string): Promise<ActivationPoll>;
  /** El celular (con sesión) busca el pedido del código que tipeó. */
  findActivation(userCode: string): Promise<ActivationRequest>;
  answerActivation(userCode: string, approve: boolean): Promise<void>;
  devices(): Promise<LinkedDevice[]>;
  revokeDevice(id: string): Promise<void>;

  /** Datos sincronizados de la cuenta (`"account"`) o de un perfil (su id). */
  pullState(scope: string): Promise<SyncedEntries>;
  /** `keepalive`: al cerrar la pestaña (el envío sobrevive a la página, hasta 64 KB). */
  pushState(
    scope: string,
    entries: SyncedEntries,
    options?: { keepalive?: boolean },
  ): Promise<void>;
}
