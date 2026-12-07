import {
  AuraMeter,
  GuessFeed,
  HintTokens,
  ResultsSummary,
  Sparks,
} from "@/components/games/aura-flow/game-pieces";
import type { FeedEntry } from "@/lib/games/aura-flow/client/session";
import type { PlayerView, RoomView, TeamView } from "@/lib/games/aura-flow/protocol";
import { DEFAULT_SETTINGS } from "@/lib/games/aura-flow/state-machine";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Aura Flow/Partida",
});

export default meta;

const players: PlayerView[] = [
  { id: "a", name: "Ana", color: 2, connected: true, isHost: true, timesDrawn: 1 },
  { id: "b", name: "Beto", color: 4, connected: true, isHost: false, timesDrawn: 1 },
  { id: "c", name: "Caro", color: 5, connected: true, isHost: false, timesDrawn: 0 },
];

const feed: FeedEntry[] = [
  { id: 1, kind: "guess", playerId: "b", text: "un dinosaurio", near: false },
  { id: 2, kind: "guess", playerId: "c", text: "barcx", near: true },
  { id: 3, kind: "hint", mask: "b____" },
  { id: 4, kind: "cheat", count: 1, needed: 2 },
  { id: 5, kind: "solved", playerId: "b", points: 117 },
];

const team: TeamView = {
  aura: 640,
  maxAura: 1100,
  sparks: 2,
  hintsLeft: 1,
  combo: 3,
  bestCombo: 3,
  solvedCount: 4,
  playedCount: 5,
  stars: 1,
};

export const Intentos = meta.story({
  render: () => (
    <div className="w-[30rem]">
      <GuessFeed feed={feed} players={players} drawerId="a" size="xl" />
    </div>
  ),
});

export const IntentosEnElCelular = meta.story({
  globals: { viewport: { value: "mobile" } },
  render: () => <GuessFeed feed={feed.slice(0, 3)} players={players} drawerId="a" />,
});

export const AuraDelEquipo = meta.story({
  render: () => (
    <div className="flex w-[30rem] flex-col gap-8 text-title">
      <AuraMeter team={team} size="xl" />
      <AuraMeter team={{ ...team, aura: 1100, combo: 0 }} />
      <div className="flex gap-8">
        <Sparks count={team.sparks} />
        <HintTokens left={team.hintsLeft} />
      </div>
    </div>
  ),
});

function resultsView(stars: number | null): RoomView {
  return {
    code: "KWTR",
    phase: "RESULTS",
    phaseEndsAt: null,
    serverNow: 0,
    settings: DEFAULT_SETTINGS,
    hostId: "a",
    you: null,
    role: "board",
    players,
    round: null,
    team: { ...team, stars },
    roundsPlayed: 6,
    totalRounds: 6,
    result: {
      mode: stars === null ? "marathon" : "classic",
      aura: 980,
      maxAura: 1300,
      stars,
      solvedCount: 5,
      playedCount: 6,
      bestCombo: 4,
      roundsPlayed: 6,
    },
  };
}

export const Resultados = meta.story({
  render: () => <ResultsSummary view={resultsView(2)} size="xl" />,
});

export const ResultadosMaraton = meta.story({
  render: () => <ResultsSummary view={resultsView(null)} />,
});
