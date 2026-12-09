import type { Metadata } from "next";

import { GestureSandbox } from "@/components/gestures/sandbox/gesture-sandbox";

export const metadata: Metadata = { title: "Jugá con las manos" };

/** Sandbox de gestos: pintar en el aire, burbujas, un aura de partículas y un theremin. */
export default function GesturesSandboxPage() {
  return <GestureSandbox />;
}
