import { expect } from "storybook/test";

import { toastsFor } from "@/components/gamification/gamification-toasts";
import { AchievementsSection } from "@/components/gamification/hub-achievements";
import { SeasonPassSection } from "@/components/gamification/hub-pass";
import { QuestsSection } from "@/components/gamification/hub-quests";
import { LevelOrb } from "@/components/gamification/level-orb";
import { PartyOverlay } from "@/components/party/party-overlay";
import { ACHIEVEMENTS, QUESTS } from "@/lib/gamification/catalog";
import { demoState, type DemoTitle } from "@/lib/gamification/demo";
import { LEVEL_TIERS } from "@/lib/gamification/levels";

import preview from "../../.storybook/preview";

/**
 * Fase 10: el orbe de nivel por rango, las secciones del Aura Hub con el historial demo, los
 * avisos de progreso y la capa de Watch Party sobre el player.
 */
const meta = preview.meta({
  title: "Gamificación/Aura Hub y Watch Party",
  component: LevelOrb,
});

export default meta;

const NOW = new Date(2026, 11, 9, 15).getTime();
const TITLES: DemoTitle[] = Array.from({ length: 16 }, (_, index) => ({
  slug: `titulo-${index}`,
  name: `Título ${index + 1}`,
  type: index % 3 === 0 ? "movie" : "series",
  genres: [["drama"], ["comedia"], ["documental"], ["terror"], ["animacion"]][index % 5] ?? [],
}));
const STATE = demoState("principal", NOW, TITLES);

export const OrbePorRango = meta.story({
  name: "Orbe por rango",
  render: () => (
    <ul className="flex flex-wrap gap-6" aria-label="Rangos">
      {LEVEL_TIERS.map((tier, index) => (
        <li key={tier.key} className="flex flex-col items-center gap-2">
          <LevelOrb
            level={tier.from}
            progress={(index + 1) / 7}
            tier={tier}
            mode="2d"
            className="w-28"
          />
          <span className="text-caption text-text-secondary">{tier.name.es}</span>
        </li>
      ))}
    </ul>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("listitem")).toHaveLength(LEVEL_TIERS.length);
  },
});

export const Misiones = meta.story({
  render: () => <QuestsSection state={STATE} now={NOW} />,
});

export const PaseDeTemporada = meta.story({
  name: "Pase de temporada",
  render: () => <SeasonPassSection state={STATE} now={NOW} />,
});

export const Logros = meta.story({
  render: () => <AchievementsSection state={STATE} />,
});

export const Avisos = meta.story({
  render: () => {
    const items = toastsFor({
      accepted: true,
      reason: null,
      xp: 0,
      level: 6,
      achievements: [ACHIEVEMENTS[0]!],
      quests: [QUESTS[0]!],
      cards: [7],
      streak: 7,
      freezesUsed: 0,
      freezesEarned: 1,
      rewards: [],
    });
    return (
      <ul className="flex max-w-sm flex-col gap-2" aria-label="Avisos">
        {items.map((item) => (
          <li
            key={item.title}
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-surface-2 p-3"
          >
            <span
              className="grid size-10 place-items-center rounded-full"
              style={{ backgroundColor: `${item.color}33`, color: item.color }}
            >
              <item.icon aria-hidden className="size-5" />
            </span>
            <span className="flex flex-col">
              <span className="font-semibold">{item.title}</span>
              <span className="text-caption text-text-secondary">{item.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    );
  },
});

const MEMBERS = [
  { id: "m-anfitrion", name: "Principal", color: "#00ddb3", host: true },
  { id: "m-invitado", name: "Familia", color: "#fb923c", host: false },
  { id: "m-otro", name: "Kids", color: "#a3e635", host: false },
];

export const WatchParty = meta.story({
  name: "Watch Party (anfitrión)",
  render: () => (
    <div className="relative h-[34rem] w-[60rem] overflow-hidden rounded-xl border border-white/10 bg-black">
      <PartyOverlay
        code="482913"
        host
        phase="live"
        members={MEMBERS}
        reactions={[
          { id: 1, kind: "fuego", color: "#fb923c", lane: 0.2 },
          { id: 2, kind: "risa", color: "#a3e635", lane: 0.7 },
        ]}
        hostMember={MEMBERS[0]!}
        controlsVisible
        onReact={() => undefined}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("3 personas");
    await expect(canvas.getByRole("group", { name: "Reacciones" })).toBeVisible();
  },
});

export const WatchPartyTerminada = meta.story({
  name: "Watch Party (terminó)",
  render: () => (
    <div className="relative h-[28rem] w-[40rem] overflow-hidden rounded-xl border border-white/10 bg-black">
      <PartyOverlay
        code="482913"
        host={false}
        phase="ended"
        members={[MEMBERS[1]!]}
        reactions={[]}
        hostMember={null}
        controlsVisible
        onReact={() => undefined}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alertdialog")).toHaveTextContent("La Watch Party terminó");
  },
});
