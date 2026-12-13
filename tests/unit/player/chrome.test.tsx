import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { chapterAt, Scrubber } from "@/components/player/scrubber";
import { VideoPlayer, type VideoPlayerProps } from "@/components/player/video-player";
import { UIProvider } from "@/components/ui/provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/watch/distrito-neon",
  useRouter: () => ({ push: () => undefined, back: () => undefined, replace: () => undefined }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/player/stream", () => ({
  attachStream: vi.fn(async () => ({
    tracks: () => ({ audio: [], text: [], quality: [], autoQuality: true }),
    selectAudio: () => undefined,
    selectText: () => undefined,
    selectQuality: () => undefined,
    destroy: async () => undefined,
  })),
}));

const PALETTE = ["#00ddb3", "#22d3ee", "#7b5cff"] as const;

function renderPlayer(props: Partial<VideoPlayerProps> = {}) {
  return render(
    <UIProvider reducedMotion="always">
      <VideoPlayer
        src="https://example.test/video.mp4"
        title="Distrito Neón"
        subtitle="T1 · E2 · La grieta"
        palette={PALETTE}
        onExit={() => undefined}
        {...props}
      />
    </UIProvider>,
  );
}

/** jsdom no reproduce: se simula que llegaron los metadatos y que el video avanza. */
async function simulatePlaying(duration = 600) {
  const video = document.querySelector("video")!;
  Object.defineProperty(video, "readyState", { configurable: true, value: 4 });
  Object.defineProperty(video, "duration", { configurable: true, value: duration });
  Object.defineProperty(video, "paused", { configurable: true, value: false });
  await act(async () => {
    fireEvent(video, new Event("loadedmetadata"));
    fireEvent(video, new Event("playing"));
  });
  return video;
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async () => undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  delete document.documentElement.dataset.device;
  vi.restoreAllMocks();
});

describe("cromo del player", () => {
  it("arriba muestra volver, el título y el episodio", async () => {
    renderPlayer();
    await simulatePlaying();
    const player = document.querySelector<HTMLElement>("[data-player]")!;
    expect(within(player).getByRole("heading", { level: 1, name: "Distrito Neón" })).toBeVisible();
    expect(within(player).getByText("T1 · E2 · La grieta")).toBeVisible();
    expect(within(player).getByRole("button", { name: "Volver" })).toBeVisible();
  });

  it.each(["desktop", "mobile", "tv"])(
    "en %s cada control del transporte aparece una sola vez",
    async (device) => {
      document.documentElement.dataset.device = device;
      renderPlayer();
      await simulatePlaying();
      expect(screen.getAllByRole("button", { name: "Pausar" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Retroceder 10 segundos" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Adelantar 10 segundos" })).toHaveLength(1);
      expect(screen.getByRole("slider", { name: "Posición" })).toBeInTheDocument();
      // En TV el volumen es del control remoto.
      expect(screen.queryAllByRole("button", { name: "Silenciar" })).toHaveLength(
        device === "tv" ? 0 : 1,
      );
    },
  );

  it("mientras carga hay un indicador con nombre accesible", () => {
    renderPlayer();
    expect(screen.getByRole("status", { name: "Cargando" })).toBeInTheDocument();
  });

  it("si la señal falla muestra el error con Reintentar y Volver", async () => {
    renderPlayer();
    const video = document.querySelector("video")!;
    await act(async () => {
      fireEvent(video, new Event("error"));
    });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("No se pudo reproducir");
    expect(within(alert).getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(within(alert).getByRole("button", { name: "Volver" })).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Cargando" })).toBeNull();
  });

  it("ofrece el próximo episodio en la barra", async () => {
    const onPlay = vi.fn();
    renderPlayer({ next: { label: "T1 · E3", name: "El apagón", still: null, onPlay } });
    await simulatePlaying();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente episodio" }));
    expect(onPlay).toHaveBeenCalledOnce();
  });

  it("en vivo no hay línea de tiempo ni saltos, y sí cambio de canal", async () => {
    renderPlayer({
      live: {
        info: <p>Canal 01</p>,
        resolveStart: () => 0,
        onChannelStep: () => undefined,
        onChannelNumber: () => undefined,
      },
    });
    await simulatePlaying();
    expect(screen.queryByRole("slider", { name: "Posición" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Retroceder 10 segundos" })).toBeNull();
    expect(screen.getByRole("button", { name: "Canal siguiente" })).toBeInTheDocument();
    expect(screen.getByText("En vivo")).toBeInTheDocument();
  });
});

describe("línea de tiempo", () => {
  const chapters = [
    { start: 0, title: "Apertura" },
    { start: 120, title: "El plan" },
    { start: 400, title: "Final" },
  ];

  it("chapterAt devuelve el capítulo que contiene el instante", () => {
    expect(chapterAt(chapters, 0)?.title).toBe("Apertura");
    expect(chapterAt(chapters, 119.9)?.title).toBe("Apertura");
    expect(chapterAt(chapters, 120)?.title).toBe("El plan");
    expect(chapterAt(chapters, 9999)?.title).toBe("Final");
    expect(chapterAt([], 50)).toBeNull();
    expect(chapterAt([{ start: 30, title: "Tarde" }], 10)).toBeNull();
  });

  it("dibuja lo descargado y el avance en proporción a la duración", () => {
    const { container } = render(
      <Scrubber current={150} duration={600} buffered={300} onSeek={() => undefined} />,
    );
    expect(container.querySelector<HTMLElement>("[data-part=played]")!.style.width).toBe("25%");
    expect(container.querySelector<HTMLElement>("[data-part=buffered]")!.style.width).toBe("50%");
    const slider = screen.getByRole("slider", { name: "Posición" });
    expect(slider).toHaveAttribute("aria-valuenow", "150");
    expect(slider).toHaveAttribute("aria-valuemax", "600");
  });

  it("las flechas saltan y Inicio vuelve al principio", () => {
    const onSeek = vi.fn();
    render(<Scrubber current={150} duration={600} buffered={0} step={10} onSeek={onSeek} />);
    const slider = screen.getByRole("slider", { name: "Posición" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    fireEvent.keyDown(slider, { key: "Home" });
    expect(onSeek.mock.calls.map(([time]) => time)).toEqual([160, 140, 0]);
  });
});
