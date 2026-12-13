"use client";

import { Mic, MicOff, Pause, Play, Rabbit, Repeat, RotateCcw, Turtle } from "lucide-react";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { focusRing } from "@/components/ui/focus";
import { formatNumber } from "@/lib/i18n/format";
import { LOCALE_TAGS } from "@/lib/i18n/locales";
import { ALPHABET, DIGITS } from "@/lib/signs/alphabet";
import { CHARACTERS, characterById } from "@/lib/signs/characters";
import { LEXICON } from "@/lib/signs/lexicon";
import {
  EMPTY_PLAN,
  entryForSign,
  planEntries,
  planText,
  type SignPlan,
} from "@/lib/signs/planner";
import { setSignPrefs, useSignPrefs } from "@/lib/signs/prefs";
import type { SignCategory, SignDefinition } from "@/lib/signs/types";
import { cn } from "@/lib/utils/cn";

import { ListeningDot, SourceStatusLine } from "./audio-offer";
import { signsCopy } from "./copy";
import { SignAvatar } from "./sign-avatar";
import { captionFor, ReviewBadge, SignCaption } from "./sign-caption";
import { createMicrophoneSource, microphoneSupported } from "./sources/microphone";
import { useLiveSigns } from "./use-live-signs";
import { PLAYBACK_SPEEDS, useSignPlayback } from "./use-sign-playback";

const noSubscribe = () => () => {};

const CATEGORY_ORDER: readonly SignCategory[] = [
  "saludos",
  "cortesia",
  "respuestas",
  "personas",
  "familia",
  "sentimientos",
  "acciones",
  "cosas",
  "descripciones",
  "preguntas",
];

const tile = cn(
  "glass-flat relative grid min-h-12 place-items-center rounded-md px-2 font-display text-lead font-bold text-text-primary uppercase outline-none tv:min-h-14",
  "transition-[background-color,transform] duration-(--duration-fast) ease-(--ease-standard) hover:bg-white/12 active:scale-[0.96]",
  "aria-pressed:bg-aura-1/24 aria-pressed:inset-ring aria-pressed:inset-ring-aura-1/70",
  "data-[focused=true]:bg-white data-[focused=true]:text-black",
  focusRing,
);

const word = cn(
  "glass-flat inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-body font-semibold text-text-primary outline-none tv:min-h-13 tv:px-5",
  "transition-[background-color,transform] duration-(--duration-fast) ease-(--ease-standard) hover:bg-white/12 active:scale-[0.97]",
  "aria-pressed:bg-aura-1/24 aria-pressed:inset-ring aria-pressed:inset-ring-aura-1/70",
  "data-[focused=true]:bg-white data-[focused=true]:text-black",
  focusRing,
);

const iconButton = cn(
  buttonVariants({ variant: "secondary", size: "md" }),
  "size-12 px-0 data-[focused=true]:bg-white data-[focused=true]:text-black tv:size-14",
  "aria-pressed:bg-aura-1/24 aria-pressed:inset-ring aria-pressed:inset-ring-aura-1/70",
);

interface Shown {
  /** Qué botón quedó marcado (id de la seña) o `null` si es un texto libre. */
  id: string | null;
  plan: SignPlan;
}

export interface SignPlaygroundProps {
  /** Dentro de Kids va en un diálogo: sin el título de página. */
  embedded?: boolean;
}

/**
 * La página de Señas: un texto (o la voz) se pasa a señas, con controles de reproducción, el
 * alfabeto manual y el vocabulario para explorar, y el personaje a elección. Todo se maneja
 * con teclado, control remoto o tocando.
 */
