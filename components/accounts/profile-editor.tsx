"use client";

import { Hand, Lock, LockOpen, ScanFace, Trash2 } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton, NumberPad, PinDots, setFocus } from "@/components/tv";
import { buttonVariants, Dialog, DialogContent } from "@/components/ui";
import {
  AccountError,
  accountErrorMessage,
  AURA_PALETTES,
  AVATARS,
  createProfile,
  deleteProfile,
  fieldErrors,
  paletteColors,
  PROFILE_NAME_MAX,
  profileSchema,
  suggestedLook,
  unlockProfile,
  updateProfile,
  type AccountProfile,
  type AvatarId,
  type PaletteId,
} from "@/lib/accounts";
import { clearFace, clearSigns, useBiometrics } from "@/lib/biometrics/store";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { AVATAR_ICONS, ProfileAvatar } from "./profile-avatar";
import { TextField } from "./text-field";

// El registro de la cara y de las señas (y la cámara) se bajan recién al abrirlos.
const FaceEnroll = lazy(() =>
  import("@/components/biometrics/face-enroll").then((module) => ({ default: module.FaceEnroll })),
);
const SignEnroll = lazy(() =>
  import("@/components/biometrics/sign-unlock").then((module) => ({ default: module.SignEnroll })),
);

const choice = cn(
  "relative flex items-center justify-center rounded-2xl border-2 border-transparent transition-[border-color,transform,background-color] duration-(--duration-fast)",
  "hover:bg-white/10 aria-pressed:border-aura-1 aria-pressed:bg-white/10",
  "data-[focused=true]:[transform:scale(1.1)] data-[focused=true]:border-text-primary data-[focused=true]:shadow-glow-md",
);

/** Editor de un perfil de la cuenta (o uno nuevo, con `profile` en `null`). */
const copy = defineCopy({
  es: {
    edit: (name: string) => `Editar a ${name}`,
    newProfile: "Nuevo perfil",
    saved: "Perfil guardado",
    created: (name: string) => `Listo: ${name} ya tiene su perfil`,
    deleted: (name: string) => `Se borró el perfil de ${name}`,
    choosePin: (name: string) => `Elegí un PIN de 4 dígitos para ${name}`,
    thisProfile: "este perfil",
    cancel: "Cancelar",
    name: "Nombre",
    avatar: "Avatar",
    aura: "Aura",
    kids: "Perfil Kids",
    kidsHint: "Solo títulos para chicos; salir pide el control parental.",
    withPin: "Con PIN",
    withoutPin: "Sin PIN",
    pinSaved: "Se guarda con el perfil.",
    pinAsks: "Entrar pide el PIN.",
    anyone: "Cualquiera puede entrar.",
    changePin: "Cambiar PIN",
    setPin: "Poner PIN",
    remove: "Quitar",
    confirmDelete: "¿Seguro? Borrar perfil",
    delete: "Borrar perfil",
    saving: "Guardando…",
    save: "Guardar",
    create: "Crear perfil",
    quick: "Desbloqueo rápido en este dispositivo",
    quickText:
      "Entrá con tu cara o con una contraseña de señas en vez de escribir el PIN. Se guarda solo en este dispositivo, nunca se sube a la cuenta, y el PIN siempre funciona.",
    quickNeedsPin:
      "Hace falta un PIN: es la forma de entrar cuando la cámara no está o no te reconoce. Poné un PIN y guardá el perfil.",
    quickSaveFirst: "Guardá el perfil con su PIN nuevo para registrar tu cara o tus señas.",
    quickPinChange: "Al cambiar o quitar el PIN se borran la cara y las señas de este dispositivo.",
    face: "Rostro",
    signs: "Contraseña con señas",
    notEnrolled: "Sin registrar",
    enrolledOn: (date: string) => `Registrado el ${date}`,
    signsOf: (count: number, date: string) => `${count} señas · ${date}`,
    enroll: "Registrar",
    reenroll: "Volver a registrar",
    removeFace: "Quitar el rostro",
    removeSigns: "Quitar las señas",
    confirmPin: (name: string) => `Escribí el PIN de ${name} para continuar`,
    confirmPinText: "Solo quien sabe el PIN puede registrar otra forma de entrar.",
    wrongPin: "PIN incorrecto. Probá de nuevo.",
    faceRemoved: "Se quitó el rostro de este dispositivo.",
    signsRemoved: "Se quitaron las señas de este dispositivo.",
  },
  en: {
    edit: (name: string) => `Edit ${name}`,
    newProfile: "New profile",
    saved: "Profile saved",
    created: (name: string) => `Done: ${name} has a profile now`,
    deleted: (name: string) => `${name}'s profile was deleted`,
    choosePin: (name: string) => `Choose a 4-digit PIN for ${name}`,
    thisProfile: "this profile",
    cancel: "Cancel",
    name: "Name",
    avatar: "Avatar",
    aura: "Aura",
    kids: "Kids profile",
    kidsHint: "Only titles for children; leaving asks for parental controls.",
    withPin: "PIN protected",
    withoutPin: "No PIN",
    pinSaved: "Saved with the profile.",
    pinAsks: "Entering asks for the PIN.",
    anyone: "Anyone can enter.",
    changePin: "Change PIN",
    setPin: "Set PIN",
    remove: "Remove",
    confirmDelete: "Sure? Delete profile",
    delete: "Delete profile",
    saving: "Saving…",
    save: "Save",
    create: "Create profile",
    quick: "Quick unlock on this device",
    quickText:
      "Get in with your face or a hand-sign password instead of typing the PIN. It is stored only on this device, never uploaded to the account, and the PIN always works.",
    quickNeedsPin:
      "A PIN is required: it is the way in when the camera is missing or doesn't recognise you. Set a PIN and save the profile.",
    quickSaveFirst: "Save the profile with its new PIN to enroll your face or your signs.",
    quickPinChange: "Changing or removing the PIN deletes the face and signs from this device.",
    face: "Face",
    signs: "Sign password",
    notEnrolled: "Not enrolled",
    enrolledOn: (date: string) => `Enrolled on ${date}`,
    signsOf: (count: number, date: string) => `${count} signs · ${date}`,
    enroll: "Enroll",
    reenroll: "Enroll again",
    removeFace: "Remove face",
    removeSigns: "Remove signs",
    confirmPin: (name: string) => `Enter ${name}'s PIN to continue`,
    confirmPinText: "Only someone who knows the PIN can enroll another way in.",
    wrongPin: "Wrong PIN. Try again.",
    faceRemoved: "The face was removed from this device.",
    signsRemoved: "The signs were removed from this device.",
  },
});

