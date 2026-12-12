"use client";

import { Lock, LogOut, ShieldCheck } from "lucide-react";
import { motion, useAnimationControls } from "motion/react";
import { useEffect, useState } from "react";

import { useCopy } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, NumberPad, PinDots as Dots, setFocus } from "@/components/tv";
import { buttonVariants, Dialog, DialogContent, useToast } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import {
  isValidPin,
  parentalChallenge,
  setKidsLimit,
  setPin,
  useParentalSettings,
  verifyPin,
  type KidsLimit,
} from "@/lib/kids/parental";

import { useKidsExit } from "./use-exit-path";

const copy = defineCopy({
  es: {
    wrongPin: "PIN incorrecto. Probá de nuevo.",
    wrongAnswer: "Esa no es. Probá con esta otra cuenta.",
    enterPin: "Ingresá el PIN de 4 dígitos",
    question: (a: number, b: number) => `¿Cuánto es ${a} × ${b}?`,
    adultsOnly: "Solo para adultos.",
    title: "Control parental",
    choosePin: "Elegí un PIN de 4 dígitos",
    pinSaved: "PIN guardado",
    limitHeading: "Qué se ve en Kids",
    limits: {
      kids: { label: "Solo infantiles", description: "Títulos pensados para chicos." },
      "+13": { label: "Hasta +13", description: "Suma películas y series familiares." },
    },
    withPin: "Salir de Kids y cambiar esta configuración pide el PIN.",
    withoutPin: "Sin PIN, para salir de Kids se pide resolver una cuenta.",
    changePin: "Cambiar PIN",
    createPin: "Crear PIN",
    pinRemoved: "PIN quitado",
    removePin: "Quitar PIN",
    exit: "Salir de Kids",
  },
  en: {
    wrongPin: "Wrong PIN. Try again.",
    wrongAnswer: "Not quite. Try this other one.",
    enterPin: "Enter the 4-digit PIN",
    question: (a: number, b: number) => `What is ${a} × ${b}?`,
    adultsOnly: "Grown-ups only.",
    title: "Parental controls",
    choosePin: "Choose a 4-digit PIN",
    pinSaved: "PIN saved",
    limitHeading: "What Kids shows",
    limits: {
      kids: { label: "Kids only", description: "Titles made for children." },
      "+13": { label: "Up to 13+", description: "Adds family movies and series." },
    },
    withPin: "Leaving Kids and changing these settings asks for the PIN.",
    withoutPin: "Without a PIN, leaving Kids asks for a quick sum.",
    changePin: "Change PIN",
    createPin: "Create PIN",
    pinRemoved: "PIN removed",
    removePin: "Remove PIN",
    exit: "Exit Kids",
  },
});

/** Cuerpo de la puerta: se monta al abrir, así cada vez trae una cuenta nueva. */
function GateBody({ onPass }: { onPass: () => void }) {
  const { pinHash } = useParentalSettings();
  const usePin = pinHash !== null;
  const [challenge, setChallenge] = useState(() => parentalChallenge());
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const shake = useAnimationControls();
  const reduce = usePrefersReducedMotion();
  const t = useCopy(copy);

  const submit = () => {
    const ok = usePin ? verifyPin(value) : value === challenge.answer;
    if (ok) return onPass();
    setError(usePin ? t.wrongPin : t.wrongAnswer);
    setValue("");
    if (!usePin) setChallenge(parentalChallenge());
    if (!reduce) void shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.35 } });
  };

  return (
    <motion.div animate={shake} className="flex flex-col gap-5">
      <p className="text-center text-lead text-text-primary">
        {usePin ? t.enterPin : t.question(challenge.a, challenge.b)}
      </p>
      {usePin ? (
        <Dots length={4} filled={value.length} />
      ) : (
        <p
          aria-live="polite"
          className="mx-auto min-w-32 rounded-lg bg-black/25 px-6 py-3 text-center font-display text-headline text-text-primary tabular-nums inset-ring inset-ring-white/14"
        >
          {value || " "}
        </p>
      )}
      <p role="alert" className="min-h-5 text-center text-caption text-danger">
        {error}
      </p>
      <NumberPad
        value={value}
        onChange={(next) => {
          setValue(next);
          setError("");
        }}
        onSubmit={submit}
        maxLength={usePin ? 4 : 3}
        focusPrefix="gate"
      />
    </motion.div>
  );
}

