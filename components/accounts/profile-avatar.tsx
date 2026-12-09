import {
  Bird,
  Cat,
  Crown,
  Dog,
  Fish,
  Flame,
  Gamepad2,
  Leaf,
  Moon,
  Music,
  Rabbit,
  Rocket,
  Star,
  Sun,
  Zap,
  type LucideIcon,
} from "lucide-react";

import type { AvatarId } from "@/lib/accounts/avatars";
import type { AuraPalette } from "@/lib/aura/extract";
import { cn } from "@/lib/utils/cn";

/** Ícono de cada avatar ("orbe" no tiene: es solo el aura). */
export const AVATAR_ICONS: Record<AvatarId, LucideIcon | null> = {
  orbe: null,
  estrella: Star,
  luna: Moon,
  sol: Sun,
  rayo: Zap,
  llama: Flame,
  nota: Music,
  control: Gamepad2,
  cohete: Rocket,
  hoja: Leaf,
  gato: Cat,
  perro: Dog,
  pez: Fish,
  conejo: Rabbit,
  pajaro: Bird,
  corona: Crown,
};

/** Ícono del avatar, centrado sobre un orbe (lo usa también el selector 3D). */
export function AvatarGlyph({
  avatar,
  className,
}: {
  avatar: AvatarId | null;
  className?: string;
}) {
  const Icon = avatar ? AVATAR_ICONS[avatar] : null;
  if (!Icon) return null;
  return (
    <Icon
      aria-hidden
      strokeWidth={1.75}
      className={cn("text-white drop-shadow-[0_2px_6px_rgb(0_0_0/0.45)]", className)}
    />
  );
}

/**
 * Avatar chico de un perfil (navegación, listas): círculo con el gradiente de su aura y el
 * ícono, o la inicial si no tiene ícono.
 */
export function ProfileAvatar({
  name,
  palette,
  avatar,
  className,
}: {
  name: string;
  palette: AuraPalette;
  avatar: AvatarId | null;
  className?: string;
}) {
  const [a, b, c] = palette;
  const Icon = avatar ? AVATAR_ICONS[avatar] : null;
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-semibold text-white shadow-[inset_-4px_-6px_12px_rgb(0_0_0/0.35)]",
        className,
      )}
      style={{
        backgroundImage: `radial-gradient(circle at 32% 28%, rgb(255 255 255 / 0.7), ${a} 22%, ${b} 58%, ${c})`,
      }}
    >
      {Icon ? (
        <Icon strokeWidth={2} className="size-[55%] drop-shadow-[0_1px_3px_rgb(0_0_0/0.5)]" />
      ) : (
        <span className="text-[0.95em] drop-shadow-[0_1px_3px_rgb(0_0_0/0.5)]">
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  );
}
