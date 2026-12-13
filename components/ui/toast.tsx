"use client";

import * as ToastPrimitive from "@radix-ui/react-toast";
import { CircleCheck, CircleX, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { duration } from "@/lib/motion/tokens";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

export type ToastTone = "neutral" | "success" | "danger";

export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** Acción opcional ("Deshacer"). `altText` explica cómo hacerlo sin el botón. */
  action?: { label: string; altText: string; onAction: () => void };
  /** ms visibles; por defecto 5 s. */
  duration?: number;
}

interface ToastEntry extends ToastOptions {
  id: number;
  open: boolean;
}

type ShowToast = (options: ToastOptions) => number;

const ToastContext = createContext<ShowToast | null>(null);

/** Devuelve `toast(options)`. Requiere <UIProvider> (o <ToastProvider>). */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast() necesita <ToastProvider> arriba en el árbol.");
  return show;
}

const toneIcon = {
  neutral: Info,
  success: CircleCheck,
  danger: CircleX,
} as const;

const toneClass: Record<ToastTone, string> = {
  neutral: "text-aura-1",
  success: "text-success",
  danger: "text-danger",
};

/** Cola de toasts + viewport. Swipe a la derecha para descartar. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const nextId = useRef(0);
  const en = useLocale() === "en";

  const show = useCallback<ShowToast>((options) => {
    nextId.current += 1;
    const id = nextId.current;
    setToasts((list) => [...list, { ...options, id, open: true }]);
    // El tono del aviso también se oye: acorde si salió bien, dos golpes graves si falló.
    if (options.tone === "success") playSound("success");
    else if (options.tone === "danger") playSound("error");
    return id;
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, open: false } : t)));
    // Radix desmonta al terminar la animación de salida; después se limpia la cola.
    window.setTimeout(() => {
      setToasts((list) => list.filter((t) => t.id !== id));
    }, duration.slow);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      <ToastPrimitive.Provider
        swipeDirection="right"
        label={en ? "Notifications" : "Notificaciones"}
      >
        {children}
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} />
        ))}
        <ToastPrimitive.Viewport
          label={en ? "Notifications ({hotkey})" : "Notificaciones ({hotkey})"}
          className={cn(
            "fixed right-0 bottom-0 z-[100] flex w-full max-w-sm flex-col gap-3 p-4 outline-none",
            "pr-[max(1rem,var(--safe-x))] pb-[max(1rem,var(--safe-y))] tv:max-w-md",
          )}
        />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}

function Toast({ toast, onDismiss }: { toast: ToastEntry; onDismiss: () => void }) {
  const tone = toast.tone ?? "neutral";
  const Icon = toneIcon[tone];
  const en = useLocale() === "en";
  return (
    <ToastPrimitive.Root
      open={toast.open}
      duration={toast.duration ?? 5000}
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
      className={cn(
        "glass-strong flex items-start gap-3 rounded-lg p-4",
        "data-[state=closed]:animate-ui-toast-out data-[state=open]:animate-ui-toast-in",
        "data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x)",
        "data-[swipe=cancel]:translate-x-0 data-[swipe=cancel]:transition-transform",
        "data-[swipe=end]:animate-ui-swipe-out",
      )}
    >
      <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", toneClass[tone])} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <ToastPrimitive.Title className="text-body font-semibold text-text-primary">
          {toast.title}
        </ToastPrimitive.Title>
        {toast.description && (
          <ToastPrimitive.Description className="text-caption text-text-secondary">
            {toast.description}
          </ToastPrimitive.Description>
        )}
        {toast.action && (
          <ToastPrimitive.Action
            altText={toast.action.altText}
            onClick={toast.action.onAction}
            className="mt-1 self-start rounded-sm text-caption font-semibold text-aura-1 hover:underline"
          >
            {toast.action.label}
          </ToastPrimitive.Action>
        )}
      </div>
      <ToastPrimitive.Close
        aria-label={en ? "Dismiss" : "Descartar"}
        className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-full text-text-secondary hover:bg-white/8 hover:text-text-primary"
      >
        <X aria-hidden className="size-4" />
      </ToastPrimitive.Close>
    </ToastPrimitive.Root>
  );
}
