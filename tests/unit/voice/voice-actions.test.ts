import { describe, expect, it } from "vitest";

import { isVideoPlaying, matchesTitle, searchHref } from "@/components/voice/voice-actions";

describe("acciones de voz", () => {
  it("searchHref arma la ruta de búsqueda con el texto dicho", () => {
    expect(searchHref("comedias")).toBe("/search?q=comedias");
    expect(searchHref("Distrito Neón")).toBe("/search?q=Distrito%20Ne%C3%B3n");
  });

  it("matchesTitle: el primer resultado es el título pedido si empieza con lo dicho", () => {
    expect(matchesTitle("Distrito Neón", "distrito neon")).toBe(true);
    expect(matchesTitle("Distrito Neón, serie, 2026, nuevo", "Distrito Neón")).toBe(true);
    expect(matchesTitle("Dune: Parte Dos", "dune")).toBe(true);
    // Palabras enteras: "dun" no es "Dune".
    expect(matchesTitle("Dune", "dun")).toBe(false);
    expect(matchesTitle("El Distrito", "distrito")).toBe(false);
    expect(matchesTitle("Dune", "")).toBe(false);
    expect(matchesTitle("Dune", "¡!")).toBe(false);
  });

  it("isVideoPlaying: solo un video con sonido que está corriendo", () => {
    expect(isVideoPlaying()).toBe(false);
    const video = document.createElement("video");
    let paused = true;
    Object.defineProperty(video, "paused", { get: () => paused });
    document.body.append(video);
    expect(isVideoPlaying()).toBe(false);
    paused = false;
    expect(isVideoPlaying()).toBe(true);
    video.muted = true;
    expect(isVideoPlaying()).toBe(false);
    video.muted = false;
    video.volume = 0;
    expect(isVideoPlaying()).toBe(false);
    video.volume = 1;
    // La cámara de los gestos no cuenta.
    const dock = document.createElement("div");
    dock.setAttribute("data-gesture-ui", "");
    dock.append(video);
    document.body.append(dock);
    expect(isVideoPlaying()).toBe(false);
    dock.remove();
  });
});
