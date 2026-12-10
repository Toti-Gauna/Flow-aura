"use client";

import { Lock, LockOpen, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton, NumberPad, PinDots, setFocus } from "@/components/tv";
import { buttonVariants, Dialog, DialogContent } from "@/components/ui";
import {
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
  updateProfile,
  type AccountProfile,
  type AvatarId,
  type PaletteId,
} from "@/lib/accounts";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { AVATAR_ICONS, ProfileAvatar } from "./profile-avatar";
import { TextField } from "./text-field";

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
