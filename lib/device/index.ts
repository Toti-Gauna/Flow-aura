/**
 * Plataforma y capacidad. Ningún componente detecta el dispositivo por su cuenta: leen
 * `useDeviceTier()` y `useCapability()`. Detalle en docs/TV.md y docs/ARCHITECTURE.md.
 */
export * from "./types";
export {
  detectPlatform,
  rateCapability,
  type CapabilitySignals,
  type PlatformSignals,
} from "./detect";
export { DEVICE_STORAGE, type BootResult, type CapabilityProbe } from "./boot";
export {
  getOverrides,
  isCapabilityForced,
  refreshCapability,
  setCapabilityOverride,
  setDeviceOverride,
  useCapability,
  useCapabilityFeatures,
  useCapabilitySettled,
  useDeviceTier,
} from "./store";
export { probeCapability } from "./probe";
export { useFpsGovernor } from "./governor";
export { remoteAction, type RemoteAction } from "./keys";
export { haptic } from "./haptics";