/**
 * Puerta para adultos: pide el PIN si hay uno, o una cuenta si no. Protege la salida de Kids
 * y el control parental.
 */
export function ParentalGate({
  open,
  onOpenChange,
  onPass,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPass: () => void;
  title: string;
}) {
  const t = useCopy(copy);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={t.adultsOnly} className="max-w-sm tv:max-w-md">
        <GateBody onPass={onPass} />
      </DialogContent>
    </Dialog>
  );
}

const LIMITS: readonly KidsLimit[] = ["kids", "+13"];

/** Control parental: qué se ve en Kids, el PIN y la salida. */
export function ParentalSettings({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useCopy(copy);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t.title} className="tv:max-w-3xl">
        <SettingsBody />
      </DialogContent>
    </Dialog>
  );
}

function SettingsBody() {
  const settings = useParentalSettings();
  const router = useRouter();
  const exit = useKidsExit();
  const toast = useToast();
  const tv = useDeviceTier() === "tv";
  const t = useCopy(copy);
  const [editingPin, setEditingPin] = useState(false);
  const [pin, setPinValue] = useState("");

  useEffect(() => {
    if (tv && !editingPin) void setFocus(`parental:limit:${settings.limit}`);
  }, [tv, editingPin, settings.limit]);

  if (editingPin) {
    return (
      <div className="flex flex-col gap-5">
        <p className="text-center text-lead text-text-primary">{t.choosePin}</p>
        <Dots length={4} filled={pin.length} />
        <NumberPad
          value={pin}
          onChange={setPinValue}
          maxLength={4}
          focusPrefix="new-pin"
          onSubmit={() => {
            if (!isValidPin(pin)) return;
            setPin(pin);
            setEditingPin(false);
            setPinValue("");
            toast({ title: t.pinSaved, tone: "success", duration: 3000 });
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="parental-limit" className="flex flex-col gap-3">
        <h3 id="parental-limit" className="text-body font-semibold text-text-primary">
          {t.limitHeading}
        </h3>
        <div role="group" aria-labelledby="parental-limit" className="grid gap-2 sm:grid-cols-2">
          {LIMITS.map((limit) => (
            <FocusableButton
              key={limit}
              focusKey={`parental:limit:${limit}`}
              aria-pressed={settings.limit === limit}
              onClick={() => setKidsLimit(limit)}
              className="glass-flat flex flex-col items-start gap-1 rounded-lg p-4 text-left transition-[background-color,box-shadow] aria-pressed:bg-aura-1/16 aria-pressed:inset-ring aria-pressed:inset-ring-aura-1/70 data-[focused=true]:outline-2 data-[focused=true]:outline-aura-1"
            >
              <span className="text-body font-semibold text-text-primary">
                {t.limits[limit].label}
              </span>
              <span className="text-caption text-text-secondary">
                {t.limits[limit].description}
              </span>
            </FocusableButton>
          ))}
        </div>
      </section>
      <section aria-labelledby="parental-pin" className="flex flex-col gap-3">
        <h3 id="parental-pin" className="text-body font-semibold text-text-primary">
          PIN
        </h3>
        <p className="text-caption text-text-secondary">
          {settings.pinHash ? t.withPin : t.withoutPin}
        </p>
        <div className="flex flex-wrap gap-2">
          <FocusableButton
            focusKey="parental:pin"
            onClick={() => setEditingPin(true)}
            className={buttonVariants({ variant: "secondary" })}
          >
            <Lock aria-hidden />
            {settings.pinHash ? t.changePin : t.createPin}
          </FocusableButton>
          {settings.pinHash && (
            <FocusableButton
              focusKey="parental:pin:remove"
              onClick={() => {
                setPin(null);
                toast({ title: t.pinRemoved, tone: "neutral", duration: 3000 });
              }}
              className={buttonVariants({ variant: "ghost" })}
            >
              {t.removePin}
            </FocusableButton>
          )}
        </div>
      </section>
      <div className="flex flex-wrap justify-between gap-3 border-t border-white/10 pt-5">
        <p className="flex items-center gap-2 text-caption text-text-secondary">
          <ShieldCheck aria-hidden className="size-4 text-success" />
          {exit.storage}
        </p>
        <FocusableButton
          focusKey="parental:exit"
          onClick={() => router.push(exit.path)}
          className={buttonVariants({ variant: "secondary" })}
        >
          <LogOut aria-hidden />
          {t.exit}
        </FocusableButton>
      </div>
    </div>
  );
}