export function ProfileEditor({
  open,
  onOpenChange,
  profile,
  count,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: AccountProfile | null;
  /** Cuántos perfiles tiene la cuenta (para sugerir un look y saber si se puede borrar). */
  count: number;
  onSaved?: (message: string) => void;
}) {
  const t = useCopy(copy);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={profile ? t.edit(profile.name) : t.newProfile}
        className="max-w-xl tv:max-w-4xl"
      >
        <EditorBody
          profile={profile}
          count={count}
          onDone={(message) => {
            onOpenChange(false);
            onSaved?.(message);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function EditorBody({
  profile,
  count,
  onDone,
}: {
  profile: AccountProfile | null;
  count: number;
  onDone: (message: string) => void;
}) {
  const tv = useDeviceTier() === "tv";
  const t = useCopy(copy);
  const locale = useLocale();
  const look = suggestedLook(count);
  const [name, setName] = useState(profile?.name ?? "");
  const [avatar, setAvatar] = useState<AvatarId>(profile?.avatar ?? look.avatar);
  const [palette, setPalette] = useState<PaletteId>(profile?.palette ?? look.palette);
  const [kids, setKids] = useState(profile?.kids ?? false);
  /** `undefined`: sin cambios. `null`: quitar. String: PIN nuevo. */
  const [pin, setPin] = useState<string | null | undefined>(undefined);
  const [editingPin, setEditingPin] = useState(false);
  const [draftPin, setDraftPin] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const hasPin = pin === undefined ? (profile?.locked ?? false) : pin !== null;
  /** Registro de la cara o de las señas en curso (antes pide el PIN). */
  const [enrolling, setEnrolling] = useState<"face" | "signs" | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (tv && !editingPin) void setFocus("editor:name");
  }, [tv, editingPin]);

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    const parsed = profileSchema.safeParse({ name, avatar, palette, kids, pin });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error, locale));
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      if (profile) await updateProfile(profile.id, parsed.data);
      else await createProfile(parsed.data);
      onDone(profile ? t.saved : t.created(parsed.data.name));
    } catch (error) {
      setErrors({ form: accountErrorMessage(error, locale) });
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!profile) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await deleteProfile(profile.id);
      onDone(t.deleted(profile.name));
    } catch (error) {
      setErrors({ form: accountErrorMessage(error, locale) });
      setBusy(false);
    }
  };

  if (enrolling && profile) {
    return (
      <QuickEnroll
        kind={enrolling}
        profile={profile}
        onClose={() => {
          setEnrolling(null);
          if (tv) void setFocus(`editor:quick:${enrolling}`);
        }}
      />
    );
  }

  if (editingPin) {
    return (
      <div className="flex flex-col gap-5">
        <p className="text-center text-lead text-text-primary">
          {t.choosePin(name || t.thisProfile)}
        </p>
        <PinDots length={4} filled={draftPin.length} />
        <NumberPad
          value={draftPin}
          onChange={setDraftPin}
          maxLength={4}
          focusPrefix="profile-pin"
          onSubmit={() => {
            if (draftPin.length !== 4) return;
            setPin(draftPin);
            setDraftPin("");
            setEditingPin(false);
          }}
        />
        <FocusableButton
          focusKey="profile-pin:cancel"
          onClick={() => {
            setDraftPin("");
            setEditingPin(false);
          }}
          className={buttonVariants({ variant: "ghost" })}
        >
          {t.cancel}
        </FocusableButton>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={save} className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <ProfileAvatar
          name={name || "?"}
          palette={paletteColors(palette)}
          avatar={avatar}
          className="size-20 text-headline tv:size-28"
        />
        <TextField
          label={t.name}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          maxLength={PROFILE_NAME_MAX}
          autoComplete="off"
          focusKey="editor:name"
          error={errors.name}
          className="flex-1"
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-caption font-semibold text-text-secondary">{t.avatar}</legend>
        <div className="grid grid-cols-8 gap-2" data-focus-row>
          {AVATARS.map((item) => {
            const Icon = AVATAR_ICONS[item.id];
            return (
              <FocusableButton
                key={item.id}
                focusKey={`editor:avatar:${item.id}`}
                aria-pressed={avatar === item.id}
                aria-label={item.label[locale]}
                onClick={() => setAvatar(item.id)}
                className={cn(choice, "aspect-square bg-white/5 tv:rounded-3xl")}
              >
                {Icon ? (
                  <Icon aria-hidden className="size-[55%] text-text-primary" strokeWidth={1.75} />
                ) : (
                  <span
                    aria-hidden
                    className="size-[55%] rounded-full"
                    style={{
                      backgroundImage: `radial-gradient(circle at 32% 28%, white, ${paletteColors(palette)[0]} 40%, ${paletteColors(palette)[2]})`,
                    }}
                  />
                )}
              </FocusableButton>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-caption font-semibold text-text-secondary">{t.aura}</legend>
        <div className="grid grid-cols-8 gap-2" data-focus-row>
          {AURA_PALETTES.map((item) => {
            const [a, b, c] = item.colors;
            return (
              <FocusableButton
                key={item.id}
                focusKey={`editor:palette:${item.id}`}
                aria-pressed={palette === item.id}
                aria-label={`${t.aura} ${item.label[locale]}`}
                onClick={() => setPalette(item.id)}
                className={cn(choice, "aspect-square rounded-full p-1")}
              >
                <span
                  aria-hidden
                  className="size-full rounded-full"
                  style={{ backgroundImage: `conic-gradient(from 210deg, ${a}, ${b}, ${c}, ${a})` }}
                />
              </FocusableButton>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <FocusableButton
          role="switch"
          aria-checked={kids}
          focusKey="editor:kids"
          onClick={() => setKids((value) => !value)}
          className="flex items-center justify-between gap-4 rounded-2xl bg-white/5 p-4 text-left transition-colors hover:bg-white/8 data-[focused=true]:bg-white/10 data-[focused=true]:shadow-glow-md"
        >
          <span className="flex flex-col">
            <span className="text-body font-semibold text-text-primary">{t.kids}</span>
            <span className="text-caption text-text-secondary">{t.kidsHint}</span>
          </span>
          <span
            aria-hidden
            className={cn(
              "relative h-7 w-12 shrink-0 rounded-full bg-white/14 transition-colors tv:h-9 tv:w-16",
              kids && "bg-aura",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 left-0.5 size-6 rounded-full bg-text-primary transition-[left] tv:size-8",
                kids && "left-[calc(100%-1.625rem)] tv:left-[calc(100%-2.125rem)]",
              )}
            />
          </span>
        </FocusableButton>

        <div className="flex flex-col justify-between gap-3 rounded-2xl bg-white/5 p-4">
          <span className="flex items-center gap-3">
            {hasPin ? (
              <Lock aria-hidden className="size-5 text-aura-1" />
            ) : (
              <LockOpen aria-hidden className="size-5 text-text-secondary" />
            )}
            <span className="flex flex-col">
              <span className="text-body font-semibold text-text-primary">
                {hasPin ? t.withPin : t.withoutPin}
              </span>
              <span className="text-caption text-text-secondary">
                {hasPin ? (pin ? t.pinSaved : t.pinAsks) : t.anyone}
              </span>
            </span>
          </span>
          <span className="flex gap-2">
            <FocusableButton
              focusKey="editor:pin"
              onClick={() => setEditingPin(true)}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {hasPin ? t.changePin : t.setPin}
            </FocusableButton>
            {hasPin && (
              <FocusableButton
                focusKey="editor:pin:remove"
                onClick={() => setPin(null)}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {t.remove}
              </FocusableButton>
            )}
          </span>
        </div>
      </div>

      {profile && (
        <QuickUnlockSection
          profileId={profile.id}
          // Solo con el PIN ya guardado: el registro lo pide para confirmar.
          state={
            !hasPin ? "no-pin" : pin !== undefined || !profile.locked ? "unsaved-pin" : "ready"
          }
          notice={notice}
          onNotice={setNotice}
          onEnroll={(kind) => {
            setNotice("");
            setEnrolling(kind);
          }}
        />
      )}

      {errors.form && (
        <p role="alert" className="text-caption text-danger">
          {errors.form}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {profile && count > 1 ? (
          <FocusableButton
            focusKey="editor:delete"
            disabled={busy}
            onClick={() => void remove()}
            className={buttonVariants({ variant: confirmDelete ? "danger" : "ghost" })}
          >
            <Trash2 aria-hidden />
            {confirmDelete ? t.confirmDelete : t.delete}
          </FocusableButton>
        ) : (
          <span />
        )}
        <FocusableButton
          type="submit"
          focusKey="editor:save"
          disabled={busy}
          className={buttonVariants({ variant: "primary" })}
        >
          {busy ? t.saving : profile ? t.save : t.create}
        </FocusableButton>
      </div>
    </form>
  );
}

/**
 * Desbloqueo rápido del perfil en este dispositivo (docs/BIOMETRICS.md): la cara y la
 * contraseña con señas. Solo encima de un PIN ya guardado; lo registrado vive en este
 * navegador y se aplica al instante (no espera a "Guardar").
 */
function QuickUnlockSection({
  profileId,
  state,
  notice,
  onNotice,
  onEnroll,
}: {
  profileId: string;
  state: "ready" | "no-pin" | "unsaved-pin";
  notice: string;
  onNotice: (message: string) => void;
  onEnroll: (kind: "face" | "signs") => void;
}) {
  const t = useCopy(copy);
  const locale = useLocale();
  const { face, signs } = useBiometrics(profileId);
  const ready = state === "ready";
  const date = (ms: number) =>
    new Intl.DateTimeFormat(locale === "en" ? "en" : "es-AR", { dateStyle: "medium" }).format(ms);

  const rows = [
    {
      kind: "face" as const,
      icon: ScanFace,
      title: t.face,
      enrolled: face !== undefined,
      detail: face ? t.enrolledOn(date(face.createdAt)) : t.notEnrolled,
      removeLabel: t.removeFace,
      remove: () => {
        clearFace(profileId);
        onNotice(t.faceRemoved);
      },
    },
    {
      kind: "signs" as const,
      icon: Hand,
      title: t.signs,
      enrolled: signs !== undefined,
      detail: signs ? t.signsOf(signs.length, date(signs.createdAt)) : t.notEnrolled,
      removeLabel: t.removeSigns,
      remove: () => {
        clearSigns(profileId);
        onNotice(t.signsRemoved);
      },
    },
  ];

  return (
    <section
      aria-labelledby="editor-quick-title"
      className="flex flex-col gap-3 rounded-2xl bg-white/5 p-4"
    >
      <div className="flex flex-col gap-1">
        <h3 id="editor-quick-title" className="text-body font-semibold text-text-primary">
          {t.quick}
        </h3>
        <p className="text-caption text-text-secondary">{t.quickText}</p>
      </div>

      {!ready && (
        <p className="rounded-xl bg-white/5 px-3 py-2 text-caption text-text-primary">
          {state === "no-pin" ? t.quickNeedsPin : t.quickSaveFirst}
          {(face || signs) && ` ${t.quickPinChange}`}
        </p>
      )}

      <ul className="grid gap-2 sm:grid-cols-2">
        {rows.map(({ kind, icon: Icon, title, enrolled, detail, removeLabel, remove }) => (
          <li
            key={kind}
            data-quick-unlock={kind}
            data-enrolled={enrolled}
            className="flex flex-col justify-between gap-3 rounded-xl bg-white/5 p-3"
          >
            <span className="flex items-center gap-3">
              <Icon
                aria-hidden
                className={cn(
                  "size-5 shrink-0",
                  enrolled ? "text-brand-teal" : "text-text-secondary",
                )}
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-body font-semibold text-text-primary">{title}</span>
                <span className="text-caption text-text-secondary">{detail}</span>
              </span>
            </span>
            <span className="flex flex-wrap gap-2">
              <FocusableButton
                focusKey={`editor:quick:${kind}`}
                disabled={!ready}
                onClick={() => onEnroll(kind)}
                aria-label={`${enrolled ? t.reenroll : t.enroll}: ${title}`}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {enrolled ? t.reenroll : t.enroll}
              </FocusableButton>
              {enrolled && (
                <FocusableButton
                  focusKey={`editor:quick:${kind}:remove`}
                  onClick={remove}
                  aria-label={removeLabel}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  {t.remove}
                </FocusableButton>
              )}
            </span>
          </li>
        ))}
      </ul>

      <p role="status" className="min-h-4 text-caption text-text-secondary empty:hidden">
        {notice}
      </p>
    </section>
  );
}

/** Registrar la cara o las señas: primero el PIN del perfil, después la captura. */
function QuickEnroll({
  kind,
  profile,
  onClose,
}: {
  kind: "face" | "signs";
  profile: AccountProfile;
  onClose: () => void;
}) {
  const t = useCopy(copy);
  const locale = useLocale();
  const [verified, setVerified] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // El teclado del PIN desaparece: el foco sigue en el panel del registro.
  useEffect(() => {
    if (verified) panelRef.current?.focus();
  }, [verified]);

  const submit = async (pin: string) => {
    if (pin.length !== 4 || busy) return;
    setBusy(true);
    try {
      await unlockProfile(profile.id, pin);
      setVerified(true);
    } catch (cause) {
      setError(
        cause instanceof AccountError && cause.code === "wrong-pin"
          ? t.wrongPin
          : accountErrorMessage(cause, locale),
      );
      setValue("");
    } finally {
      setBusy(false);
    }
  };

  if (!verified) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1 text-center">
          <p className="text-lead text-text-primary">{t.confirmPin(profile.name)}</p>
          <p className="text-caption text-text-secondary">{t.confirmPinText}</p>
        </div>
        <PinDots length={4} filled={value.length} />
        <p role="alert" className="min-h-5 text-center text-caption text-danger">
          {error}
        </p>
        <NumberPad
          value={value}
          onChange={(next) => {
            setValue(next);
            setError("");
            if (next.length === 4) void submit(next);
          }}
          onSubmit={() => void submit(value)}
          maxLength={4}
          focusPrefix="quick-pin"
        />
        <FocusableButton
          focusKey="quick-pin:cancel"
          onClick={onClose}
          className={buttonVariants({ variant: "ghost" })}
        >
          {t.cancel}
        </FocusableButton>
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      className="mx-auto w-full max-w-md outline-none focus-visible:shadow-none"
    >
      <Suspense
        fallback={<div aria-hidden className="sensor-ir aspect-[4/3] w-full rounded-2xl" />}
      >
        {kind === "face" ? (
          <FaceEnroll profileId={profile.id} onDone={onClose} onCancel={onClose} />
        ) : (
          <SignEnroll profileId={profile.id} onDone={onClose} onCancel={onClose} />
        )}
      </Suspense>
    </div>
  );
}
