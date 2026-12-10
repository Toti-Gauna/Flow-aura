import { hourLabel, type WrappedData } from "@/lib/gamification/wrapped";
import { formatNumber } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

import { wrappedCopy } from "./copy";

/** Tamaño de la imagen para compartir (4:5, la que mejor entra en las redes). */
export const SHARE_WIDTH = 1080;
export const SHARE_HEIGHT = 1350;

export interface ShareFonts {
  display: string;
  body: string;
}

/** Familias reales de las fuentes de la app (Next les cambia el nombre al cargarlas). */
export function resolveShareFonts(): ShareFonts {
  const probe = (className: string) => {
    const element = document.createElement("span");
    element.className = className;
    element.style.position = "absolute";
    element.style.visibility = "hidden";
    document.body.append(element);
    const family = getComputedStyle(element).fontFamily;
    element.remove();
    return family || "sans-serif";
  };
  return { display: probe("font-display"), body: probe("font-sans") };
}

function ellipsize(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && context.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/**
 * Dibuja la tarjeta del año (sin pósters: las imágenes de otro origen ensuciarían el canvas y
 * no se podría exportar). Devuelve el canvas listo para `toBlob`.
 */
export function drawShareCard(
  canvas: HTMLCanvasElement,
  data: WrappedData,
  profileName: string,
  fonts: ShareFonts,
  locale: Locale,
): void {
  const t = wrappedCopy[locale];
  canvas.width = SHARE_WIDTH;
  canvas.height = SHARE_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return;
  const [a, b, c] = data.tier.colors;

  context.fillStyle = "#06070b";
  context.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT);
  const glow = (x: number, y: number, radius: number, color: string) => {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `${color}88`);
    gradient.addColorStop(1, `${color}00`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT);
  };
  glow(180, 160, 720, a);
  glow(980, 520, 620, b);
  glow(420, 1300, 700, c);

  const left = 90;
  const right = SHARE_WIDTH - 90;
  context.textBaseline = "alphabetic";
  context.fillStyle = "rgba(255,255,255,0.75)";
  context.font = `600 34px ${fonts.body}`;
  context.fillText(t.imageHeading, left, 150);
  context.fillStyle = "#ffffff";
  context.font = `700 150px ${fonts.display}`;
  context.fillText(String(data.year), left - 6, 300);
  context.font = `500 40px ${fonts.body}`;
  context.fillStyle = "rgba(255,255,255,0.8)";
  context.fillText(ellipsize(context, profileName, right - left), left, 370);

  // Horas, grande.
  context.fillStyle = "#ffffff";
  context.font = `700 220px ${fonts.display}`;
  const hours = formatNumber(locale, data.hours);
  context.fillText(hours, left - 8, 620);
  const hoursWidth = context.measureText(hours).width;
  context.font = `600 52px ${fonts.display}`;
  context.fillText(t.hours(data.hours), left + hoursWidth + 18, 620);
  context.font = `500 36px ${fonts.body}`;
  context.fillStyle = "rgba(255,255,255,0.75)";
  context.fillText(t.imageDays(data.days), left, 680);

  const rows: [string, string][] = [
    [t.mostWatched, data.titles[0]?.name ?? "—"],
    [t.yourGenre, data.genres[0]?.name ?? "—"],
    [t.yourHours, `${data.persona.name} · ${hourLabel(data.peakHour, locale)}`],
    [t.levelRow, `${data.level} · ${data.tier.name[locale]}`],
    [t.bestStreak, t.streakValue(data.bestStreak)],
  ];
  let y = 790;
  for (const [label, value] of rows) {
    context.fillStyle = "rgba(255,255,255,0.14)";
    context.fillRect(left, y - 60, right - left, 2);
    context.fillStyle = "rgba(255,255,255,0.6)";
    context.font = `500 30px ${fonts.body}`;
    context.fillText(label.toLocaleUpperCase(locale), left, y - 14);
    context.fillStyle = "#ffffff";
    context.font = `600 44px ${fonts.display}`;
    context.fillText(ellipsize(context, value, right - left - 330), left + 330, y - 12);
    y += 96;
  }

  context.fillStyle = "rgba(255,255,255,0.55)";
  context.font = `500 26px ${fonts.body}`;
  const footer = t.imageFooter(data.sample);
  context.fillText(footer, left, SHARE_HEIGHT - 70);
  const bar = context.createLinearGradient(left, 0, right, 0);
  bar.addColorStop(0, a);
  bar.addColorStop(0.5, b);
  bar.addColorStop(1, c);
  context.fillStyle = bar;
  context.fillRect(left, SHARE_HEIGHT - 130, right - left, 8);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
