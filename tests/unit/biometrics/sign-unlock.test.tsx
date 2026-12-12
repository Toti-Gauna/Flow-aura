import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SignEnroll, SignUnlock } from "@/components/biometrics/sign-unlock";
import { emitHandFrame, setCameraState } from "@/components/gestures/hand-bus";
import type * as Crypto from "@/lib/accounts/crypto";
import { verifySecret } from "@/lib/accounts/crypto";
import {
  biometricAttempts,
  loadBiometrics,
  resetBiometricsCache,
  saveSigns,
} from "@/lib/biometrics";
import { encodeSigns, type HandLandmarks, type Sign } from "@/lib/gestures";

import { hand } from "../gestures/synthetic-hand";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, back: () => {} }),
  usePathname: () => "/perfiles",
  useSearchParams: () => new URLSearchParams(),
}));
// El visor de la cámara no hace falta: jsdom no reproduce video.
vi.mock("@/components/biometrics/sensor-viewport", () => ({
  SensorViewport: ({ status }: { status?: string }) => <div data-testid="sensor">{status}</div>,
}));
// Un hash rápido con el mismo contrato (el real hace 100.000 vueltas de PBKDF2).
vi.mock("@/lib/accounts/crypto", async (original) => {
  const real = await original<typeof Crypto>();
  return {
    ...real,
    hashSecret: (secret: string) => real.hashSecret(secret, 10),
  };
});

const PROFILE = "perfil-1";

const SHAPES: Partial<Record<Sign, HandLandmarks>> = {
  fist: hand({ up: [false, false, false, false, false] }),
  peace: hand({ up: [false, true, true, false, false] }),
  one: hand({ up: [false, true, false, false, false] }),
  open: hand({ up: [true, true, true, true, true] }),
};

let clock = 1000;

function frame(hands: HandLandmarks[]) {
  clock += 50;
  act(() => emitHandFrame({ hands, world: [], gestures: [], right: [], t: clock, aspect: 4 / 3 }));
}

/** Sostiene una seña un segundo y después baja la mano. */
function make(sign: Sign) {
  const shape = SHAPES[sign];
  if (!shape) throw new Error(`Sin forma para ${sign}`);
  for (let i = 0; i < 20; i++) frame([shape]);
  for (let i = 0; i < 5; i++) frame([]);
}

beforeEach(() => {
  window.localStorage.clear();
  resetBiometricsCache();
  // La cámara de los gestos ya está prendida: las señas usan sus cuadros.
  setCameraState("on", { active: true, getTracks: () => [] } as unknown as MediaStream);
});

afterEach(() => {
  cleanup();
  setCameraState("off", null);
});

describe("contraseña con señas", () => {
  it("se registra haciendo la secuencia dos veces y guarda solo su hash", async () => {
    const onDone = vi.fn();
    render(<SignEnroll profileId={PROFILE} onDone={onDone} onCancel={() => {}} />);

    make("fist");
    make("peace");
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
    make("one");
    act(() => screen.getByRole("button", { name: "Continuar" }).click());
    expect(screen.getByText("Repetila para confirmar")).toBeInTheDocument();

    // Una secuencia distinta no confirma.
    make("fist");
    make("one");
    make("peace");
    expect(screen.getByText("No es la misma secuencia. Probá de nuevo.")).toBeInTheDocument();
    expect(loadBiometrics(PROFILE).signs).toBeUndefined();

    make("fist");
    make("peace");
    make("one");
    await waitFor(() => expect(loadBiometrics(PROFILE).signs).toBeDefined());
    const saved = loadBiometrics(PROFILE).signs!;
    expect(saved.length).toBe(3);
    expect(saved.hash).not.toContain("fist");
    expect(await verifySecret(encodeSigns(["fist", "peace", "one"]), saved.hash)).toBe(true);
    await waitFor(() => screen.getByRole("button", { name: "Continuar" }));
    act(() => screen.getByRole("button", { name: "Continuar" }).click());
    expect(onDone).toHaveBeenCalled();
  });

  it("desbloquea con la secuencia correcta y cuenta la incorrecta como intento", async () => {
    const { hashSecret } = await import("@/lib/accounts/crypto");
    const hash = await hashSecret(encodeSigns(["peace", "fist", "open"]));
    saveSigns(PROFILE, { hash, length: 3 });
    const onPass = vi.fn();
    render(<SignUnlock profileId={PROFILE} onPass={onPass} />);

    make("fist");
    make("peace");
    make("open");
    await waitFor(() =>
      expect(
        screen.getByText("Esa no es la contraseña con señas de este perfil."),
      ).toBeInTheDocument(),
    );
    expect(onPass).not.toHaveBeenCalled();
    expect(biometricAttempts(PROFILE).failures).toBe(1);
    // No dice qué señas leyó.
    expect(document.body.textContent).not.toMatch(/Puño|Paz|Mano abierta/);

    act(() => screen.getByRole("button", { name: "Probar de nuevo" }).click());
    make("peace");
    make("fist");
    make("open");
    await waitFor(() => expect(onPass).toHaveBeenCalled(), { timeout: 3000 });
    expect(biometricAttempts(PROFILE).failures).toBe(0);
  });

  it("sin contraseña registrada no lee nada y lo dice", () => {
    render(<SignUnlock profileId={PROFILE} onPass={() => {}} />);
    expect(
      screen.getByText("Este perfil no tiene una contraseña con señas en este dispositivo."),
    ).toBeInTheDocument();
  });
});