export function SignPlayground({ embedded = false }: SignPlaygroundProps) {
  const t = useCopy(signsCopy);
  const locale = useLocale();
  const prefs = useSignPrefs();
  const [text, setText] = useState("");
  const [shown, setShown] = useState<Shown>({ id: null, plan: EMPTY_PLAN });
  const [speedIndex, setSpeedIndex] = useState(2);
  const [loop, setLoop] = useState(false);
  const [listening, setListening] = useState(false);
  const [asking, setAsking] = useState(false);
  const speed = PLAYBACK_SPEEDS[speedIndex]!;
  const playback = useSignPlayback(shown.plan, { speed, loop });
  const micSupported = useSyncExternalStore(noSubscribe, microphoneSupported, () => false);
  const source = useMemo(
    () => (listening ? createMicrophoneSource(LOCALE_TAGS[locale]) : null),
    [listening, locale],
  );
  const live = useLiveSigns(source);
  const micFailed = live.status.state === "error";
  if (micFailed && listening) setListening(false);
  const [micError, setMicError] = useState(live.status);
  if (micFailed && micError !== live.status) setMicError(live.status);

  const character = characterById(prefs.character);
  const item = playback.cursor.item >= 0 ? shown.plan.items[playback.cursor.item] : undefined;
  const caption = listening
    ? live.caption
    : item
      ? { ...captionFor(item, 0), letter: playback.cursor.letter }
      : null;

  const showSign = (sign: SignDefinition) => {
    setListening(false);
    setShown({ id: sign.id, plan: planEntries([entryForSign(sign)], { linger: 1.6 }) });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setListening(false);
    setShown({ id: null, plan: planText(text.trim() || t.sample, { linger: 0.5 }) });
  };

  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    signs: LEXICON.filter((sign) => sign.category === category),
  })).filter((group) => group.signs.length > 0);

  return (
    <div
      data-sign-playground
      className={cn(
        "mx-auto flex w-full max-w-6xl flex-col gap-6",
        !embedded && "px-(--page-inset) py-6 tv:px-0",
      )}
    >
      {!embedded && (
        <header className="flex flex-col gap-2">
          <p className="eyebrow text-aura-1">{t.title}</p>
          <h1 className="font-display text-headline font-bold text-balance">{t.lead}</h1>
          <p className="max-w-2xl text-body text-text-secondary">{t.leadText}</p>
        </header>
      )}

      <p
        role="note"
        data-sign-draft-note
        className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-warning/10 px-4 py-3 text-caption text-text-primary inset-ring inset-ring-warning/30"
      >
        <ReviewBadge reviewed={false} />
        <span>
          {t.draftNote} {t.draftMore}
        </span>
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] tv:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section
          aria-label={t.interpreter}
          data-focus-static
          className="glass flex flex-col gap-3 self-start rounded-xl p-4 lg:sticky lg:top-24"
        >
          <div className="overflow-hidden rounded-lg bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--aura-2)_34%,#141428),#0b0b14_75%)] inset-ring inset-ring-white/10">
            <SignAvatar
              character={prefs.character}
              sample={listening ? live.sample : playback.sample}
              label={t.avatarLabel(character.name)}
              className="mx-auto aspect-[5/6] w-full max-w-sm"
            />
          </div>
          <SignCaption caption={caption} placeholder={listening ? t.speakHint : t.waiting} />
          {shown.plan.omitted.length > 0 && !listening && (
            <p className="text-center text-caption text-text-secondary">
              {t.omitted(shown.plan.omitted.join(", "))}
            </p>
          )}

          <div role="group" aria-label={t.controls} className="flex flex-wrap justify-center gap-2">
            <FocusableButton
              focusKey="signs:play"
              aria-label={playback.playing ? t.pause : t.play}
              disabled={listening || shown.plan.items.length === 0}
              onClick={playback.playing ? playback.pause : playback.play}
              className={cn(iconButton, "bg-white text-black hover:bg-white/90")}
            >
              {playback.playing ? <Pause aria-hidden /> : <Play aria-hidden />}
            </FocusableButton>
            <FocusableButton
              focusKey="signs:restart"
              aria-label={t.restart}
              disabled={listening || shown.plan.items.length === 0}
              onClick={playback.restart}
              className={iconButton}
            >
              <RotateCcw aria-hidden />
            </FocusableButton>
            <FocusableButton
              focusKey="signs:slower"
              aria-label={t.slower}
              disabled={speedIndex === 0}
              onClick={() => setSpeedIndex((value) => Math.max(0, value - 1))}
              className={iconButton}
            >
              <Turtle aria-hidden />
            </FocusableButton>
            <span
              role="status"
              data-sign-speed={speed}
              aria-label={t.speed(`${formatNumber(locale, speed)}×`)}
              className="grid min-w-12 place-items-center text-body font-semibold text-text-secondary tabular-nums"
            >
              {formatNumber(locale, speed)}×
            </span>
            <FocusableButton
              focusKey="signs:faster"
              aria-label={t.faster}
              disabled={speedIndex === PLAYBACK_SPEEDS.length - 1}
              onClick={() =>
                setSpeedIndex((value) => Math.min(PLAYBACK_SPEEDS.length - 1, value + 1))
              }
              className={iconButton}
            >
              <Rabbit aria-hidden />
            </FocusableButton>
            <FocusableButton
              focusKey="signs:repeat"
              aria-label={t.repeat}
              aria-pressed={loop}
              onClick={() => setLoop((value) => !value)}
              className={iconButton}
            >
              <Repeat aria-hidden />
            </FocusableButton>
          </div>

          <div role="group" aria-label={t.character} className="grid grid-cols-2 gap-2">
            {CHARACTERS.map((option) => (
              <FocusableButton
                key={option.id}
                focusKey={`signs:character-${option.id}`}
                aria-pressed={option.id === prefs.character}
                title={option.description[locale]}
                onClick={() => setSignPrefs({ character: option.id })}
                className={cn(word, "justify-center")}
              >
                <span
                  aria-hidden
                  className="size-3 rounded-full"
                  style={{ backgroundColor: option.palette.body }}
                />
                {option.name}
              </FocusableButton>
            ))}
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-8">
          <form onSubmit={submit} data-focus-row className="flex flex-col gap-3">
            <label htmlFor="signs-text" className="section-title">
              {t.inputLabel}
            </label>
            <div className="flex flex-wrap gap-3">
              <input
                id="signs-text"
                type="text"
                value={text}
                maxLength={160}
                autoComplete="off"
                placeholder={t.placeholder}
                onChange={(event) => setText(event.target.value)}
                className={cn(
                  "glass-subtle min-h-12 min-w-0 flex-1 basis-64 rounded-full px-5 text-body text-text-primary placeholder:text-text-secondary/70",
                  focusRing,
                )}
              />
              <FocusableButton
                type="submit"
                focusKey="signs:show"
                initialFocus
                className={cn(
                  buttonVariants({ variant: "primary" }),
                  "data-[focused=true]:brightness-110",
                )}
              >
                <Play aria-hidden />
                {t.show}
              </FocusableButton>
            </div>
          </form>

          <section aria-labelledby="signs-speak" data-focus-row className="flex flex-col gap-3">
            <h2 id="signs-speak" className="section-title">
              {t.speak}
            </h2>
            {!micSupported ? (
              <p className="text-body text-text-secondary">{t.micUnsupported}</p>
            ) : listening ? (
              <div className="flex flex-wrap items-center gap-3">
                <FocusableButton
                  focusKey="signs:mic"
                  onClick={() => setListening(false)}
                  className={cn(
                    buttonVariants({ variant: "secondary" }),
                    "data-[focused=true]:bg-white data-[focused=true]:text-black",
                  )}
                >
                  <MicOff aria-hidden />
                  {t.micStop}
                </FocusableButton>
                <SourceStatusLine status={live.status} />
                {live.heard && (
                  <p className="min-w-0 basis-full truncate text-body text-text-secondary">
                    <ListeningDot active /> {t.heard}: «{live.heard}»
                  </p>
                )}
              </div>
            ) : asking ? (
              <div className="glass-flat flex flex-col gap-3 rounded-lg p-4">
                <p className="text-body text-text-secondary">{t.micExplain}</p>
                <div className="flex flex-wrap gap-3">
                  <FocusableButton
                    focusKey="signs:mic"
                    onClick={() => {
                      setAsking(false);
                      setMicError({ state: "idle" });
                      setListening(true);
                    }}
                    className={cn(
                      buttonVariants({ variant: "primary" }),
                      "data-[focused=true]:brightness-110",
                    )}
                  >
                    <Mic aria-hidden />
                    {t.micAllow}
                  </FocusableButton>
                  <FocusableButton
                    focusKey="signs:mic-cancel"
                    onClick={() => setAsking(false)}
                    className={cn(
                      buttonVariants({ variant: "ghost" }),
                      "data-[focused=true]:bg-white data-[focused=true]:text-black",
                    )}
                  >
                    {t.notNow}
                  </FocusableButton>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <FocusableButton
                  focusKey="signs:mic"
                  onClick={() => setAsking(true)}
                  className={cn(
                    buttonVariants({ variant: "secondary" }),
                    "data-[focused=true]:bg-white data-[focused=true]:text-black",
                  )}
                >
                  <Mic aria-hidden />
                  {t.speak}
                </FocusableButton>
                <p className="text-caption text-text-secondary">{t.speakHint}</p>
                {micError.state === "error" && <SourceStatusLine status={micError} />}
              </div>
            )}
          </section>

          <section aria-labelledby="signs-alphabet" className="flex flex-col gap-3">
            <div>
              <h2 id="signs-alphabet" className="section-title">
                {t.alphabet}
              </h2>
              <p className="text-caption text-text-secondary">
                {t.alphabetHint} {t.legend}
              </p>
            </div>
            <div
              data-focus-row
              className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-2"
            >
              {ALPHABET.map((sign) => (
                <FocusableButton
                  key={sign.id}
                  focusKey={`signs:${sign.id}`}
                  aria-label={t.letter(sign.gloss)}
                  aria-pressed={shown.id === sign.id}
                  onClick={() => showSign(sign)}
                  className={tile}
                >
                  {sign.gloss}
                </FocusableButton>
              ))}
            </div>
            <h3 className="text-body font-semibold text-text-secondary">{t.numbers}</h3>
            <div
              data-focus-row
              className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-2"
            >
              {DIGITS.map((sign) => (
                <FocusableButton
                  key={sign.id}
                  focusKey={`signs:${sign.id}`}
                  aria-label={t.number(sign.gloss)}
                  aria-pressed={shown.id === sign.id}
                  onClick={() => showSign(sign)}
                  className={tile}
                >
                  {sign.gloss}
                </FocusableButton>
              ))}
            </div>
          </section>

          <section aria-labelledby="signs-vocabulary" className="flex flex-col gap-4">
            <div>
              <h2 id="signs-vocabulary" className="section-title">
                {t.vocabulary}
              </h2>
              <p className="text-caption text-text-secondary">{t.vocabularyHint}</p>
            </div>
            {groups.map((group) => (
              <div key={group.category} data-focus-row className="flex flex-col gap-2">
                <h3 className="text-body font-semibold text-text-secondary">
                  {t.categories[group.category]}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {group.signs.map((sign) => (
                    <FocusableButton
                      key={sign.id}
                      focusKey={`signs:word-${sign.id}`}
                      aria-pressed={shown.id === sign.id}
                      title={locale === "es" ? sign.description : undefined}
                      onClick={() => showSign(sign)}
                      className={word}
                    >
                      {locale === "en" ? `${sign.gloss} · ${sign.english}` : sign.gloss}
                      <span
                        data-reviewed={sign.reviewed}
                        className={cn(
                          "size-2 rounded-full",
                          sign.reviewed ? "bg-success" : "inset-ring-2 inset-ring-warning",
                        )}
                      >
                        <span className="sr-only">{sign.reviewed ? t.reviewed : t.unreviewed}</span>
                      </span>
                    </FocusableButton>
                  ))}
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
