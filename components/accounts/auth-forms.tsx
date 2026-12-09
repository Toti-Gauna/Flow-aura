"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { FocusableButton, FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import {
  accountErrorMessage,
  AccountError,
  fieldErrors,
  PASSWORD_MIN,
  signIn,
  signInSchema,
  signUp,
  signUpSchema,
} from "@/lib/accounts";
import { cn } from "@/lib/utils/cn";

import { TextField } from "./text-field";
import { useNextPath, withNext } from "./use-next-path";

function FormError({ message }: { message: string }) {
  return (
    <p role="alert" className="min-h-5 text-caption text-danger">
      {message}
    </p>
  );
}

function submitClasses() {
  return cn(buttonVariants({ variant: "primary", size: "lg", block: true }), "tv:min-h-16");
}

/** Ingresar con email y contraseña. */
export function SignInForm({ initialFocus = true }: { initialFocus?: boolean }) {
  const router = useRouter();
  const next = useNextPath();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = signInSchema.safeParse({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await signIn(parsed.data);
      router.push(next ?? "/perfiles");
    } catch (error) {
      setErrors({ form: accountErrorMessage(error) });
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-busy={busy}>
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        focusKey="auth:email"
        initialFocus={initialFocus}
        error={errors.email}
      />
      <TextField
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        focusKey="auth:password"
        error={errors.password}
      />
      <FormError message={errors.form ?? ""} />
      <FocusableButton
        type="submit"
        focusKey="auth:submit"
        disabled={busy}
        className={submitClasses()}
      >
        {busy ? "Ingresando…" : "Ingresar"}
      </FocusableButton>
      <p className="text-center text-body text-text-secondary">
        ¿No tenés cuenta?{" "}
        <FocusableLink
          href={withNext("/crear-cuenta", next)}
          focusKey="auth:switch"
          className="rounded font-semibold text-aura-1 underline-offset-4 hover:underline"
        >
          Creá una gratis
        </FocusableLink>
      </p>
    </form>
  );
}

/** Crear una cuenta: nombre, email y contraseña. Arranca con un perfil con el nombre. */
export function SignUpForm() {
  const router = useRouter();
  const next = useNextPath();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = signUpSchema.safeParse({
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await signUp(parsed.data);
      router.push(next ?? "/perfiles");
    } catch (error) {
      const field =
        error instanceof AccountError && error.code === "email-taken" ? "email" : "form";
      setErrors({ [field]: accountErrorMessage(error) });
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-busy={busy}>
      <TextField
        label="Tu nombre"
        name="name"
        autoComplete="given-name"
        required
        focusKey="auth:name"
        initialFocus
        error={errors.name}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        focusKey="auth:email"
        error={errors.email}
      />
      <TextField
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        required
        focusKey="auth:password"
        hint={`Al menos ${PASSWORD_MIN} caracteres. Una frase es más fácil de recordar.`}
        error={errors.password}
      />
      <FormError message={errors.form ?? ""} />
      <FocusableButton
        type="submit"
        focusKey="auth:submit"
        disabled={busy}
        className={submitClasses()}
      >
        {busy ? "Creando la cuenta…" : "Crear cuenta"}
      </FocusableButton>
      <p className="text-center text-body text-text-secondary">
        ¿Ya tenés cuenta?{" "}
        <FocusableLink
          href={withNext("/ingresar", next)}
          focusKey="auth:switch"
          className="rounded font-semibold text-aura-1 underline-offset-4 hover:underline"
        >
          Ingresá
        </FocusableLink>
      </p>
    </form>
  );
}
