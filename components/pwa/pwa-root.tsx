"use client";

import { Download, RefreshCw, WifiOff, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { useDeviceTier } from "@/lib/device";
import { defineCopy } from "@/lib/i18n/copy";
import { EARLY_INSTALL } from "@/lib/pwa/install-boot";
import { cn } from "@/lib/utils/cn";

const copy = defineCopy({
  es: {
    offline: "Sin conexión. Ves lo que ya estaba guardado en este dispositivo.",
    update: "Hay una versión nueva de Aura.",
    reload: "Actualizar",
    install: "Instalá Aura en este dispositivo: abre más rápido y funciona sin conexión.",
    installAction: "Instalar",
    later: "Ahora no",
    close: "Cerrar",
  },
  en: {
    offline: "You're offline. You're seeing what was already saved on this device.",
    update: "A new version of Aura is available.",
    reload: "Update",
    install: "Install Aura on this device: it opens faster and works offline.",
    installAction: "Install",
    later: "Not now",
    close: "Close",
  },
});

/** Ya se rechazó la invitación a instalar: no se vuelve a ofrecer en este navegador. */
const INSTALL_DISMISSED = "aura:pwa:install-dismissed";

/** El evento de Chromium para instalar la app con un botón propio. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribeOnline(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const isOnline = () => navigator.onLine;
const assumeOnline = () => true;

function installDismissed(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_DISMISSED) === "1";
  } catch {
    return false;
  }
}

/** URL del worker con la versión del deploy (otra versión, otra URL: el navegador actualiza). */
export function serviceWorkerUrl(base: string, version: string, trailingSlash: boolean): string {
  return `${base}/sw.js?v=${encodeURIComponent(version)}&s=${trailingSlash ? 1 : 0}`;
}

/**
 * La app como PWA (docs/PWA.md): registra el service worker en producción, avisa cuando no
 * hay conexión, ofrece actualizar cuando hay una versión nueva esperando e invita a instalar
 * (en los navegadores que lo permiten; nunca en la TV).
 */
export function PwaRoot() {
  const t = copy[useLocale()];
  const tv = useDeviceTier() === "tv";
  const online = useSyncExternalStore(subscribeOnline, isOnline, assumeOnline);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [install, setInstall] = useState<InstallPromptEvent | null>(null);
  // Recargar solo si la actualización la pidió quien usa la app (no en la primera visita,
  // cuando el worker recién instalado toma el control).
  const updating = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let active = true;
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    const url = serviceWorkerUrl(
      base,
      process.env.NEXT_PUBLIC_APP_VERSION ?? "dev",
      process.env.NEXT_PUBLIC_TRAILING_SLASH === "1",
    );
    const track = (registration: ServiceWorkerRegistration) => {
      const offer = () => {
        if (active && registration.waiting && navigator.serviceWorker.controller) {
          setWaiting(registration.waiting);
        }
      };
      offer();
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed") offer();
        });
      });
    };
    navigator.serviceWorker
      .register(url, { scope: `${base}/` })
      .then(track)
      .catch(() => undefined);
    const onControllerChange = () => {
      if (!updating.current) return;
      updating.current = false;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      if (!installDismissed()) setInstall(event as InstallPromptEvent);
    };
    const onInstalled = () => setInstall(null);
    // La invitación pudo llegar antes de que esto se montara (installBootScript).
    const early = (window as unknown as Record<string, InstallPromptEvent | undefined>)[
      EARLY_INSTALL
    ];
    if (early) queueMicrotask(() => onPrompt(early));
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const update = () => {
    if (!waiting) return;
    updating.current = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
    setWaiting(null);
  };

  const dismissInstall = () => {
    try {
      window.localStorage.setItem(INSTALL_DISMISSED, "1");
    } catch {
      // Sin almacenamiento, la invitación vuelve en la próxima visita.
    }
    setInstall(null);
  };

  const installNow = async () => {
    if (!install) return;
    const event = install;
    setInstall(null);
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "dismissed") dismissInstall();
  };

  const showInstall = install !== null && !tv && online;
  if (online && !waiting && !showInstall) return null;

  return (
    <div
      data-pwa-notices
      className={cn(
        "pointer-events-none fixed left-[max(var(--page-inset,1rem),1rem)] z-50 flex w-[min(26rem,calc(100vw-2rem))] flex-col gap-2",
        "bottom-[calc(6.25rem+env(safe-area-inset-bottom))] tv:bottom-(--safe-y) tv:left-(--safe-x) desktop:bottom-6",
      )}
    >
      {!online && (
        <Notice icon={<WifiOff aria-hidden className="size-5 text-amber-300" />}>
          <p role="status" className="text-body">
            {t.offline}
          </p>
        </Notice>
      )}
      {waiting && (
        <Notice icon={<RefreshCw aria-hidden className="size-5 text-aura-1" />}>
          <p role="status" className="text-body">
            {t.update}
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={update}>
              {t.reload}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setWaiting(null)}>
              {t.later}
            </Button>
          </div>
        </Notice>
      )}
      {showInstall && (
        <Notice
          icon={<Download aria-hidden className="size-5 text-aura-1" />}
          onClose={dismissInstall}
          closeLabel={t.close}
        >
          <p className="text-body">{t.install}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => void installNow()}>
              {t.installAction}
            </Button>
            <Button size="sm" variant="ghost" onClick={dismissInstall}>
              {t.later}
            </Button>
          </div>
        </Notice>
      )}
    </div>
  );
}

function Notice({
  icon,
  children,
  onClose,
  closeLabel,
}: {
  icon: ReactNode;
  children: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
}) {
  return (
    <div className="glass-strong pointer-events-auto flex animate-fade-up items-start gap-3 rounded-lg p-4">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">{children}</div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="-m-1 grid size-9 shrink-0 place-items-center rounded-full text-text-secondary transition-colors hover:bg-white/10 hover:text-text-primary"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
