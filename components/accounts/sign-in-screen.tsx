"use client";

import { Mail, Smartphone } from "lucide-react";
import { useState } from "react";

import { useCopy } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { SignInForm } from "./auth-forms";
import { AuthShell } from "./auth-shell";
import { TvActivation } from "./tv-activation";

const copy = defineCopy({
  es: {
    tvTitle: "Ingresá a Aura",
    tvText: "Activá esta TV con tu celular: sin tipear la contraseña con el control.",
    useEmail: "Usar email y contraseña",
    title: "Ingresá",
    text: "Tus perfiles, Mi Lista y lo que estás viendo, en todas tus pantallas.",
    orCode: "O sin contraseña",
    backToCode: "Volver al código",
  },
  en: {
    tvTitle: "Sign in to Aura",
    tvText: "Activate this TV with your phone: no typing your password with the remote.",
    useEmail: "Use email and password",
    title: "Sign in",
    text: "Your profiles, My List and what you're watching, on all your screens.",
    orCode: "Or without a password",
    backToCode: "Back to the code",
  },
});

/**
 * `/ingresar`. En TV manda el código + QR (tipear con el control es lento) y el email queda
 * como alternativa; en el resto, el formulario y, en desktop, el código al costado.
 */
export function SignInScreen() {
  const tier = useDeviceTier();
  const [useEmail, setUseEmail] = useState(false);
  const t = useCopy(copy);

  if (tier === "tv" && !useEmail) {
    return (
      <AuthShell title={t.tvTitle} description={t.tvText} wide>
        <TvActivation />
        <FocusableButton
          focusKey="sign-in:email"
          initialFocus
          onClick={() => setUseEmail(true)}
          className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "self-start")}
        >
          <Mail aria-hidden />
          {t.useEmail}
        </FocusableButton>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t.title}
      description={t.text}
      aside={
        tier === "desktop" ? (
          <div className="hidden w-full flex-col gap-3 lg:flex">
            <p className="flex items-center gap-2 text-caption font-semibold tracking-wide text-text-secondary uppercase">
              <Smartphone aria-hidden className="size-4" />
              {t.orCode}
            </p>
            <TvActivation />
          </div>
        ) : undefined
      }
    >
      <SignInForm />
      {tier === "tv" && (
        <FocusableButton
          focusKey="sign-in:code"
          onClick={() => setUseEmail(false)}
          className={buttonVariants({ variant: "ghost" })}
        >
          <Smartphone aria-hidden />
          {t.backToCode}
        </FocusableButton>
      )}
    </AuthShell>
  );
}
