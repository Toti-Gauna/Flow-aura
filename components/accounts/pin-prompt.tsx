"use client";

import { Hand, KeyRound, ScanFace } from "lucide-react";
import { motion, useAnimationControls } from "motion/react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, NumberPad, PinDots } from "@/components/tv";
import {
  buttonVariants,
  Dialog,
  DialogContent,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { AccountError, accountErrorMessage, unlockProfile } from "@/lib/accounts";
import { useBiometrics } from "@/lib/biometrics/store";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";

// Recién se bajan cuando el perfil tiene algo registrado y se abre el diálogo: la pantalla de
// perfiles no carga el código de la cámara (ni, mucho menos, el modelo).
const FaceUnlock = lazy(() =>
  import("@/components/biometrics/face-unlock").then((module) => ({ default: module.FaceUnlock })),
);
const SignUnlock = lazy(() =>
  import("@/components/biometrics/sign-unlock").then((module) => ({ default: module.SignUnlock })),
);

const copy = defineCopy({
  es: {
    pinTitle: (name: string) => `PIN de ${name}`,
    unlockTitle: (name: string) => `Desbloquear a ${name}`,
    protected: "Este perfil está protegido.",
    chooseMethod: "Elegí cómo entrar. El PIN siempre funciona.",
    methods: "Cómo desbloquear",
    face: "Rostro",
    signs: "Señas",
    pin: "PIN",
    useFace: "Usar mi cara",
    useSigns: "Usar señas",
    usePin: "Usar el PIN",
    wrongPin: "PIN incorrecto. Probá de nuevo.",
  },
  en: {
    pinTitle: (name: string) => `${name}'s PIN`,
    unlockTitle: (name: string) => `Unlock ${name}`,
    protected: "This profile is protected.",
    chooseMethod: "Choose how to get in. The PIN always works.",
    methods: "How to unlock",
    face: "Face",
    signs: "Signs",
    pin: "PIN",
    useFace: "Use my face",
    useSigns: "Use signs",
    usePin: "Use the PIN",
    wrongPin: "Wrong PIN. Try again.",
  },
});

type Method = "face" | "signs" | "pin";

/**
 * Pide desbloquear un perfil antes de entrar. Ofrece los métodos registrados para ese perfil
 * en este dispositivo (docs/BIOMETRICS.md): la cara (el que se abre primero si está), las
 * señas y, siempre, el PIN, que se comprueba en el backend (con límite). Sin nada registrado
 * es el teclado del PIN de siempre.
 */
export function PinPrompt({
  profile,
  onOpenChange,
  onPass,
}: {
  profile: { id: string; name: string } | null;
  onOpenChange: (open: boolean) => void;
  onPass: () => void;
}) {
  const t = useCopy(copy);
  const biometrics = useBiometrics(profile?.id);
  const quick = biometrics.face !== undefined || biometrics.signs !== undefined;
  const title = profile ? (quick ? t.unlockTitle(profile.name) : t.pinTitle(profile.name)) : t.pin;
  return (
    <Dialog open={profile !== null} onOpenChange={onOpenChange}>
      <DialogContent
        title={title}
        description={quick ? t.chooseMethod : t.protected}
        className={quick ? "max-w-md tv:max-w-xl" : "max-w-sm tv:max-w-md"}
      >
        {profile && (
          // Otro perfil empieza de cero (método, PIN a medio escribir).
          <UnlockBody
            key={profile.id}
            profileId={profile.id}
            hasFace={biometrics.face !== undefined}
            hasSigns={biometrics.signs !== undefined}
            onPass={onPass}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function UnlockBody({
  profileId,
  hasFace,
  hasSigns,
  onPass,
}: {
  profileId: string;
  hasFace: boolean;
  hasSigns: boolean;
  onPass: () => void;
}) {
  const t = useCopy(copy);
  const tv = useDeviceTier() === "tv";
  // La cara primero si está; si no, las señas; si no, el PIN.
  const [chosen, setChosen] = useState<Method>(hasFace ? "face" : hasSigns ? "signs" : "pin");
  const rootRef = useRef<HTMLDivElement>(null);
  /** Cambio pedido desde un botón del panel ("Usar el PIN"): el foco va a la pestaña nueva. */
  const [moved, setMoved] = useState(0);
  const switchTo = (next: Method) => {
    setChosen(next);
    setMoved((value) => value + 1);
  };
  useEffect(() => {
    if (moved === 0 || tv) return;
    rootRef.current?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')?.focus();
  }, [moved, tv]);
  // Si el método elegido dejó de estar (se borró en otra pestaña), queda el PIN.
  const method: Method =
    (chosen === "face" && !hasFace) || (chosen === "signs" && !hasSigns) ? "pin" : chosen;

  if (!hasFace && !hasSigns) return <PinBody profileId={profileId} onPass={onPass} />;

  const usePin = (
    <FocusableButton
      focusKey="unlock:use-pin"
      onClick={() => switchTo("pin")}
      className={buttonVariants({ variant: "ghost", size: "sm" })}
    >
      <KeyRound aria-hidden />
      {t.usePin}
    </FocusableButton>
  );

  return (
    <Tabs
      ref={rootRef}
      value={method}
      defaultValue={method}
      onValueChange={(value) => setChosen(value as Method)}
      variant="pill"
      className="gap-5"
      data-unlock-method={method}
    >
      <TabsList aria-label={t.methods} className="self-center">
        {hasFace && (
          <TabsTrigger value="face">
            <span className="inline-flex items-center gap-1.5">
              <ScanFace aria-hidden />
              {t.face}
            </span>
          </TabsTrigger>
        )}
        {hasSigns && (
          <TabsTrigger value="signs">
            <span className="inline-flex items-center gap-1.5">
              <Hand aria-hidden />
              {t.signs}
            </span>
          </TabsTrigger>
        )}
        <TabsTrigger value="pin">
          <span className="inline-flex items-center gap-1.5">
            <KeyRound aria-hidden />
            {t.pin}
          </span>
        </TabsTrigger>
      </TabsList>

      {/* Radix solo monta el panel activo: la cámara se apaga al cambiar de método. */}
      {hasFace && (
        <TabsContent value="face" tabIndex={-1}>
          <Suspense fallback={<PanelFallback />}>
            <FaceUnlock profileId={profileId} onPass={onPass} onFallback={() => switchTo("pin")} />
          </Suspense>
        </TabsContent>
      )}
      {hasSigns && (
        <TabsContent value="signs" tabIndex={-1} className="flex flex-col gap-4">
          <Suspense fallback={<PanelFallback />}>
            <SignUnlock profileId={profileId} onPass={onPass} />
          </Suspense>
          {usePin}
        </TabsContent>
      )}
      <TabsContent value="pin" tabIndex={-1} className="flex flex-col gap-4">
        <PinBody profileId={profileId} onPass={onPass} />
        {/* Con el control remoto las pestañas no toman foco: estos botones sí. */}
        {tv && (
          <div className="flex justify-center gap-2">
            {hasFace && (
              <FocusableButton
                focusKey="unlock:use-face"
                onClick={() => switchTo("face")}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                <ScanFace aria-hidden />
                {t.useFace}
              </FocusableButton>
            )}
            {hasSigns && (
              <FocusableButton
                focusKey="unlock:use-signs"
                onClick={() => switchTo("signs")}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                <Hand aria-hidden />
                {t.useSigns}
              </FocusableButton>
            )}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}

/** Mientras baja el código del método: el hueco de la cámara, para que el diálogo no salte. */
function PanelFallback() {
  return <div aria-hidden className="sensor-ir aspect-[4/3] w-full rounded-2xl" />;
}

function PinBody({ profileId, onPass }: { profileId: string; onPass: () => void }) {
  const t = useCopy(copy);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const shake = useAnimationControls();
  const reduce = usePrefersReducedMotion();
  const locale = useLocale();

  const submit = async (pin: string) => {
    if (pin.length !== 4 || busy) return;
    setBusy(true);
    try {
      await unlockProfile(profileId, pin);
      onPass();
    } catch (cause) {
      setError(
        cause instanceof AccountError && cause.code === "wrong-pin"
          ? t.wrongPin
          : accountErrorMessage(cause, locale),
      );
      setValue("");
      setBusy(false);
      if (!reduce) void shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.35 } });
    }
  };

  return (
    <motion.div animate={shake} className="flex flex-col gap-5">
      <PinDots length={4} filled={value.length} />
      <p role="alert" className="min-h-5 text-center text-caption text-danger">
        {error}
      </p>
      <NumberPad
        value={value}
        onChange={(next) => {
          setValue(next);
          setError("");
          // Con el cuarto dígito se comprueba solo.
          if (next.length === 4) void submit(next);
        }}
        onSubmit={() => void submit(value)}
        maxLength={4}
        focusPrefix="pin"
      />
    </motion.div>
  );
}
