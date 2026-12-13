"use client";

import { ArrowLeftRight, Info, Users, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { useCopy } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { CHARACTERS, characterById, type CharacterId } from "@/lib/signs/characters";
import { SIGN_SIZES, type SignSide, type SignSize } from "@/lib/signs/prefs";
import type { BodyPose } from "@/lib/signs/types";
import { cn } from "@/lib/utils/cn";

import { signsCopy } from "./copy";
import { SignAvatar } from "./sign-avatar";
import { SignCaption, type SignCaptionData } from "./sign-caption";

const WIDTH: Readonly<Record<SignSize, string>> = {
  s: "w-40 tv:w-44 max-sm:w-32",
  m: "w-56 tv:w-60 max-sm:w-40",
  l: "w-72 tv:w-80 max-sm:w-56",
};

const toolButton = cn(
  "grid size-8 place-items-center rounded-full text-caption font-bold text-text-secondary outline-none tv:size-9",
  "transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-standard)",
  "hover:bg-white/12 hover:text-text-primary active:[transform:scale(0.94)]",
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-aura-1",
  "data-[focused=true]:bg-white data-[focused=true]:text-black",
  "aria-pressed:bg-aura-1/24 aria-pressed:text-text-primary aria-pressed:inset-ring aria-pressed:inset-ring-aura-1/70",
  "[&_svg]:size-4",
);

export interface SignInterpreterProps {
  character: CharacterId;
  sample: () => BodyPose;
  caption: SignCaptionData | null;
  size: SignSize;
  side: SignSide;
  /** Muestra la fila de ajustes (en el player, cuando se ven los controles). */
  tools: boolean;
  onSize: (size: SignSize) => void;
  onSide: (side: SignSide) => void;
  onCharacter: (character: CharacterId) => void;
  onClose: () => void;
  /** Aviso o panel debajo del personaje (sin subtítulos, fuentes de audio, estado). */
  children?: ReactNode;
  className?: string;
}

/**
 * El recuadro del intérprete, como el de la tele: el personaje señando en una esquina, la
 * palabra en curso debajo y el aviso de borrador a mano. Se puede achicar, agrandar, pasar
 * de lado y cambiar de personaje. Sin sombras: vidrio y un anillo fino.
 */
export function SignInterpreter({
  character,
  sample,
  caption,
  size,
  side,
  tools,
  onSize,
  onSide,
  onCharacter,
  onClose,
  children,
  className,
}: SignInterpreterProps) {
  const t = useCopy(signsCopy);
  const [note, setNote] = useState(false);
  const current = characterById(character);
  const other = CHARACTERS.find((candidate) => candidate.id !== character) ?? current;
  return (
    <section
      aria-label={t.interpreter}
      data-sign-interpreter
      data-size={size}
      data-side={side}
      className={cn(
        "glass-strong pointer-events-auto flex flex-col rounded-xl p-2 text-text-primary",
        WIDTH[size],
        className,
      )}
    >
      <div className="relative overflow-hidden rounded-lg bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--aura-2)_34%,#141428),#0b0b14_75%)] inset-ring inset-ring-white/10">
        <SignAvatar
          character={character}
          sample={sample}
          label={t.avatarLabel(current.name)}
          className="aspect-[5/6] w-full"
        />
      </div>
      <SignCaption caption={caption} compact className="mt-2 px-1" />
      {children && <div className="mt-1 flex flex-col gap-2 px-1 pb-1">{children}</div>}
      {note && (
        <p role="note" className="mt-1 px-1 pb-1 text-[0.72rem] leading-snug text-text-secondary">
          {t.draftNote} {t.draftMore}
        </p>
      )}
      <div
        className={cn(
          "mt-1 flex flex-wrap items-center justify-center gap-0.5 transition-opacity duration-(--duration-base)",
          // En el celular los botones van arriba: abajo los taparían los controles del centro.
          "max-sm:order-first max-sm:mt-0 max-sm:mb-1",
          !tools && "pointer-events-none h-0 overflow-hidden opacity-0",
        )}
        aria-hidden={!tools}
      >
        {SIGN_SIZES.map((option) => (
          <FocusableButton
            key={option}
            focusKey={`signs:size-${option}`}
            remember={false}
            disabled={!tools}
            aria-label={`${t.size}: ${t.sizes[option]}`}
            aria-pressed={option === size}
            onClick={() => onSize(option)}
            className={toolButton}
          >
            {t.sizeShort[option]}
          </FocusableButton>
        ))}
        <FocusableButton
          focusKey="signs:side"
          remember={false}
          disabled={!tools}
          aria-label={side === "right" ? t.moveLeft : t.moveRight}
          onClick={() => onSide(side === "right" ? "left" : "right")}
          className={toolButton}
        >
          <ArrowLeftRight aria-hidden />
        </FocusableButton>
        <FocusableButton
          focusKey="signs:character"
          remember={false}
          disabled={!tools}
          aria-label={t.switchCharacter(other.name)}
          onClick={() => onCharacter(other.id)}
          className={toolButton}
        >
          <Users aria-hidden />
        </FocusableButton>
        <FocusableButton
          focusKey="signs:note"
          remember={false}
          disabled={!tools}
          aria-label={t.draftToggle}
          aria-pressed={note}
          onClick={() => setNote((value) => !value)}
          className={toolButton}
        >
          <Info aria-hidden />
        </FocusableButton>
        <FocusableButton
          focusKey="signs:close"
          remember={false}
          disabled={!tools}
          aria-label={t.close}
          onClick={onClose}
          className={toolButton}
        >
          <X aria-hidden />
        </FocusableButton>
      </div>
    </section>
  );
}
