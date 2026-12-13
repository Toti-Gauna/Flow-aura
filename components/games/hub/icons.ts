import {
  Brush,
  Building2,
  CarFront,
  CircleHelp,
  Dice5,
  Dices,
  Gamepad2,
  Globe,
  Goal,
  Hand,
  LayoutGrid,
  Lightbulb,
  LoaderPinwheel,
  Music,
  PartyPopper,
  PenTool,
  PersonStanding,
  Plane,
  Smartphone,
  Sword,
  Swords,
  User,
  Zap,
  type LucideIcon,
} from "lucide-react";

import type { GameKind } from "@/lib/games/registry";

/**
 * Íconos de los juegos: el registro guarda el nombre (un string viaja del servidor al cliente,
 * un componente no) y acá se resuelve. Un nombre que no está cae en el gamepad: sumar un juego
 * con un ícono nuevo no rompe el hub, solo hay que agregarlo a este mapa.
 */
export const GAME_ICONS: Readonly<Record<string, LucideIcon>> = {
  Brush,
  Building2,
  CarFront,
  CircleHelp,
  Dice5,
  Dices,
  Gamepad2,
  Goal,
  Hand,
  LayoutGrid,
  Lightbulb,
  LoaderPinwheel,
  Music,
  PartyPopper,
  PenTool,
  Plane,
  Sword,
  Swords,
  Zap,
};

/** Ícono de respaldo para un nombre que no está en el mapa. */
export const FALLBACK_GAME_ICON: LucideIcon = Gamepad2;

export const KIND_ICONS: Readonly<Record<GameKind, LucideIcon>> = {
  phones: Smartphone,
  motion: PersonStanding,
  online: Globe,
  solo: User,
};
