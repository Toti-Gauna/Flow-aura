"use client";

import { Lock, LogOut, ShieldCheck } from "lucide-react";
import { motion, useAnimationControls } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, NumberPad, PinDots as Dots, setFocus } from "@/components/tv";
import { buttonVariants, Dialog, DialogContent, useToast } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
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

/** Cuerpo de la puerta: se monta al abrir, así cada vez trae una cuenta nueva. */
function GateBody({ onPass }: { onPass: () => void }) {
  const { pinHash } = useParentalSettings();
  const usePin = pinHash !== null;
  const [challenge, setChallenge] = useState(() => parentalChallenge());
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const shake = useAnimationControls();
  const reduce = usePrefersReducedMotion();

  const submit = () => {
    const ok = usePin ? verifyPin(value) : value === challenge.answer;
    if (ok) return onPass();
    setError(usePin ? "PIN incorrecto. Probá de nuevo." : "Esa no es. Probá con esta otra cuenta.");
    setValue("");
    if (!usePin) setChallenge(parentalChallenge());
    if (!reduce) void shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.35 } });
  };

  return (
    <motion.div animate={shake} className="flex flex-col gap-5">
      <p className="text-center text-lead text-text-primary">
        {usePin ? "Ingresá el PIN de 4 dígitos" : challenge.question}
      </p>
      {usePin ? (
        <Dots length={4} filled={value.length} />
      ) : (
        <p
          aria-live="polite"
          className="mx-auto min-w-32 rounded-2xl bg-white/6 px-6 py-3 text-center font-display text-headline text-text-primary tabular-nums"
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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={title}
        description="Solo para adultos."
        className="max-w-sm tv:max-w-md"
      >
        <GateBody onPass={onPass} />
      </DialogContent>
    </Dialog>
  );
}

const LIMITS: readonly { value: KidsLimit; label: string; description: string }[] = [
  { value: "kids", label: "Solo infantiles", description: "Títulos pensados para chicos." },
  { value: "+13", label: "Hasta +13", description: "Suma películas y series familiares." },
];

/** Control parental: qué se ve en Kids, el PIN y la salida. */
export function ParentalSettings({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Control parental" className="tv:max-w-3xl">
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
  const [editingPin, setEditingPin] = useState(false);
  const [pin, setPinValue] = useState("");

  useEffect(() => {
    if (tv && !editingPin) void setFocus(`parental:limit:${settings.limit}`);
  }, [tv, editingPin, settings.limit]);

  if (editingPin) {
    return (
      <div className="flex flex-col gap-5">
        <p className="text-center text-lead text-text-primary">Elegí un PIN de 4 dígitos</p>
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
            toast({ title: "PIN guardado", tone: "success", duration: 3000 });
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="parental-limit" className="flex flex-col gap-3">
        <h3 id="parental-limit" className="text-body font-semibold text-text-primary">
          Qué se ve en Kids
        </h3>
        <div role="group" aria-labelledby="parental-limit" className="grid gap-2 sm:grid-cols-2">
          {LIMITS.map((limit) => (
            <FocusableButton
              key={limit.value}
              focusKey={`parental:limit:${limit.value}`}
              aria-pressed={settings.limit === limit.value}
              onClick={() => setKidsLimit(limit.value)}
              className="flex flex-col items-start gap-1 rounded-2xl border border-white/12 p-4 text-left transition-colors aria-pressed:border-aura-1 aria-pressed:bg-aura-1/15 data-[focused=true]:outline-2 data-[focused=true]:outline-aura-1"
            >
              <span className="text-body font-semibold text-text-primary">{limit.label}</span>
              <span className="text-caption text-text-secondary">{limit.description}</span>
            </FocusableButton>
          ))}
        </div>
      </section>
      <section aria-labelledby="parental-pin" className="flex flex-col gap-3">
        <h3 id="parental-pin" className="text-body font-semibold text-text-primary">
          PIN
        </h3>
        <p className="text-caption text-text-secondary">
          {settings.pinHash
            ? "Salir de Kids y cambiar esta configuración pide el PIN."
            : "Sin PIN, para salir de Kids se pide resolver una cuenta."}
        </p>
        <div className="flex flex-wrap gap-2">
          <FocusableButton
            focusKey="parental:pin"
            onClick={() => setEditingPin(true)}
            className={buttonVariants({ variant: "secondary" })}
          >
            <Lock aria-hidden />
            {settings.pinHash ? "Cambiar PIN" : "Crear PIN"}
          </FocusableButton>
          {settings.pinHash && (
            <FocusableButton
              focusKey="parental:pin:remove"
              onClick={() => {
                setPin(null);
                toast({ title: "PIN quitado", tone: "neutral", duration: 3000 });
              }}
              className={buttonVariants({ variant: "ghost" })}
            >
              Quitar PIN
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
          Salir de Kids
        </FocusableButton>
      </div>
    </div>
  );
}
