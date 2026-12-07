"use client";

import { create } from "qrcode";
import { useMemo } from "react";

import { cn } from "@/lib/utils/cn";

export interface JoinQrProps {
  url: string;
  label: string;
  className?: string;
}

const QUIET_ZONE = 3;

/**
 * QR generado en el cliente (sin servicios externos). Módulos oscuros sobre una tarjeta
 * clara: es la combinación que leen todas las cámaras, incluidas las de celulares viejos.
 */
export function JoinQr({ url, label, className }: JoinQrProps) {
  const { path, size } = useMemo(() => {
    const qr = create(url, { errorCorrectionLevel: "M" });
    const { size: n, data } = qr.modules;
    let d = "";
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (data[y * n + x]) d += `M${x} ${y}h1v1h-1z`;
      }
    }
    return { path: d, size: n };
  }, [url]);
  const box = size + QUIET_ZONE * 2;

  return (
    <div
      className={cn(
        "relative rounded-xl bg-aura p-1.5 shadow-glow-lg",
        "before:absolute before:-inset-4 before:-z-10 before:rounded-[2rem] before:bg-aura before:opacity-30 before:blur-2xl",
        className,
      )}
    >
      <svg
        role="img"
        aria-label={label}
        viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${box} ${box}`}
        shapeRendering="crispEdges"
        className="block size-full rounded-[calc(var(--radius-xl)-0.375rem)] bg-[#f5f5fa]"
      >
        <path d={path} fill="#07070b" />
      </svg>
    </div>
  );
}
