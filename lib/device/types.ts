/** Plataforma: decide layout, navegación y escala tipográfica. */
export type DeviceTier = "tv" | "mobile" | "desktop";

/** Capacidad gráfica: decide 3D, postprocesado, vidrio, autoplay y partículas. */
export type Capability = "ultra" | "high" | "balanced" | "lite";

export const DEVICE_TIERS: readonly DeviceTier[] = ["tv", "mobile", "desktop"];

/** De menor a mayor capacidad. */
export const CAPABILITIES: readonly Capability[] = ["lite", "balanced", "high", "ultra"];

export function isDeviceTier(value: unknown): value is DeviceTier {
  return DEVICE_TIERS.includes(value as DeviceTier);
}

export function isCapability(value: unknown): value is Capability {
  return CAPABILITIES.includes(value as Capability);
}

/** Baja `steps` escalones desde `tier`, sin pasar de lite. */
export function degradeTier(tier: Capability, steps = 1): Capability {
  return CAPABILITIES[Math.max(0, CAPABILITIES.indexOf(tier) - steps)] ?? "lite";
}

export interface CapabilityFeatures {
  /** Escenas WebGL: todas, solo las clave o ninguna (fallback 2D). */
  webgl: "all" | "key-scenes" | "none";
  postprocessing: "bloom-chromatic-grain" | "bloom" | "none";
  /** Vidrio (backdrop-blur). */
  glass: "full" | "reduced" | "none";
  /** Autoplay de trailers: siempre, solo tras foco prolongado o nunca. */
  trailers: "autoplay" | "long-focus" | "never";
  particles: number;
}

/** Tabla de tiers del producto (sección 8 del prompt maestro). */
export const CAPABILITY_FEATURES: Record<Capability, CapabilityFeatures> = {
  ultra: {
    webgl: "all",
    postprocessing: "bloom-chromatic-grain",
    glass: "full",
    trailers: "autoplay",
    particles: 5000,
  },
  high: {
    webgl: "all",
    postprocessing: "bloom",
    glass: "full",
    trailers: "autoplay",
    particles: 2000,
  },
  balanced: {
    webgl: "key-scenes",
    postprocessing: "none",
    glass: "reduced",
    trailers: "long-focus",
    particles: 500,
  },
  lite: { webgl: "none", postprocessing: "none", glass: "none", trailers: "never", particles: 0 },
};
