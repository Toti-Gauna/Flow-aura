/**
 * Gancho SOLO para pruebas automáticas (docs/BIOMETRICS.md): la cámara de mentira de Chromium
 * muestra una imagen quieta, que no puede girar la cabeza, así que el flujo completo de
 * registrar y desbloquear no se podría recorrer. Con
 *
 *   window.__FLOW_AURA_FACE_TEST__ = { yaw: 0.4 }
 *
 * el giro medido se reemplaza por ese número. La detección, el descriptor y la comparación
 * siguen siendo los reales.
 *
 * No existe en producción: `process.env.NODE_ENV` se reemplaza al compilar, la función queda
 * en `return null` y el nombre del gancho ni siquiera llega al bundle.
 */
export function testYawOverride(): number | null {
  if (process.env.NODE_ENV === "production") return null;
  const hook = (window as { __FLOW_AURA_FACE_TEST__?: { yaw?: unknown } }).__FLOW_AURA_FACE_TEST__;
  return typeof hook?.yaw === "number" && Number.isFinite(hook.yaw) ? hook.yaw : null;
}

/** Datos de diagnóstico en el DOM (distancia, giro) solo fuera de producción. */
export function debugAttributes(
  values: Record<string, string | number | null>,
): Record<string, string> {
  if (process.env.NODE_ENV === "production") return {};
  const attributes: Record<string, string> = {};
  for (const [name, value] of Object.entries(values)) {
    if (value !== null) attributes[`data-debug-${name}`] = String(value);
  }
  return attributes;
}
