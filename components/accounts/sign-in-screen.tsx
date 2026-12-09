"use client";

import { Mail, Smartphone } from "lucide-react";
import { useState } from "react";

import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { SignInForm } from "./auth-forms";
import { AuthShell } from "./auth-shell";
import { TvActivation } from "./tv-activation";

/**
 * `/ingresar`. En TV manda el código + QR (tipear con el control es lento) y el email queda
 * como alternativa; en el resto, el formulario y, en desktop, el código al costado.
 */
export function SignInScreen() {
  const tier = useDeviceTier();
  const [useEmail, setUseEmail] = useState(false);

  if (tier === "tv" && !useEmail) {
    return (
      <AuthShell
        title="Ingresá a Flow Aura"
        description="Activá esta TV con tu celular: sin tipear la contraseña con el control."
        wide
      >
        <TvActivation />
        <FocusableButton
          focusKey="sign-in:email"
          initialFocus
          onClick={() => setUseEmail(true)}
          className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "self-start")}
        >
          <Mail aria-hidden />
          Usar email y contraseña
        </FocusableButton>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Ingresá"
      description="Tus perfiles, Mi Lista y lo que estás viendo, en todas tus pantallas."
      aside={
        tier === "desktop" ? (
          <div className="hidden w-full flex-col gap-3 lg:flex">
            <p className="flex items-center gap-2 text-caption font-semibold tracking-wide text-text-secondary uppercase">
              <Smartphone aria-hidden className="size-4" />O sin contraseña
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
          Volver al código
        </FocusableButton>
      )}
    </AuthShell>
  );
}
