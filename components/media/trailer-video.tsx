"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils/cn";

export interface TrailerVideoProps {
  src: string;
  /** Mientras sea `false` no se descarga nada. */
  active: boolean;
  muted?: boolean;
  className?: string;
  /** El video empezó a verse (para ocultar el arte que tapa). */
  onPlaying?: () => void;
  /** No se pudo reproducir: queda el arte. */
  onError?: () => void;
  /**
   * Tráiler a pedido (modal de la ficha): controles nativos, sonido y sin loop. Sin esto es
   * decorativo: oculto a los lectores de pantalla y sin interacción.
   */
  controls?: { label: string };
}

interface ShakaPlayer {
  attach(video: HTMLMediaElement): Promise<unknown>;
  load(src: string): Promise<unknown>;
  configure(config: object): boolean;
  destroy(): Promise<unknown>;
}

const nativeHls = (video: HTMLVideoElement) =>
  video.canPlayType("application/vnd.apple.mpegurl") !== "";

/**
 * Trailer silencioso para el hero y las previews. MP4/WebM y HLS nativo (Safari, TVs) van
 * directo al <video>; HLS y DASH en el resto cargan Shaka Player bajo demanda, en un chunk
 * aparte que solo descargan los equipos que reproducen trailers. Aparece con un fundido
 * cuando hay imagen; si algo falla, queda el arte.
 */
export function TrailerVideo({
  src,
  active,
  muted = true,
  className,
  onPlaying,
  onError,
  controls,
}: TrailerVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const callbacks = useRef({ onPlaying, onError });

  useEffect(() => {
    callbacks.current = { onPlaying, onError };
  }, [onPlaying, onError]);

  useEffect(() => {
    const video = ref.current;
    if (!active || !video) return;
    let cancelled = false;
    let player: ShakaPlayer | null = null;

    const fail = () => {
      if (cancelled) return;
      setVisible(false);
      callbacks.current.onError?.();
    };
    const play = () => video.play().catch(fail);

    const start = async () => {
      const adaptive = /\.(m3u8|mpd)(\?|$)/i.test(src);
      if (!adaptive || (src.includes(".m3u8") && nativeHls(video))) {
        video.src = src;
        await play();
        return;
      }
      const { default: shaka } = await import("shaka-player");
      if (cancelled) return;
      shaka.polyfill.installAll();
      if (!shaka.Player.isBrowserSupported()) return fail();
      const instance: ShakaPlayer = new shaka.Player();
      player = instance;
      instance.configure({
        streaming: { bufferingGoal: 12, rebufferingGoal: 1 },
        abr: { defaultBandwidthEstimate: 1_500_000 },
      });
      await instance.attach(video);
      await instance.load(src);
      if (!cancelled) await play();
    };

    const onPlayingEvent = () => {
      if (cancelled) return;
      setVisible(true);
      callbacks.current.onPlaying?.();
    };
    video.addEventListener("playing", onPlayingEvent);
    video.addEventListener("error", fail);
    start().catch(fail);

    return () => {
      cancelled = true;
      setVisible(false);
      video.removeEventListener("playing", onPlayingEvent);
      video.removeEventListener("error", fail);
      video.pause();
      if (player) void player.destroy();
      else {
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [active, src]);

  return (
    // Los avances de TMDB y del catálogo demo no traen pistas de subtítulos; arrancan mudos.
    // eslint-disable-next-line jsx-a11y/media-has-caption
    <video
      ref={ref}
      aria-hidden={controls ? undefined : true}
      aria-label={controls?.label}
      controls={Boolean(controls)}
      muted={muted}
      playsInline
      loop={!controls}
      preload="none"
      tabIndex={controls ? undefined : -1}
      className={cn(
        "object-cover opacity-0 transition-opacity duration-(--duration-cinematic) ease-(--ease-standard)",
        !controls && "pointer-events-none",
        visible && "opacity-100",
        className,
      )}
    />
  );
}
