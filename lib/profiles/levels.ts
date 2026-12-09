/** XP por nivel del perfil (el motor de gamificación de la fase 10 puede cambiar la curva). */
export const XP_PER_LEVEL = 250;

/** Nivel (desde 1) y avance dentro del nivel. */
export function levelFor(total: number): { level: number; progress: number; toNext: number } {
  const xp = Math.max(0, Math.floor(total));
  const level = 1 + Math.floor(xp / XP_PER_LEVEL);
  const into = xp % XP_PER_LEVEL;
  return { level, progress: into / XP_PER_LEVEL, toNext: XP_PER_LEVEL - into };
}
