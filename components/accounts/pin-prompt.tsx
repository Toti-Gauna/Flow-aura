"use client";

import { motion, useAnimationControls } from "motion/react";
import { useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { NumberPad, PinDots } from "@/components/tv";
import { Dialog, DialogContent } from "@/components/ui";
import { AccountError, accountErrorMessage, unlockProfile } from "@/lib/accounts";

/** Pide el PIN de un perfil antes de entrar. Se comprueba en el backend (con límite). */
export function PinPrompt({
  profile,
  onOpenChange,
  onPass,
}: {
  profile: { id: string; name: string } | null;
  onOpenChange: (open: boolean) => void;
  onPass: () => void;
}) {
  const en = useLocale() === "en";
  const title = profile ? (en ? `${profile.name}'s PIN` : `PIN de ${profile.name}`) : "PIN";
  return (
    <Dialog open={profile !== null} onOpenChange={onOpenChange}>
      <DialogContent
        title={title}
        description={en ? "This profile is protected." : "Este perfil está protegido."}
        className="max-w-sm tv:max-w-md"
      >
        {profile && <PinBody profileId={profile.id} onPass={onPass} />}
      </DialogContent>
    </Dialog>
  );
}

function PinBody({ profileId, onPass }: { profileId: string; onPass: () => void }) {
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
          ? locale === "en"
            ? "Wrong PIN. Try again."
            : "PIN incorrecto. Probá de nuevo."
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
