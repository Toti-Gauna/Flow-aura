import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VideoPlayer } from "@/components/player/video-player";
import { UIProvider } from "@/components/ui/provider";
import { SIGNS_STORAGE_KEY } from "@/lib/signs/prefs";

import { FakeRecognition, installFakeSpeech, removeFakeSpeech } from "../voice/fake-speech";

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

function renderPlayer() {
  return render(
    <UIProvider reducedMotion="always">
      <VideoPlayer
        src="https://example.test/video.mp4"
        title="Distrito Neón"
        palette={PALETTE}
        onExit={() => undefined}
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
}

const interpreter = () => document.querySelector("[data-sign-interpreter]");

describe("Señas en el player", () => {
  beforeEach(() => {
    window.localStorage.clear();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    removeFakeSpeech();
  });

  it("no se prende sola; el botón la prende y lo recuerda", async () => {
    renderPlayer();
    await simulatePlaying();
    const toggle = screen.getByRole("button", { name: "Señas" });
    expect(interpreter()).toBeNull();

    fireEvent.click(toggle);
    await vi.waitFor(() => expect(interpreter()).not.toBeNull(), { timeout: 5000 });
    expect(JSON.parse(window.localStorage.getItem(SIGNS_STORAGE_KEY)!)).toMatchObject({
      enabled: true,
    });

    fireEvent.click(screen.getByRole("button", { name: "Señas" }));
    await vi.waitFor(() => expect(interpreter()).toBeNull());
    expect(JSON.parse(window.localStorage.getItem(SIGNS_STORAGE_KEY)!)).toMatchObject({
      enabled: false,
    });
  });

  it("sin subtítulos lo dice y ofrece señar desde el audio", async () => {
    renderPlayer();
    await simulatePlaying();
    fireEvent.click(screen.getByRole("button", { name: "Señas" }));
    await vi.waitFor(() => expect(interpreter()).not.toBeNull(), { timeout: 5000 });
    await vi.waitFor(
      () =>
        expect(
          screen.getByText("Este contenido no tiene subtítulos para pasar a señas"),
        ).toBeTruthy(),
      { timeout: 5000 },
    );
    // jsdom no reconoce voz ni capta audio: lo avisa en vez de ofrecer algo que no anda.
    expect(interpreter()?.textContent).toContain("Este navegador no reconoce voz");
  });

  it("con micrófono disponible ofrece «Señas desde el audio» y seña lo que se oye", async () => {
    installFakeSpeech();
    renderPlayer();
    await simulatePlaying();
    fireEvent.click(screen.getByRole("button", { name: "Señas" }));
    const useMic = await screen.findByRole(
      "button",
      { name: "Usar el micrófono" },
      { timeout: 5000 },
    );
    expect(screen.getByText("Señas desde el audio")).toBeTruthy();
    expect(FakeRecognition.instances).toHaveLength(0);

    fireEvent.click(useMic);
    // Antes de abrir el micrófono explica qué va a pasar y pide confirmación.
    expect(interpreter()?.textContent).toContain("Vamos a pedirte permiso para usar el micrófono");
    fireEvent.click(screen.getByRole("button", { name: "Prender el micrófono" }));
    await vi.waitFor(() => expect(FakeRecognition.instances).toHaveLength(1));
    expect(FakeRecognition.current.lang).toBe("es-AR");
    await vi.waitFor(() =>
      expect(document.querySelector("[data-sign-source-state=listening]")).not.toBeNull(),
    );

    act(() => FakeRecognition.current.say("hola gato", true));
    await vi.waitFor(
      () =>
        expect(
          interpreter()?.querySelector("[data-sign-caption]")?.getAttribute("data-sign-caption"),
        ).toBe("hola"),
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: "Dejar de usar el audio" }));
    await vi.waitFor(() => expect(FakeRecognition.current.aborted).toBe(true));
  });
});
