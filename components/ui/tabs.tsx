"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import { LayoutGroup, motion } from "motion/react";
import { createContext, useContext, useId, type ComponentProps, type ReactNode } from "react";

import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { layoutTransition } from "@/lib/motion/presets";
import { cn } from "@/lib/utils/cn";

import { focusGlow } from "./focus";
import { useControllableState } from "./use-controllable-state";

export type TabsVariant = "underline" | "pill";

interface TabsState {
  value: string;
  variant: TabsVariant;
  indicatorId: string;
}

const TabsContext = createContext<TabsState | null>(null);

function useTabs(): TabsState {
  const state = useContext(TabsContext);
  if (!state) throw new Error("<TabsTrigger> debe usarse dentro de <Tabs>.");
  return state;
}

export interface TabsProps extends Omit<
  ComponentProps<typeof TabsPrimitive.Root>,
  "value" | "defaultValue" | "onValueChange"
> {
  value?: string;
  defaultValue: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
}

/** Pestañas con indicador que se desliza entre opciones (layoutId de motion). */
export function Tabs({
  value,
  defaultValue,
  onValueChange,
  variant = "underline",
  className,
  children,
  ...props
}: TabsProps) {
  const [current, setCurrent] = useControllableState(value, defaultValue, onValueChange);
  const indicatorId = `tabs-indicator-${useId()}`;
  return (
    <TabsContext.Provider value={{ value: current, variant, indicatorId }}>
      <TabsPrimitive.Root
        value={current}
        onValueChange={setCurrent}
        className={cn("flex flex-col gap-4", className)}
        {...props}
      >
        <LayoutGroup id={indicatorId}>{children}</LayoutGroup>
      </TabsPrimitive.Root>
    </TabsContext.Provider>
  );
}

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  const { variant } = useTabs();
  return (
    <TabsPrimitive.List
      className={cn(
        "relative inline-flex items-center",
        variant === "underline" && "gap-6 border-b border-white/10",
        variant === "pill" && "glass-subtle gap-1 rounded-full p-1",
        className,
      )}
      {...props}
    />
  );
}

export interface TabsTriggerProps extends ComponentProps<typeof TabsPrimitive.Trigger> {
  value: string;
  children: ReactNode;
}

export function TabsTrigger({ value, className, children, ...props }: TabsTriggerProps) {
  const { value: active, variant, indicatorId } = useTabs();
  const reduce = usePrefersReducedMotion();
  const selected = active === value;
  return (
    <TabsPrimitive.Trigger
      value={value}
      className={cn(
        "relative inline-flex items-center gap-2 font-semibold text-text-secondary outline-offset-4",
        "transition-colors duration-(--duration-fast) hover:text-text-primary",
        "disabled:opacity-40 data-[state=active]:text-text-primary",
        "[&_svg]:size-[1.15em]",
        focusGlow,
        variant === "underline" && "min-h-11 pb-1 text-body tv:min-h-14",
        variant === "pill" && "min-h-10 rounded-full px-4 text-caption tv:min-h-12 tv:px-6",
        className,
      )}
      {...props}
    >
      {selected && (
        <motion.span
          aria-hidden
          layoutId={indicatorId}
          transition={layoutTransition(reduce)}
          className={cn(
            "absolute",
            variant === "underline" &&
              "inset-x-0 -bottom-px h-0.5 rounded-full bg-aura shadow-glow-sm",
            variant === "pill" &&
              "inset-0 -z-0 rounded-full bg-white/14 shadow-glow-sm inset-ring inset-ring-white/20",
          )}
        />
      )}
      <span className="relative">{children}</span>
    </TabsPrimitive.Trigger>
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("outline-offset-4", className)} {...props} />;
}
