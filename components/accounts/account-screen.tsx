"use client";

import {
  Lock,
  LogOut,
  Monitor,
  Pencil,
  Plus,
  Smartphone,
  Tv,
  UserRound,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";

import { LanguageSwitch } from "@/components/i18n/language-switch";
import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { useRouter } from "@/components/i18n/navigation";
import { FocusableButton, FocusableLink } from "@/components/tv";
import { Badge, buttonVariants, EmptyState, ProgressBar, useToast } from "@/components/ui";
import {
  accountErrorMessage,
  accountsBackend,
  displayDeviceName,
  MAX_PROFILES,
  paletteColors,
  signOut,
  useAccount,
  type AccountProfile,
  type LinkedDevice,
} from "@/lib/accounts";
import { useDeviceTier } from "@/lib/device";
import { levelInfo } from "@/lib/gamification/levels";
import { useGamification } from "@/lib/gamification/store";
import { defineCopy } from "@/lib/i18n/copy";
import { dateFormat, formatNumber } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";
import { useActiveProfile } from "@/lib/profiles";
import { cn } from "@/lib/utils/cn";

import { ProfileAvatar } from "./profile-avatar";
import { ProfileEditor } from "./profile-editor";

const PLATFORM_ICONS = { tv: Tv, desktop: Monitor, mobile: Smartphone } as const;
const longDate = (locale: Locale, iso: string) =>
  dateFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

const copy = defineCopy({
  es: {
    levelOf: "Nivel de",
    level: "Nivel",
    levelProgress: "Avance del nivel",
    levelText: (xp: string, toNext: string, next: number) =>
      `${xp} XP, faltan ${toNext} para el nivel ${next}`,
    xpHint: "XP · mirando, jugando Aura Flow y cumpliendo misiones se suma XP.",
    seeAura: "Ver tu Aura",
    unlinked: (name: string) => `Se desvinculó ${name}`,
    loading: "Cargando…",
    noDevices:
      "Todavía no activaste ninguna TV. En la TV, elegí “Ingresar” y escribí acá el código que te muestra.",
    thisDevice: "Este dispositivo",
    activated: (date: string) => `Activada el ${date}`,
    lastSeen: (date: string) => ` · última vez el ${date}`,
    unlink: "Desvincular",
    unlinkLabel: (name: string) => `Desvincular ${name}`,
    signedOut: "No ingresaste",
    signedOutText:
      "Con una cuenta tenés hasta 6 perfiles, tu lista y tu progreso en todas tus pantallas.",
    signIn: "Ingresar",
    signUp: "Crear cuenta",
    hello: (name: string) => `Hola, ${name}`,
    signOut: "Cerrar sesión",
    profiles: "Perfiles",
    switchProfile: "Cambiar de perfil",
    withPin: "Con PIN",
    watching: "Mirando ahora",
    edit: "Editar",
    editLabel: (name: string) => `Editar a ${name}`,
    add: "Agregar perfil",
    devices: "Dispositivos",
    activate: "Activar una TV",
    language: "Idioma",
    deviceNote:
      "Demo sin servidor: la cuenta y sus datos viven en este navegador (con hash de la contraseña y los PIN).",
    serverNote: "Tus perfiles, Mi Lista, reacciones y progreso se sincronizan con tu cuenta.",
  },
  en: {
    levelOf: "Level of",
    level: "Level",
    levelProgress: "Level progress",
    levelText: (xp: string, toNext: string, next: number) =>
      `${xp} XP, ${toNext} to go for level ${next}`,
    xpHint: "XP · you earn XP by watching, playing Aura Flow and completing quests.",
    seeAura: "See your Aura",
    unlinked: (name: string) => `${name} was unlinked`,
    loading: "Loading…",
    noDevices:
      "You haven't activated a TV yet. On the TV, choose “Sign in” and type the code it shows here.",
    thisDevice: "This device",
    activated: (date: string) => `Activated on ${date}`,
    lastSeen: (date: string) => ` · last seen on ${date}`,
    unlink: "Unlink",
    unlinkLabel: (name: string) => `Unlink ${name}`,
    signedOut: "You're not signed in",
    signedOutText:
      "With an account you get up to 6 profiles, your list and your progress on all your screens.",
    signIn: "Sign in",
    signUp: "Create account",
    hello: (name: string) => `Hi, ${name}`,
    signOut: "Sign out",
    profiles: "Profiles",
    switchProfile: "Switch profile",
    withPin: "PIN protected",
    watching: "Watching now",
    edit: "Edit",
    editLabel: (name: string) => `Edit ${name}`,
    add: "Add profile",
    devices: "Devices",
    activate: "Activate a TV",
    language: "Language",
    deviceNote:
      "Serverless demo: the account and its data live in this browser (with hashed password and PINs).",
    serverNote: "Your profiles, My List, reactions and progress sync with your account.",
  },
});

function Section({
  title,
  icon: Icon,
  children,
  action,
}: {
  title: string;
  icon: typeof Users;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section
      className="glass flex flex-col gap-5 rounded-[1.75rem] p-5 sm:p-7 tv:p-9"
      data-focus-row
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 font-display text-title font-semibold">
          <Icon aria-hidden className="size-6 text-aura-1" />
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

/** Nivel y XP del perfil activo (los suma el motor de gamificación: mirar, jugar, misiones). */
function LevelCard({ name }: { name: string }) {
  const state = useGamification();
  const { level, tier, progress, toNext } = levelInfo(state.xp);
  const t = useCopy(copy);
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white/5 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body text-text-secondary">
          {t.levelOf} <strong className="text-text-primary">{name}</strong>
        </p>
        <p className="font-display text-headline font-semibold tabular-nums">
          {t.level} {level} · {tier.name[locale]}
        </p>
      </div>
      <ProgressBar
        value={progress * 100}
        label={t.levelProgress}
        valueText={t.levelText(
          formatNumber(locale, state.xp),
          formatNumber(locale, toNext),
          level + 1,
        )}
      />
      <p className="text-caption text-text-secondary">
        {formatNumber(locale, state.xp)} {t.xpHint}{" "}
        <FocusableLink
          focusKey="account:aura"
          href="/aura"
          className="text-text-primary underline underline-offset-2 data-[focused=true]:text-brand-teal"
        >
          {t.seeAura}
        </FocusableLink>
      </p>
    </div>
  );
}

function DeviceList() {
  const toast = useToast();
  const router = useRouter();
  const [devices, setDevices] = useState<LinkedDevice[] | null>(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const t = useCopy(copy);
  const locale = useLocale();

  useEffect(() => {
    let cancelled = false;
    accountsBackend()
      .devices()
      .then(
        (list) => {
          if (!cancelled) setDevices(list);
        },
        (cause: unknown) => {
          if (!cancelled) setError(accountErrorMessage(cause, locale));
        },
      );
    return () => {
      cancelled = true;
    };
  }, [round, locale]);

  const revoke = async (device: LinkedDevice) => {
    try {
      await accountsBackend().revokeDevice(device.id);
      toast({
        title: t.unlinked(displayDeviceName(device.name, locale)),
        tone: "neutral",
        duration: 3000,
      });
      if (device.current) {
        await signOut();
        router.push("/perfiles");
      } else setRound((value) => value + 1);
    } catch (cause) {
      toast({ title: accountErrorMessage(cause, locale), tone: "danger", duration: 4000 });
    }
  };

  if (error) return <p className="text-body text-text-secondary">{error}</p>;
  if (!devices) return <p className="text-body text-text-secondary">{t.loading}</p>;
  if (devices.length === 0) {
    return <p className="text-body text-text-secondary">{t.noDevices}</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-white/8">
      {devices.map((device) => {
        const Icon = PLATFORM_ICONS[device.platform];
        const name = displayDeviceName(device.name, locale);
        return (
          <li key={device.id} className="flex flex-wrap items-center gap-4 py-3">
            <Icon aria-hidden className="size-8 shrink-0 text-text-secondary" />
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="flex items-center gap-2 text-body font-semibold">
                {name}
                {device.current && (
                  <Badge variant="new" size="sm">
                    {t.thisDevice}
                  </Badge>
                )}
              </p>
              <p className="text-caption text-text-secondary">
                {t.activated(longDate(locale, device.approvedAt))}
                {device.lastSeenAt ? t.lastSeen(longDate(locale, device.lastSeenAt)) : ""}
              </p>
            </div>
            <FocusableButton
              focusKey={`account:device:${device.id}`}
              onClick={() => void revoke(device)}
              aria-label={t.unlinkLabel(name)}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {t.unlink}
            </FocusableButton>
          </li>
        );
      })}
    </ul>
  );
}

/** "Mi cuenta": perfiles, nivel, TVs vinculadas y cerrar sesión. */
export function AccountScreen() {
  const { status, snapshot } = useAccount();
  const active = useActiveProfile();
  const tier = useDeviceTier();
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<{ profile: AccountProfile | null } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const t = useCopy(copy);

  if (status === "loading" && !snapshot) {
    return <div aria-hidden className="h-64 animate-pulse rounded-[1.75rem] bg-white/5" />;
  }

  if (!snapshot) {
    return (
      <EmptyState
        icon={UserRound}
        title={t.signedOut}
        description={t.signedOutText}
        action={
          <>
            <FocusableLink
              href="/ingresar"
              focusKey="account:sign-in"
              initialFocus
              className={buttonVariants({ variant: "primary" })}
            >
              {t.signIn}
            </FocusableLink>
            <FocusableLink
              href="/crear-cuenta"
              focusKey="account:sign-up"
              className={buttonVariants({ variant: "secondary" })}
            >
              {t.signUp}
            </FocusableLink>
            <LanguageSwitch variant="pill" focusKey="account:language" />
          </>
        }
      />
    );
  }

  const { account, profiles } = snapshot;
  const accountActive = active?.ref.kind === "account" ? active : null;

  return (
    <div className="flex flex-col gap-6 tv:gap-8">
      <header className="flex flex-wrap items-center gap-4">
        {accountActive ? (
          <ProfileAvatar
            name={accountActive.name}
            palette={accountActive.palette}
            avatar={accountActive.avatar}
            className="size-16 text-title tv:size-20"
          />
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate font-display text-title font-semibold">{t.hello(account.name)}</p>
          <p className="truncate text-body text-text-secondary">{account.email}</p>
        </div>
        <FocusableButton
          focusKey="account:sign-out"
          disabled={leaving}
          onClick={async () => {
            setLeaving(true);
            await signOut();
            router.push("/perfiles");
          }}
          className={buttonVariants({ variant: "secondary" })}
        >
          <LogOut aria-hidden />
          {t.signOut}
        </FocusableButton>
        <LanguageSwitch variant="pill" focusKey="account:language" />
      </header>

      <div className="grid gap-6 lg:grid-cols-2 tv:grid-cols-2 tv:gap-8">
        <Section
          title={t.profiles}
          icon={Users}
          action={
            <FocusableLink
              href="/perfiles"
              focusKey="account:switch"
              initialFocus
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t.switchProfile}
            </FocusableLink>
          }
        >
          <ul className="flex flex-col gap-2">
            {profiles.map((profile) => (
              <li key={profile.id} className="flex items-center gap-4 rounded-2xl bg-white/4 p-3">
                <ProfileAvatar
                  name={profile.name}
                  palette={paletteColors(profile.palette)}
                  avatar={profile.avatar}
                  className="size-11"
                />
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="truncate text-body font-semibold">{profile.name}</span>
                  {profile.kids && (
                    <Badge variant="new" size="sm">
                      Kids
                    </Badge>
                  )}
                  {profile.locked && (
                    <Lock aria-label={t.withPin} className="size-4 shrink-0 text-text-secondary" />
                  )}
                  {accountActive?.id === profile.id && (
                    <span className="text-caption text-aura-1">{t.watching}</span>
                  )}
                </span>
                <FocusableButton
                  focusKey={`account:profile:${profile.id}`}
                  aria-label={t.editLabel(profile.name)}
                  onClick={() => setEditing({ profile })}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  <Pencil aria-hidden />
                  {t.edit}
                </FocusableButton>
              </li>
            ))}
          </ul>
          {profiles.length < MAX_PROFILES && (
            <FocusableButton
              focusKey="account:add-profile"
              onClick={() => setEditing({ profile: null })}
              className={cn(buttonVariants({ variant: "secondary" }), "self-start")}
            >
              <Plus aria-hidden />
              {t.add}
            </FocusableButton>
          )}
          {accountActive && <LevelCard name={accountActive.name} />}
        </Section>

        <Section
          title={t.devices}
          icon={Tv}
          action={
            tier !== "tv" ? (
              <FocusableLink
                href="/activar"
                focusKey="account:activate"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {t.activate}
              </FocusableLink>
            ) : undefined
          }
        >
          <DeviceList />
        </Section>
      </div>

      <p className="max-w-2xl text-caption text-text-secondary">
        {accountsBackend().kind === "device" ? t.deviceNote : t.serverNote}
      </p>

      <ProfileEditor
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        profile={editing?.profile ?? null}
        count={profiles.length}
        onSaved={(message) => toast({ title: message, tone: "success", duration: 3000 })}
      />
    </div>
  );
}
