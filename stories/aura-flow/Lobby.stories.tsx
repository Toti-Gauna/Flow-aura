import { useEffect, useMemo, useState } from "react";

import { BoardScreen } from "@/components/games/aura-flow/board-screen";
import { JoinForm } from "@/components/games/aura-flow/join-form";
import { JoinQr } from "@/components/games/aura-flow/join-qr";
import { RoomCode } from "@/components/games/aura-flow/room-code";
import { SettingsPanel } from "@/components/games/aura-flow/settings-panel";
import { AuraFlowRuntimeContext } from "@/components/games/aura-flow/use-aura-flow";
import { AuraFlowClient } from "@/lib/games/aura-flow/client/session";
import { createMemoryStore, storageKeys } from "@/lib/games/aura-flow/client/storage";
import type { Settings } from "@/lib/games/aura-flow/protocol";
import { createMemoryHub } from "@/lib/games/aura-flow/realtime/memory-transport";
import { DEFAULT_SETTINGS } from "@/lib/games/aura-flow/state-machine";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Aura Flow/Lobby",
});

export default meta;

export const CodigoDeSala = meta.story({
  render: () => (
    <div className="flex flex-col gap-8">
      <RoomCode code="KWTR" />
      <RoomCode code="KWTR" size="md" />
    </div>
  ),
});

export const QR = meta.story({
  render: () => (
    <div className="size-80 p-6">
      <JoinQr url="http://192.168.0.10:3000/j/KWTR" label="Código QR para entrar a la sala KWTR" />
    </div>
  ),
});

function SettingsDemo({ compact }: { compact: boolean }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  return (
    <div className={compact ? "w-[60rem]" : "w-96"}>
      <SettingsPanel
        settings={settings}
        playerCount={4}
        editable
        compact={compact}
        onChange={(patch) => setSettings((current) => ({ ...current, ...patch }))}
      />
    </div>
  );
}

export const Ajustes = meta.story({ render: () => <SettingsDemo compact={false} /> });

export const AjustesTV = meta.story({ render: () => <SettingsDemo compact /> });

export const AjustesSoloLectura = meta.story({
  render: () => (
    <SettingsPanel
      settings={DEFAULT_SETTINGS}
      playerCount={4}
      editable={false}
      onChange={() => {}}
    />
  ),
});

export const FormularioDeEntrada = meta.story({
  globals: { viewport: { value: "mobile" } },
  render: () => (
    <JoinForm code="KWTR" initialProfile={{ name: "Sofi", color: 1 }} onSubmit={() => {}} />
  ),
});

export const SalaLlena = meta.story({
  globals: { viewport: { value: "mobile" } },
  render: () => <JoinForm code="KWTR" error="La sala está llena" onSubmit={() => {}} />,
});

const SIMULATED = [
  { name: "Ana", color: 2 },
  { name: "Beto", color: 4 },
  { name: "Caro", color: 5 },
  { name: "Dani", color: 3 },
];

/**
 * Pizarra completa contra el servidor en memoria: la misma lógica que el servicio real.
 * Cuatro celulares simulados entran de a uno y el último se desconecta (presencia).
 */
function LiveBoard() {
  const { runtime, hub, boardStore } = useMemo(() => {
    const hub = createMemoryHub();
    const boardStore = createMemoryStore();
    return {
      hub,
      boardStore,
      runtime: { createTransport: () => hub.connect(), createStore: () => boardStore },
    };
  }, []);

  useEffect(() => {
    const phones: AuraFlowClient[] = [];
    const timers = SIMULATED.map((profile, index) =>
      window.setTimeout(
        () => {
          const raw = boardStore.get(storageKeys.board);
          if (!raw) return;
          const { code } = JSON.parse(raw) as { code: string };
          const phone = new AuraFlowClient({
            transport: hub.connect(),
            store: createMemoryStore(),
            intent: { kind: "player", code },
          });
          phone.start();
          phone.join(profile);
          phones.push(phone);
        },
        900 * (index + 1),
      ),
    );
    timers.push(window.setTimeout(() => phones.at(-1)?.stop(), 900 * (SIMULATED.length + 2)));
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      phones.forEach((phone) => phone.dispose());
      hub.dispose();
    };
  }, [hub, boardStore]);

  return (
    <AuraFlowRuntimeContext value={runtime}>
      <BoardScreen />
    </AuraFlowRuntimeContext>
  );
}

export const PizarraEnVivo = meta.story({
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "tv" } },
  render: () => <LiveBoard />,
});
