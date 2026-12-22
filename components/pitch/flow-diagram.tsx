"use client";

import { motion } from "motion/react";
import { use, useId } from "react";

import { easing } from "@/lib/motion/tokens";
import type { PitchCopy, PitchDiagramText } from "@/lib/pitch/content";
import { arrowSegment, diagramBounds, nodeBox, type DiagramLayout } from "@/lib/pitch/diagram";
import { cn } from "@/lib/utils/cn";

import { CalmContext } from "./slide-parts";

/**
 * Diagrama de flujo del pitch: nodos de vidrio y flechas con el degradé de marca, dibujados en
 * SVG sobre el lienzo del video (1920×1080) y recortados a lo que ocupan. Escala con el ancho;
 * en pantallas angostas se desliza de costado para que el texto se siga leyendo. Las flechas se
 * dibujan en orden y un punto de luz recorre cada una (sin movimiento reducido ni en `lite`).
 * Para el lector de pantalla, las conexiones van además como lista.
 */
export function FlowDiagram({
  layout,
  text,
  ui,
}: {
  layout: DiagramLayout;
  text: PitchDiagramText;
  ui: PitchCopy["ui"];
}) {
  const calm = use(CalmContext);
  const id = useId().replace(/:/g, "");
  const bounds = diagramBounds(layout);
  const boxes = new Map(layout.nodes.map((node) => [node.id, nodeBox(node)]));
  const titleOf = (nodeId: string) => text.nodes[nodeId]?.title ?? nodeId;

  return (
    <figure className="flex flex-col gap-2">
      <div className="max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 max-md:pb-2">
        <svg
          role="img"
          aria-label={text.text}
          viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
          className="mx-auto block h-auto max-h-[min(58vh,34rem)] w-full max-md:w-[60rem] max-md:max-w-none tv:max-h-[46vh]"
        >
          <defs>
            <linearGradient
              id={`${id}-line`}
              gradientUnits="userSpaceOnUse"
              x1={bounds.x}
              y1={0}
              x2={bounds.x + bounds.w}
              y2={0}
            >
              <stop offset="0%" style={{ stopColor: "var(--aura-1)" }} />
              <stop offset="100%" style={{ stopColor: "var(--aura-3)" }} />
            </linearGradient>
            <linearGradient id={`${id}-key`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" style={{ stopColor: "var(--aura-1)" }} />
              <stop offset="55%" style={{ stopColor: "var(--aura-2)" }} />
              <stop offset="100%" style={{ stopColor: "var(--aura-3)" }} />
            </linearGradient>
            <linearGradient id={`${id}-node`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e1e30" stopOpacity={0.92} />
              <stop offset="100%" stopColor="#0e0e16" stopOpacity={0.96} />
            </linearGradient>
          </defs>

          {layout.arrows.map(([from, to], i) => {
            const segment = arrowSegment(boxes.get(from)!, boxes.get(to)!);
            const angle =
              (Math.atan2(segment.y2 - segment.y1, segment.x2 - segment.x1) * 180) / Math.PI;
            const delay = calm ? 0 : 0.25 + i * 0.08;
            const path = `M${segment.x1} ${segment.y1} L${segment.x2} ${segment.y2}`;
            return (
              <g key={`${from}-${to}`}>
                <motion.path
                  d={path}
                  fill="none"
                  stroke={`url(#${id}-line)`}
                  strokeWidth={3}
                  strokeLinecap="round"
                  initial={calm ? { opacity: 0 } : { pathLength: 0, opacity: 0.3 }}
                  animate={calm ? { opacity: 1 } : { pathLength: 1, opacity: 1 }}
                  transition={
                    calm ? { duration: 0.12 } : { duration: 0.4, delay, ease: easing.standard }
                  }
                />
                <g transform={`translate(${segment.x2} ${segment.y2}) rotate(${angle})`}>
                  <motion.path
                    d="M-2 -9 L14 0 L-2 9 Z"
                    style={{ fill: "var(--aura-2)" }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: calm ? 0 : delay + 0.3, duration: calm ? 0.12 : 0.2 }}
                  />
                </g>
                {!calm && (
                  <circle r={5} fill="#ffffff" opacity={0}>
                    <animateMotion
                      dur="2.6s"
                      begin={`${(delay + 0.7).toFixed(2)}s`}
                      repeatCount="indefinite"
                      path={path}
                    />
                    <animate
                      attributeName="opacity"
                      values="0;0.9;0"
                      dur="2.6s"
                      begin={`${(delay + 0.7).toFixed(2)}s`}
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
              </g>
            );
          })}

          {layout.nodes.map((node, i) => {
            const box = boxes.get(node.id)!;
            const label = text.nodes[node.id];
            const x = box.x - box.w / 2;
            const y = box.y - box.h / 2;
            return (
              <motion.g
                key={node.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: calm ? 0 : 0.1 + i * 0.05, duration: calm ? 0.12 : 0.3 }}
              >
                <rect
                  x={x}
                  y={y}
                  width={box.w}
                  height={box.h}
                  rx={24}
                  fill={`url(#${id}-node)`}
                  stroke={node.key ? `url(#${id}-key)` : "rgb(255 255 255 / 0.18)"}
                  strokeWidth={node.key ? 3 : 1.5}
                />
                {/* Filo de luz arriba, como el vidrio de la app. */}
                <line
                  x1={x + 28}
                  x2={x + box.w - 28}
                  y1={y + 1}
                  y2={y + 1}
                  stroke="rgb(255 255 255 / 0.3)"
                  strokeWidth={1}
                />
                <foreignObject x={x} y={y} width={box.w} height={box.h}>
                  <div className="flex size-full flex-col items-center justify-center gap-[6px] px-[20px] text-center">
                    <p
                      className={cn(
                        "font-display text-[30px] leading-[1.15] font-semibold",
                        node.key ? "text-aura" : "text-text-primary",
                      )}
                    >
                      {label?.title}
                    </p>
                    {label?.text && (
                      <p className="text-[22px] leading-[1.3] text-text-secondary">{label.text}</p>
                    )}
                  </div>
                </foreignObject>
              </motion.g>
            );
          })}
        </svg>
      </div>
      <p className="text-caption text-text-secondary md:hidden">{ui.scrollDiagram}</p>
      <ul className="sr-only" aria-label={ui.connections}>
        {layout.arrows.map(([from, to]) => (
          <li key={`${from}-${to}`}>{ui.connection(titleOf(from), titleOf(to))}</li>
        ))}
      </ul>
    </figure>
  );
}
