/**
 * Seed de Flow Aura (idempotente: se puede correr las veces que haga falta).
 *   - 120 títulos con temporadas y episodios (catálogo mock, arte propio)
 *   - 20 canales con 7 días de grilla desde hoy
 *   - 60 logros, 30 misiones, pase de temporada y cartas coleccionables
 * Las imágenes se guardan con rutas relativas al sitio: la app les antepone el basePath.
 */
import { catalog } from "@/lib/content/mock/catalog";
import { CHANNELS } from "@/lib/content/mock/channels";
import { daySchedule, localDayKey, localMidnight } from "@/lib/content/mock/epg";
import type { Title } from "@/lib/content/types";
import { createPrismaClient } from "@/lib/db/client";
import {
  ACHIEVEMENTS,
  QUESTS,
  SEASON_PASS,
  SEASON_PASS_REWARDS,
  type Rarity,
} from "@/lib/gamification/catalog";

const EPG_DAYS = 7;
const CARD_COUNT = 40;
const DAY = 86_400_000;

const TITLE_TYPE = { movie: "MOVIE", series: "SERIES", special: "SPECIAL" } as const;

const prisma = createPrismaClient();

function titleData(title: Title) {
  return {
    slug: title.slug,
    type: TITLE_TYPE[title.type],
    name: title.name,
    tagline: title.tagline,
    synopsis: title.synopsis,
    genres: title.genres,
    maturity: title.maturity,
    score: title.score,
    year: title.year,
    releaseDate: new Date(`${title.releaseDate}T00:00:00Z`),
    durationMinutes: title.durationMinutes,
    qualities: title.qualities,
    palette: [...title.palette],
    posterUrl: title.images.poster,
    backdropUrl: title.images.backdrop,
    logoUrl: title.images.logo,
    depthMapUrl: title.images.depthMap,
    trailerUrl: title.trailerUrl,
    streamUrl: title.streamUrl,
    isKids: title.isKids,
    isNew: title.isNew,
    comingSoon: title.comingSoon,
    popularity: title.popularity,
    source: "mock",
    externalId: title.slug,
    cast: title.cast,
  };
}

async function seedCatalog() {
  for (const { title, seasons } of catalog()) {
    const data = titleData(title);
    await prisma.title.upsert({
      where: { id: title.id },
      create: { id: title.id, ...data },
      update: data,
    });
    for (const season of seasons) {
      const seasonData = { titleId: title.id, number: season.number, name: season.name };
      await prisma.season.upsert({
        where: { id: season.id },
        create: { id: season.id, ...seasonData },
        update: seasonData,
      });
      for (const episode of season.episodes) {
        const episodeData = {
          seasonId: season.id,
          number: episode.number,
          name: episode.name,
          synopsis: episode.synopsis,
          durationMinutes: episode.durationMinutes,
          stillUrl: episode.still,
          streamUrl: episode.streamUrl,
        };
        await prisma.episode.upsert({
          where: { id: episode.id },
          create: { id: episode.id, ...episodeData },
          update: episodeData,
        });
      }
    }
  }
}

async function seedChannels() {
  const titles = catalog().map((entry) => entry.title);
  const idBySlug = new Map(titles.map((title) => [title.slug, title.id]));
  const firstDay = localDayKey(new Date());
  const start = localMidnight(firstDay);
  const days = Array.from({ length: EPG_DAYS }, (_, i) =>
    localDayKey(new Date(start.getTime() + i * DAY + DAY / 2)),
  );

  for (const channel of CHANNELS) {
    const data = {
      slug: channel.slug,
      number: channel.number,
      name: channel.name,
      category: channel.category,
      palette: [...channel.palette],
      logoUrl: channel.logo,
      streamUrl: channel.streamUrl,
    };
    await prisma.channel.upsert({
      where: { id: channel.id },
      create: { id: channel.id, ...data },
      update: data,
    });

    // La grilla se regenera entera para la ventana: ningún dato de usuario apunta a Program.
    const programs = days.flatMap((day) => daySchedule(channel, day, titles));
    await prisma.$transaction([
      prisma.program.deleteMany({ where: { channelId: channel.id } }),
      prisma.program.createMany({
        data: programs.map((program) => ({
          id: program.id,
          channelId: channel.id,
          titleId: program.titleSlug ? (idBySlug.get(program.titleSlug) ?? null) : null,
          name: program.name,
          synopsis: program.synopsis,
          genre: program.genre,
          startsAt: new Date(program.startsAt),
          endsAt: new Date(program.endsAt),
        })),
      }),
    ]);
  }
}

async function seedGamification() {
  for (const { key, ...data } of ACHIEVEMENTS) {
    await prisma.achievement.upsert({ where: { key }, create: { key, ...data }, update: data });
  }
  for (const { key, ...data } of QUESTS) {
    await prisma.quest.upsert({ where: { key }, create: { key, ...data }, update: data });
  }

  const startsAt = localMidnight(localDayKey(new Date()));
  const pass = await prisma.seasonPass.upsert({
    where: { slug: SEASON_PASS.slug },
    create: {
      slug: SEASON_PASS.slug,
      name: SEASON_PASS.name,
      tiers: SEASON_PASS.tiers,
      startsAt,
      endsAt: new Date(startsAt.getTime() + SEASON_PASS.days * DAY),
    },
    update: { name: SEASON_PASS.name, tiers: SEASON_PASS.tiers },
  });
  for (const reward of SEASON_PASS_REWARDS) {
    const data = { kind: reward.kind, label: reward.label };
    await prisma.seasonPassReward.upsert({
      where: {
        seasonPassId_tier_premium: {
          seasonPassId: pass.id,
          tier: reward.tier,
          premium: reward.premium,
        },
      },
      create: { seasonPassId: pass.id, tier: reward.tier, premium: reward.premium, ...data },
      update: data,
    });
  }

  // Una carta por cada uno de los títulos más populares; la rareza sube con el ranking.
  const top = catalog()
    .map((entry) => entry.title)
    .filter((title) => !title.comingSoon)
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, CARD_COUNT);
  for (const [rank, title] of top.entries()) {
    const rarity: Rarity =
      rank < 3 ? "LEGENDARY" : rank < 10 ? "EPIC" : rank < 22 ? "RARE" : "COMMON";
    const data = { name: title.name, rarity, titleId: title.id, palette: [...title.palette] };
    await prisma.collectibleCard.upsert({
      where: { key: `carta-${title.slug}` },
      create: { key: `carta-${title.slug}`, ...data },
      update: data,
    });
  }
}

async function main() {
  const started = Date.now();
  await seedCatalog();
  await seedChannels();
  await seedGamification();
  const [titles, episodes, channels, programs, achievements, quests, cards] = await Promise.all([
    prisma.title.count(),
    prisma.episode.count(),
    prisma.channel.count(),
    prisma.program.count(),
    prisma.achievement.count(),
    prisma.quest.count(),
    prisma.collectibleCard.count(),
  ]);
  console.log(
    `Seed listo en ${((Date.now() - started) / 1000).toFixed(1)} s: ${titles} títulos, ${episodes} episodios, ` +
      `${channels} canales, ${programs} programas, ${achievements} logros, ${quests} misiones, ${cards} cartas.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
