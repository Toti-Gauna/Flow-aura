"use client";

import { Component, type ReactNode } from "react";

/**
 * Si una escena 3D falla (contexto perdido, driver, textura rota) se desmonta y queda la
 * versión 2D que siempre está debajo.
 */
export class SceneBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onError?.();
  }

  override render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
