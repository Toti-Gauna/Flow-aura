"use client";

import { CheckCircle2, Monitor, Smartphone, Tv, XCircle } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

import { FocusableButton, FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import {
  accountErrorMessage,
  accountsBackend,
  AccountError,
  formatUserCode,
  normalizeUserCode,
  useAccount,
  type ActivationRequest,
} from "@/lib/accounts";
import { cn } from "@/lib/utils/cn";

import { activationPath } from "./activation-url";
import { TextField } from "./text-field";
import { withNext } from "./use-next-path";

const noop = () => () => {};
const PLATFORM_ICONS = { tv: Tv, desktop: Monitor, mobile: Smartphone } as const;

type Step =
  | { kind: "enter" }
  | { kind: "confirm"; request: ActivationRequest }
  | { kind: "done"; request: ActivationRequest; approved: boolean };

/**
 * `/activar`: quien tiene sesión aprueba el código que muestra la TV. Con `?codigo=` (el QR)
 * busca el pedido solo; sin sesión, manda a ingresar y vuelve acá.
 */
export function ActivateDevice() {
  const { status, snapshot } = useAccount();
  const fromUrl = useSyncExternalStore(
    noop,
    () => normalizeUserCode(new URLSearchParams(window.location.search).get("codigo") ?? ""),
    () => null,
  );
  const [step, setStep] = useState<Step>({ kind: "enter" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const autoLooked = useRef(false);
  const signedIn = snapshot !== null;

  const lookup = async (code: string) => {
    setBusy(true);
    setError("");
    try {
      setStep({ kind: "confirm", request: await accountsBackend().findActivation(code) });
    } catch (cause) {
      setError(accountErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  // Con el código del QR y sesión, se busca el pedido sin que haga falta tocar nada.
  useEffect(() => {
    if (!fromUrl || !signedIn || autoLooked.current || status !== "ready") return;
    autoLooked.current = true;
    void lookup(fromUrl);
  });

  const answer = async (request: ActivationRequest, approve: boolean) => {
    setBusy(true);
    setError("");
    try {
      await accountsBackend().answerActivation(request.userCode, approve);
      setStep({ kind: "done", request, approved: approve });
    } catch (cause) {
      setError(accountErrorMessage(cause));
      if (cause instanceof AccountError && cause.code === "expired-code") {
        setStep({ kind: "enter" });
      }
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = normalizeUserCode(String(new FormData(event.currentTarget).get("code") ?? ""));
    if (!code) {
      setError("El código tiene 8 letras, como en la TV (por ejemplo, BKTR-MZQW).");
      return;
    }
    void lookup(code);
  };

  if (status === "loading" && !snapshot) {
    return <p className="text-body text-text-secondary">Revisando tu sesión…</p>;
  }

  if (!signedIn) {
    const next = activationPath(fromUrl ?? undefined);
    return (
      <div className="flex flex-col gap-4">
        <p className="text-body text-text-secondary">
          Para activar la TV, ingresá con tu cuenta. Después volvés acá con el código.
        </p>
        <FocusableLink
          href={withNext("/ingresar", next)}
          focusKey="activate:sign-in"
          initialFocus
          className={buttonVariants({ variant: "primary", size: "lg", block: true })}
        >
          Ingresar
        </FocusableLink>
        <FocusableLink
          href={withNext("/crear-cuenta", next)}
          focusKey="activate:sign-up"
          className={buttonVariants({ variant: "secondary", size: "lg", block: true })}
        >
          Crear una cuenta
        </FocusableLink>
      </div>
    );
  }

  if (step.kind === "done") {
    const Icon = step.approved ? CheckCircle2 : XCircle;
    return (
      <div className="flex flex-col items-center gap-4 text-center" role="status">
        <Icon
          aria-hidden
          className={cn("size-16", step.approved ? "text-success" : "text-text-secondary")}
        />
        <p className="font-display text-title font-semibold">
          {step.approved ? "¡Listo! La TV ya entra con tu cuenta." : "Activación rechazada."}
        </p>
        <p className="text-body text-text-secondary">
          {step.approved
            ? `${step.request.deviceName} aparece en "Mi cuenta", donde la podés desvincular cuando quieras.`
            : "Nadie entró a tu cuenta. Si fuiste vos, pedí otro código en la TV."}
        </p>
        <FocusableLink
          href="/cuenta"
          focusKey="activate:account"
          initialFocus
          className={buttonVariants({ variant: "secondary" })}
        >
          Ir a Mi cuenta
        </FocusableLink>
      </div>
    );
  }

  if (step.kind === "confirm") {
    const Icon = PLATFORM_ICONS[step.request.platform];
    return (
      <div className="flex flex-col gap-5">
        <div className="glass flex items-center gap-4 rounded-2xl p-5">
          <Icon aria-hidden className="size-10 shrink-0 text-aura-1" />
          <div className="flex flex-col">
            <p className="text-lead font-semibold">{step.request.deviceName}</p>
            <p className="text-caption text-text-secondary">
              Código {formatUserCode(step.request.userCode)}
            </p>
          </div>
        </div>
        <p className="text-body text-text-secondary">
          ¿Activar este dispositivo con la cuenta{" "}
          <strong className="text-text-primary">{snapshot.account.email}</strong>? Va a poder ver
          tus perfiles.
        </p>
        <p role="alert" className="min-h-5 text-caption text-danger">
          {error}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <FocusableButton
            focusKey="activate:approve"
            initialFocus
            disabled={busy}
            onClick={() => void answer(step.request, true)}
            className={buttonVariants({ variant: "primary", size: "lg", block: true })}
          >
            Activar
          </FocusableButton>
          <FocusableButton
            focusKey="activate:deny"
            disabled={busy}
            onClick={() => void answer(step.request, false)}
            className={buttonVariants({ variant: "ghost", size: "lg", block: true })}
          >
            No fui yo
          </FocusableButton>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        label="Código de la TV"
        name="code"
        defaultValue={fromUrl ? formatUserCode(fromUrl) : ""}
        placeholder="BKTR-MZQW"
        autoComplete="one-time-code"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={12}
        focusKey="activate:code"
        initialFocus
        className="[&_input]:font-display [&_input]:text-title [&_input]:tracking-[0.2em] [&_input]:uppercase"
        error={error || undefined}
        hint="Son 8 letras. El guion es opcional."
      />
      <FocusableButton
        type="submit"
        focusKey="activate:submit"
        disabled={busy}
        className={buttonVariants({ variant: "primary", size: "lg", block: true })}
      >
        {busy ? "Buscando…" : "Continuar"}
      </FocusableButton>
    </form>
  );
}
