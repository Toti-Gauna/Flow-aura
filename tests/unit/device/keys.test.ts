import { describe, expect, it } from "vitest";

import { remoteAction } from "@/lib/device";
import { isTextInput } from "@/lib/device/keys";

describe("teclas del control remoto", () => {
  it("Back en teclado, Tizen y webOS", () => {
    expect(remoteAction({ key: "Escape" })).toBe("back");
    expect(remoteAction({ key: "Backspace" })).toBe("back");
    expect(remoteAction({ key: "GoBack" })).toBe("back");
    expect(remoteAction({ key: "Unidentified", keyCode: 10009 })).toBe("back");
    expect(remoteAction({ keyCode: 461 })).toBe("back");
  });

  it("media, canales y colores por nombre o por código", () => {
    expect(remoteAction({ key: "MediaPlayPause" })).toBe("play-pause");
    expect(remoteAction({ keyCode: 10252 })).toBe("play-pause");
    expect(remoteAction({ keyCode: 417 })).toBe("fast-forward");
    expect(remoteAction({ keyCode: 412 })).toBe("rewind");
    expect(remoteAction({ key: "ChannelUp" })).toBe("channel-up");
    expect(remoteAction({ keyCode: 428 })).toBe("channel-down");
    expect(remoteAction({ key: "PageDown" })).toBe("channel-down");
    expect(remoteAction({ key: "ColorF0Red" })).toBe("red");
    expect(remoteAction({ keyCode: 406 })).toBe("blue");
  });

  it("las flechas, Enter y letras no son acciones del control", () => {
    expect(remoteAction({ key: "ArrowLeft", keyCode: 37 })).toBeNull();
    expect(remoteAction({ key: "Enter", keyCode: 13 })).toBeNull();
    expect(remoteAction({ key: "a", keyCode: 65 })).toBeNull();
  });

  it("detecta campos de texto (Backspace borra, no vuelve)", () => {
    const input = document.createElement("input");
    const checkbox = Object.assign(document.createElement("input"), { type: "checkbox" });
    expect(isTextInput(input)).toBe(true);
    expect(isTextInput(document.createElement("textarea"))).toBe(true);
    expect(isTextInput(checkbox)).toBe(false);
    expect(isTextInput(document.createElement("button"))).toBe(false);
  });
});
