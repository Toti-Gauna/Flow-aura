import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { attachStream, type StreamHandle, type StreamTracks } from "@/components/player/stream";
import { useActiveCueText } from "@/components/player/use-media-state";
import { VideoPlayer, type VideoPlayerProps } from "@/components/player/video-player";
import { UIProvider } from "@/components/ui/provider";
import {
  getPlaybackPrefs,
  resetPreferencesCache,
  setPlaybackPrefs,
  SUBTITLES_KEY,
} from "@/lib/player/preferences";

vi.mock("next/navigation", () => ({
  usePathname: () => "/watch/distrito-neon",
  useRouter: () => ({ push: () => undefined, back: () => undefined, replace: () => undefined }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/player/stream", () => ({ attachStream: vi.fn() }));

const PALETTE = ["#00ddb3", "#22d3ee", "#7b5cff"] as const;
const EMPTY: StreamTracks = { audio: [], text: [], quality: [], autoQuality: true };
const DUBBED: StreamTracks = {
  audio: [
    { id: "en", label: "Inglés (original)", active: true, language: "en" },
    { id: "es", label: "Español (Latinoamérica)", active: false, language: "es-419" },
  ],
  text: [
    { id: "1", label: "Español", active: false, language: "es" },
    { id: "2", label: "Inglés [CC]", active: false, language: "en" },
  ],
  quality: [],
  autoQuality: true,
};

/** Stream de mentira con las pistas dadas: elegir una la deja activa, como el de verdad. */
function fakeStream(initial: StreamTracks) {
  let tracks = initial;
  const handle = {
    tracks: () => tracks,
    selectAudio: vi.fn((id: string) => {
      tracks = { ...tracks, audio: tracks.audio.map((t) => ({ ...t, active: t.id === id })) };
    }),
    selectText: vi.fn((id: string | null) => {
      tracks = { ...tracks, text: tracks.text.map((t) => ({ ...t, active: t.id === id })) };
    }),
    selectQuality: vi.fn(),
    destroy: async () => undefined,
  } satisfies StreamHandle;
  vi.mocked(attachStream).mockImplementation(async (_video, _src, options) => {
    handle.selectAudio.mockImplementation((id: string) => {
      tracks = { ...tracks, audio: tracks.audio.map((t) => ({ ...t, active: t.id === id })) };
      options?.onTracksChange?.();
    });
    handle.selectText.mockImplementation((id: string | null) => {
      tracks = { ...tracks, text: tracks.text.map((t) => ({ ...t, active: t.id === id })) };
      options?.onTracksChange?.();
    });
    return handle;
  });
  return handle;
}

function renderPlayer(props: Partial<VideoPlayerProps> = {}) {
  return render(
    <UIProvider reducedMotion="always">
      <VideoPlayer
        src="https://example.test/video.mpd"
        title="Distrito Neón"
        palette={PALETTE}
        onExit={() => undefined}
        {...props}
      />
    </UIProvider>,
  );
}

async function simulatePlaying() {
  const video = document.querySelector("video")!;
  Object.defineProperty(video, "readyState", { configurable: true, value: 4 });
  Object.defineProperty(video, "duration", { configurable: true, value: 600 });
  Object.defineProperty(video, "paused", { configurable: true, value: false });
  await act(async () => {
    fireEvent(video, new Event("loadedmetadata"));
    fireEvent(video, new Event("playing"));
  });
  return video;
}

const LIVE = {
  info: <p>Canal 01</p>,
  resolveStart: () => 0,
  onChannelStep: () => undefined,
  onChannelNumber: () => undefined,
};

beforeEach(() => {
  window.localStorage.clear();
  resetPreferencesCache();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async () => undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  delete document.documentElement.dataset.device;
  window.localStorage.clear();
  resetPreferencesCache();
  vi.restoreAllMocks();
});

describe("velocidad en el player", () => {
  it("el botón muestra la velocidad y el panel la cambia sin cambiar el tono", async () => {
    fakeStream(EMPTY);
    renderPlayer();
    const video = await simulatePlaying();
    fireEvent.click(screen.getByRole("button", { name: "Velocidad: 1x" }));
    const panel = screen.getByRole("dialog", { name: "Velocidad" });
    expect(within(panel).getAllByRole("button")).toHaveLength(7);
    expect(within(panel).getByRole("button", { name: "1x · Normal" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(within(panel).getByRole("button", { name: "1,5x" }));
    expect(video.playbackRate).toBe(1.5);
    expect(video.preservesPitch).toBe(true);
    expect(screen.getByRole("status")).toHaveTextContent("1,5x");
    expect(screen.getByRole("button", { name: "Velocidad: 1,5x" })).toBeInTheDocument();
    expect(getPlaybackPrefs().speed).toBe(1.5);
  });

  it("< y > bajan y suben un paso", async () => {
    fakeStream(EMPTY);
    renderPlayer();
    const video = await simulatePlaying();
    fireEvent.keyDown(window, { key: ">" });
    fireEvent.keyDown(window, { key: ">" });
    expect(video.playbackRate).toBe(1.5);
    fireEvent.keyDown(window, { key: "<" });
    expect(video.playbackRate).toBe(1.25);
    expect(screen.getByRole("status")).toHaveTextContent("1,25x");
  });

  it("arranca con la velocidad guardada", async () => {
    setPlaybackPrefs({ speed: 1.75 });
    fakeStream(EMPTY);
    renderPlayer();
    const video = await simulatePlaying();
    expect(video.playbackRate).toBe(1.75);
    expect(screen.getByRole("button", { name: "Velocidad: 1,75x" })).toBeInTheDocument();
  });

  it("en vivo no hay control de velocidad y se ve a 1x aunque haya otra guardada", async () => {
    setPlaybackPrefs({ speed: 2 });
    fakeStream(EMPTY);
    renderPlayer({ live: LIVE });
    const video = await simulatePlaying();
    expect(screen.queryByRole("button", { name: /^Velocidad/ })).toBeNull();
    fireEvent.keyDown(window, { key: ">" });
    expect(video.playbackRate).toBe(1);
    expect(getPlaybackPrefs().speed).toBe(2);
  });
});

describe("audio y subtítulos en el player", () => {
  it.each(["desktop", "mobile", "tv"])("en %s el botón está siempre a mano", async (device) => {
    document.documentElement.dataset.device = device;
    fakeStream(EMPTY);
    renderPlayer();
    await simulatePlaying();
    expect(screen.getAllByRole("button", { name: "Audio y subtítulos" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Velocidad: 1x" })).toHaveLength(1);
  });

  it("con un solo audio y sin subtítulos lo dice tal cual", async () => {
    fakeStream(EMPTY);
    renderPlayer();
    await simulatePlaying();
    fireEvent.click(screen.getByRole("button", { name: "Audio y subtítulos" }));
    const panel = screen.getByRole("dialog", { name: "Audio y subtítulos" });
    const dubbing = within(panel).getByRole("region", { name: "Doblaje" });
    expect(within(dubbing).getAllByRole("button")).toHaveLength(1);
    expect(within(dubbing).getByRole("button", { name: "Audio original" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(dubbing).toHaveTextContent("Este título tiene un solo audio.");
    const subtitles = within(panel).getByRole("region", { name: "Subtítulos" });
    expect(within(subtitles).getByRole("button", { name: "Desactivados" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(subtitles).toHaveTextContent("Este título no trae subtítulos.");
  });

  it("elige doblaje y subtítulos, y recuerda los idiomas", async () => {
    const stream = fakeStream(DUBBED);
    renderPlayer();
    await simulatePlaying();
    fireEvent.click(screen.getByRole("button", { name: "Audio y subtítulos" }));
    const panel = screen.getByRole("dialog", { name: "Audio y subtítulos" });

    await act(async () => {
      fireEvent.click(within(panel).getByRole("button", { name: "Español (Latinoamérica)" }));
    });
    expect(stream.selectAudio).toHaveBeenCalledWith("es");
    expect(within(panel).getByRole("button", { name: "Español (Latinoamérica)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await act(async () => {
      fireEvent.click(within(panel).getByRole("button", { name: "Inglés [CC]" }));
    });
    expect(stream.selectText).toHaveBeenLastCalledWith("2");
    expect(getPlaybackPrefs()).toMatchObject({ audio: "es-419", text: "en" });

    await act(async () => {
      fireEvent.click(within(panel).getByRole("button", { name: "Desactivados" }));
    });
    expect(stream.selectText).toHaveBeenLastCalledWith(null);
    expect(getPlaybackPrefs().text).toBeNull();
  });

  it("le pasa al stream los idiomas guardados y los subtítulos de respaldo", async () => {
    setPlaybackPrefs({ audio: "es-419", text: "en" });
    fakeStream(DUBBED);
    renderPlayer();
    await simulatePlaying();
    const options = vi.mocked(attachStream).mock.calls.at(-1)?.[2];
    expect(options).toMatchObject({ preferredAudio: "es-419", preferredText: "en" });
    expect(options?.fallbackText?.map((item) => item.language)).toEqual(["es", "en"]);
  });

  it("C prende los subtítulos en el idioma de la app y los apaga", async () => {
    const stream = fakeStream(DUBBED);
    renderPlayer();
    await simulatePlaying();
    await act(async () => {
      fireEvent.keyDown(window, { key: "c" });
    });
    expect(stream.selectText).toHaveBeenLastCalledWith("1");
    await act(async () => {
      fireEvent.keyDown(window, { key: "c" });
    });
    expect(stream.selectText).toHaveBeenLastCalledWith(null);
  });

  it("cambia el tamaño y el fondo de los subtítulos y los guarda", async () => {
    fakeStream(DUBBED);
    renderPlayer();
    await simulatePlaying();
    const player = document.querySelector<HTMLElement>("[data-player]")!;
    expect(player.dataset.subtitleSize).toBe("m");
    expect(player.dataset.subtitleBackground).toBe("semi");

    fireEvent.click(screen.getByRole("button", { name: "Audio y subtítulos" }));
    const panel = screen.getByRole("dialog", { name: "Audio y subtítulos" });
    fireEvent.click(within(panel).getByRole("button", { name: "Tamaño: Grande" }));
    fireEvent.click(within(panel).getByRole("button", { name: "Fondo: Sólido" }));
    expect(player.dataset.subtitleSize).toBe("l");
    expect(player.dataset.subtitleBackground).toBe("solid");
    expect(JSON.parse(window.localStorage.getItem(SUBTITLES_KEY) ?? "null")).toEqual({
      size: "l",
      background: "solid",
    });
  });
});

describe("texto del subtítulo en pantalla", () => {
  it("sigue lo que dibuja Shaka en su contenedor", async () => {
    const video = document.createElement("video");
    const host = document.createElement("div");
    const drawn = document.createElement("div");
    drawn.className = "shaka-text-container";
    host.append(drawn);
    const { result } = renderHook(() => useActiveCueText(video, { current: host }));
    expect(result.current).toBe("");

    await act(async () => {
      drawn.innerHTML = "<div><span>Hola,   mundo.</span></div>";
      await Promise.resolve();
    });
    expect(result.current).toBe("Hola, mundo.");

    await act(async () => {
      drawn.innerHTML = "";
      await Promise.resolve();
    });
    expect(result.current).toBe("");
  });
});
