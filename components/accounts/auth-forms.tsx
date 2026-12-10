"use client";

import { useState, type FormEvent } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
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
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { TextField } from "./text-field";
import { useNextPath, withNext } from "./use-next-path";

const copy = defineCopy({
  es: {
    email: "Email",
    password: "Contraseña",
    signingIn: "Ingresando…",
    signIn: "Ingresar",
    noAccount: "¿No tenés cuenta?",
    createFree: "Creá una gratis",
    name: "Tu nombre",
    passwordHint: (min: number) =>
      `Al menos ${min} caracteres. Una frase es más fácil de recordar.`,
    creating: "Creando la cuenta…",
    create: "Crear cuenta",
    haveAccount: "¿Ya tenés cuenta?",
    goSignIn: "Ingresá",
  },
  en: {
    email: "Email",
    password: "Password",
    signingIn: "Signing in…",
    signIn: "Sign in",
    noAccount: "Don't have an account?",
    createFree: "Create one for free",
    name: "Your name",
    passwordHint: (min: number) => `At least ${min} characters. A phrase is easier to remember.`,
    creating: "Creating your account…",
    create: "Create account",
    haveAccount: "Already have an account?",
    goSignIn: "Sign in",
  },
});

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
  const t = useCopy(copy);
  const locale = useLocale();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = signInSchema.safeParse({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error, locale));
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await signIn(parsed.data);
      router.push(next ?? "/perfiles");
    } catch (error) {
      setErrors({ form: accountErrorMessage(error, locale) });
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-busy={busy}>
      <TextField
        label={t.email}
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
        label={t.password}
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
        {busy ? t.signingIn : t.signIn}
      </FocusableButton>
      <p className="text-center text-body text-text-secondary">
        {t.noAccount}{" "}
        <FocusableLink
          href={withNext("/crear-cuenta", next)}
          focusKey="auth:switch"
          className="rounded font-semibold text-aura-1 underline-offset-4 hover:underline"
        >
          {t.createFree}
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
  const t = useCopy(copy);
  const locale = useLocale();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = signUpSchema.safeParse({
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error, locale));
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
      setErrors({ [field]: accountErrorMessage(error, locale) });
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-busy={busy}>
      <TextField
        label={t.name}
        name="name"
        autoComplete="given-name"
        required
        focusKey="auth:name"
        initialFocus
        error={errors.name}
      />
      <TextField
        label={t.email}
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
        label={t.password}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        required
        focusKey="auth:password"
        hint={t.passwordHint(PASSWORD_MIN)}
        error={errors.password}
      />
      <FormError message={errors.form ?? ""} />
      <FocusableButton
        type="submit"
        focusKey="auth:submit"
        disabled={busy}
        className={submitClasses()}
      >
        {busy ? t.creating : t.create}
      </FocusableButton>
      <p className="text-center text-body text-text-secondary">
        {t.haveAccount}{" "}
        <FocusableLink
          href={withNext("/ingresar", next)}
          focusKey="auth:switch"
          className="rounded font-semibold text-aura-1 underline-offset-4 hover:underline"
        >
          {t.goSignIn}
        </FocusableLink>
      </p>
    </form>
  );
}
