"use client";

import { ArrowRight, Mail, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import { useCopy } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { FocusableButton, FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import { useAccount } from "@/lib/accounts";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { SignInForm } from "./auth-forms";
import { AuthShell } from "./auth-shell";
import { TvActivation } from "./tv-activation";
import { useNextPath } from "./use-next-path";

const copy = defineCopy({
  es: {
    tvTitle: "Ingresá a Aura",
    tvText: "Activá esta TV con tu celular: sin tipear la contraseña con el control.",
    useEmail: "Usar email y contraseña",
    title: "Ingresá",
    text: "Tus perfiles, Mi Lista y lo que estás viendo, en todas tus pantallas.",
    orCode: "O sin contraseña",
    backToCode: "Volver al código",
    more: "Otras formas de entrar",
    guest: "Seguir sin cuenta",
    about: "Conocé Flow Aura",
    entering: "Entrando a Flow Aura…",
  },
  en: {
    tvTitle: "Sign in to Aura",
    tvText: "Activate this TV with your phone: no typing your password with the remote.",
    useEmail: "Use email and password",
    title: "Sign in",
    text: "Your profiles, My List and what you're watching, on all your screens.",
    orCode: "Or without a password",
    backToCode: "Back to the code",
    more: "Other ways in",
    guest: "Continue without an account",
    about: "Discover Flow Aura",
    entering: "Entering Flow Aura…",
  },
});

/**
 * Debajo de la tarjeta: entrar sin cuenta (los perfiles demo del dispositivo, como siempre) y
 * la presentación del producto.
 */
function EntryLinks() {
  const t = useCopy(copy);
  return (
    <nav aria-label={t.more} className="flex flex-wrap items-center justify-center gap-3">
      <FocusableLink
        href="/perfiles"
        focusKey="sign-in:guest"
        className={buttonVariants({ variant: "secondary" })}
      >
        {t.guest}
        <ArrowRight aria-hidden />
      </FocusableLink>
      <FocusableLink
        href="/conoce"
        focusKey="sign-in:about"
        className={buttonVariants({ variant: "ghost" })}
      >
        {t.about}
      </FocusableLink>
    </nav>
  );
}

/**
 * `/`: lo primero que se ve. Sin sesión, la pantalla de ingreso; con una cuenta abierta,
 * sigue a elegir perfil. Se decide en el navegador (las cuentas del sitio estático viven
 * ahí): el HTML que llega es el del ingreso y, si había una sesión, se reemplaza al hidratar.
 * Solo esta ruta hace de puerta: `/home`, `/perfiles` y el resto siguen abiertos sin cuenta.
 */
export function EntryScreen() {
  const router = useRouter();
  const { snapshot } = useAccount();
  const next = useNextPath();
  const t = useCopy(copy);
  const signedIn = snapshot !== null;

  useEffect(() => {
    if (signedIn) router.replace(next ?? "/perfiles");
  }, [signedIn, next, router]);

  if (signedIn) {
    return (
      <div className="grid min-h-dvh place-items-center px-(--page-inset)">
        <h1 role="status" className="text-body text-text-secondary">
          {t.entering}
        </h1>
      </div>
    );
  }
  return <SignInScreen />;
}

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
      <AuthShell title={t.tvTitle} description={t.tvText} wide footer={<EntryLinks />}>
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
      footer={<EntryLinks />}
      aside={
        tier === "desktop" ? (
          <div className="hidden w-full flex-col gap-3 lg:flex">
            <p className="flex items-center gap-2 px-2 eyebrow">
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
