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
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { FocusableButton, FocusableLink } from "@/components/tv";
import { Badge, buttonVariants, EmptyState, ProgressBar, useToast } from "@/components/ui";
import {
  accountErrorMessage,
  accountsBackend,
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
import { useActiveProfile } from "@/lib/profiles";
import { cn } from "@/lib/utils/cn";

import { ProfileAvatar } from "./profile-avatar";
import { ProfileEditor } from "./profile-editor";

const PLATFORM_ICONS = { tv: Tv, desktop: Monitor, mobile: Smartphone } as const;
const dateFormat = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  year: "numeric",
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
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white/5 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body text-text-secondary">
          Nivel de <strong className="text-text-primary">{name}</strong>
        </p>
        <p className="font-display text-headline font-semibold tabular-nums">
          Nivel {level} · {tier.name}
        </p>
      </div>
      <ProgressBar
        value={progress * 100}
        label="Avance del nivel"
        valueText={`${state.xp} XP, faltan ${toNext} para el nivel ${level + 1}`}
      />
      <p className="text-caption text-text-secondary">
        {state.xp.toLocaleString("es-AR")} XP · mirando, jugando Aura Flow y cumpliendo misiones se
        suma XP.{" "}
        <FocusableLink
          focusKey="account:aura"
          href="/aura"
          className="text-text-primary underline underline-offset-2 data-[focused=true]:text-brand-teal"
        >
          Ver tu Aura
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

  useEffect(() => {
    let cancelled = false;
    accountsBackend()
      .devices()
      .then(
        (list) => {
          if (!cancelled) setDevices(list);
        },
        (cause: unknown) => {
          if (!cancelled) setError(accountErrorMessage(cause));
        },
      );
    return () => {
      cancelled = true;
    };
  }, [round]);

  const revoke = async (device: LinkedDevice) => {
    try {
      await accountsBackend().revokeDevice(device.id);
      toast({ title: `Se desvinculó ${device.name}`, tone: "neutral", duration: 3000 });
      if (device.current) {
        await signOut();
        router.push("/perfiles");
      } else setRound((value) => value + 1);
    } catch (cause) {
      toast({ title: accountErrorMessage(cause), tone: "danger", duration: 4000 });
    }
  };

  if (error) return <p className="text-body text-text-secondary">{error}</p>;
  if (!devices) return <p className="text-body text-text-secondary">Cargando…</p>;
  if (devices.length === 0) {
    return (
      <p className="text-body text-text-secondary">
        Todavía no activaste ninguna TV. En la TV, elegí &quot;Ingresar&quot; y escribí acá el
        código que te muestra.
      </p>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-white/8">
      {devices.map((device) => {
        const Icon = PLATFORM_ICONS[device.platform];
        return (
          <li key={device.id} className="flex flex-wrap items-center gap-4 py-3">
            <Icon aria-hidden className="size-8 shrink-0 text-text-secondary" />
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="flex items-center gap-2 text-body font-semibold">
                {device.name}
                {device.current && (
                  <Badge variant="new" size="sm">
                    Este dispositivo
                  </Badge>
                )}
              </p>
              <p className="text-caption text-text-secondary">
                Activada el {dateFormat.format(new Date(device.approvedAt))}
                {device.lastSeenAt
                  ? ` · última vez el ${dateFormat.format(new Date(device.lastSeenAt))}`
                  : ""}
              </p>
            </div>
            <FocusableButton
              focusKey={`account:device:${device.id}`}
              onClick={() => void revoke(device)}
              aria-label={`Desvincular ${device.name}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Desvincular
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

  if (status === "loading" && !snapshot) {
    return <div aria-hidden className="h-64 animate-pulse rounded-[1.75rem] bg-white/5" />;
  }

  if (!snapshot) {
    return (
      <EmptyState
        icon={UserRound}
        title="No ingresaste"
        description="Con una cuenta tenés hasta 6 perfiles, tu lista y tu progreso en todas tus pantallas."
        action={
          <>
            <FocusableLink
              href="/ingresar"
              focusKey="account:sign-in"
              initialFocus
              className={buttonVariants({ variant: "primary" })}
            >
              Ingresar
            </FocusableLink>
            <FocusableLink
              href="/crear-cuenta"
              focusKey="account:sign-up"
              className={buttonVariants({ variant: "secondary" })}
            >
              Crear cuenta
            </FocusableLink>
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
          <p className="truncate font-display text-title font-semibold">Hola, {account.name}</p>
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
          Cerrar sesión
        </FocusableButton>
      </header>

      <div className="grid gap-6 lg:grid-cols-2 tv:grid-cols-2 tv:gap-8">
        <Section
          title="Perfiles"
          icon={Users}
          action={
            <FocusableLink
              href="/perfiles"
              focusKey="account:switch"
              initialFocus
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Cambiar de perfil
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
                    <Lock aria-label="Con PIN" className="size-4 shrink-0 text-text-secondary" />
                  )}
                  {accountActive?.id === profile.id && (
                    <span className="text-caption text-aura-1">Mirando ahora</span>
                  )}
                </span>
                <FocusableButton
                  focusKey={`account:profile:${profile.id}`}
                  aria-label={`Editar a ${profile.name}`}
                  onClick={() => setEditing({ profile })}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  <Pencil aria-hidden />
                  Editar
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
              Agregar perfil
            </FocusableButton>
          )}
          {accountActive && <LevelCard name={accountActive.name} />}
        </Section>

        <Section
          title="Dispositivos"
          icon={Tv}
          action={
            tier !== "tv" ? (
              <FocusableLink
                href="/activar"
                focusKey="account:activate"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Activar una TV
              </FocusableLink>
            ) : undefined
          }
        >
          <DeviceList />
        </Section>
      </div>

      <p className="max-w-2xl text-caption text-text-secondary">
        {accountsBackend().kind === "device"
          ? "Demo sin servidor: la cuenta y sus datos viven en este navegador (con hash de la contraseña y los PIN)."
          : "Tus perfiles, Mi Lista, reacciones y progreso se sincronizan con tu cuenta."}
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
