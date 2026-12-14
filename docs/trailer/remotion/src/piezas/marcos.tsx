/**
 * Pantallas que flotan: monitor, tele y celular. La profundidad es de luz, como en la app:
 * un halo del aura detrás (degradé radial, sin blur), un borde especular degradé de 1-2 px,
 * un filo de luz arriba y un reflejo de vidrio. Sin sombras.
 */
import type { CSSProperties, ReactNode } from "react";

import { AURA, type Aura } from "../tema";
import { alfa } from "./fondo";

export interface Pose {
  /** Centro del marco en el lienzo de 1920×1080. */
  x: number;
  y: number;
  escala?: number;
  /** Giros en grados (perspectiva de 2600 px). */
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  opacidad?: number;
  /** Desenfoque de entrada (px), como el "enter" de la app. */
  blur?: number;
}

interface MarcoProps extends Pose {
  ancho: number;
  alto: number;
  radio: number;
  /** Bisel alrededor de la pantalla. */
  bisel?: number;
  aura?: Aura;
  /** Intensidad del halo de atrás (0 lo apaga). */
  halo?: number;
  children: ReactNode;
  /** Lo que va pegado abajo del marco (el pie del monitor o de la tele). */
  pie?: ReactNode;
  /** Lo que va encima de la pantalla (la isla del celular). */
  encima?: ReactNode;
}

function Marco({
  x,
  y,
  escala = 1,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
  opacidad = 1,
  blur = 0,
  ancho,
  alto,
  radio,
  bisel = 0,
  aura = AURA,
  halo = 1,
  children,
  pie,
  encima,
}: MarcoProps) {
  const exterior: CSSProperties = {
    position: "absolute",
    left: x - ancho / 2,
    top: y - alto / 2,
    width: ancho,
    height: alto,
    transform: `perspective(2600px) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${escala})`,
    transformStyle: "preserve-3d",
    opacity: opacidad,
    filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
  };
  return (
    <div style={exterior}>
      {halo > 0 && (
        <div
          style={{
            position: "absolute",
            inset: "-22% -16%",
            background: `radial-gradient(closest-side, ${alfa(aura[0], 0.3 * halo)}, ${alfa(aura[2], 0.12 * halo)} 55%, transparent 100%)`,
            pointerEvents: "none",
          }}
        />
      )}
      {pie}
      {/* Borde especular: un degradé de 1.5 px que termina en el color del aura. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: radio,
          padding: 1.5,
          background: `linear-gradient(155deg, rgba(255,255,255,0.6), rgba(255,255,255,0.1) 28%, rgba(255,255,255,0.04) 60%, ${alfa(aura[1], 0.7)})`,
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            borderRadius: radio - 1.5,
            background: bisel ? "linear-gradient(180deg, #16161f, #0a0a10)" : "#000",
            padding: bisel,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              borderRadius: Math.max(0, radio - 1.5 - bisel * 0.85),
              overflow: "hidden",
              background: "#07070b",
            }}
          >
            {children}
            {/* Reflejo de vidrio y filo de luz arriba (1 px, sin desenfoque). */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(118deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.02) 26%, transparent 42%)",
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: "8%",
                right: "8%",
                top: 0,
                height: 1,
                background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)",
              }}
            />
          </div>
          {encima}
        </div>
      </div>
    </div>
  );
}

/** Monitor de compu (16:9) con su pie. */
export function Monitor({ ancho = 1280, children, ...pose }: Pose & { ancho?: number; aura?: Aura; halo?: number; children: ReactNode }) {
  const alto = (ancho * 9) / 16;
  return (
    <Marco
      {...pose}
      ancho={ancho}
      alto={alto}
      radio={ancho * 0.018}
      bisel={ancho * 0.008}
      pie={
        <>
          <div
            style={{
              position: "absolute",
              left: "44%",
              width: "12%",
              top: "99%",
              height: ancho * 0.09,
              background: "linear-gradient(90deg, #191924, #2a2a38 50%, #15151e)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: "34%",
              width: "32%",
              top: `calc(99% + ${ancho * 0.088}px)`,
              height: ancho * 0.012,
              borderRadius: ancho * 0.01,
              background: "linear-gradient(180deg, #3a3a4c, #15151e)",
            }}
          />
        </>
      }
    >
      {children}
    </Marco>
  );
}

/** Pantalla sin pie (una ventana de la app flotando). */
export function Ventana({ ancho = 1440, alto, children, ...pose }: Pose & { ancho?: number; alto?: number; aura?: Aura; halo?: number; children: ReactNode }) {
  return (
    <Marco {...pose} ancho={ancho} alto={alto ?? (ancho * 9) / 16} radio={Math.max(14, ancho * 0.016)}>
      {children}
    </Marco>
  );
}

/** Smart TV: bisel finito y pie bajo. */
export function Tele({ ancho = 1400, children, ...pose }: Pose & { ancho?: number; aura?: Aura; halo?: number; children: ReactNode }) {
  const alto = (ancho * 9) / 16;
  return (
    <Marco
      {...pose}
      ancho={ancho}
      alto={alto}
      radio={ancho * 0.008}
      bisel={ancho * 0.006}
      pie={
        <>
          <div
            style={{
              position: "absolute",
              left: "18%",
              width: "7%",
              top: "99%",
              height: ancho * 0.035,
              background: "linear-gradient(180deg, #2c2c3a, #121219)",
              transform: "skewX(18deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: "18%",
              width: "7%",
              top: "99%",
              height: ancho * 0.035,
              background: "linear-gradient(180deg, #2c2c3a, #121219)",
              transform: "skewX(-18deg)",
            }}
          />
        </>
      }
    >
      {children}
    </Marco>
  );
}

/** Celular (390×844 de la app), con la isla arriba. */
export function Celular({ alto = 820, children, ...pose }: Pose & { alto?: number; aura?: Aura; halo?: number; children: ReactNode }) {
  const bisel = alto * 0.014;
  const ancho = (alto - bisel * 2) * (390 / 844) + bisel * 2;
  return (
    <Marco
      {...pose}
      ancho={ancho}
      alto={alto}
      radio={alto * 0.07}
      bisel={bisel}
      encima={
        <div
          style={{
            position: "absolute",
            top: bisel + alto * 0.014,
            left: "50%",
            width: ancho * 0.3,
            height: alto * 0.034,
            marginLeft: -ancho * 0.15,
            borderRadius: alto,
            background: "#050508",
          }}
        />
      }
    >
      {children}
    </Marco>
  );
}
