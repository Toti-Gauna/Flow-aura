"use client";

import {
  BookOpen,
  Bot,
  Boxes,
  Check,
  CircleCheck,
  Clapperboard,
  Cloud,
  CodeXml,
  Clock,
  FolderGit2,
  FileText,
  Gamepad2,
  Gem,
  Hand,
  HandHeart,
  Mic,
  Minus,
  MonitorPlay,
  Palette,
  PencilLine,
  Play,
  Quote,
  Rocket,
  RadioTower,
  Smartphone,
  SquareTerminal,
  Swords,
  Tv,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { AuraLogo } from "@/components/brand/aura-logo";
import { JoinQr } from "@/components/games/aura-flow/join-qr";
import type { Locale } from "@/lib/i18n/locales";
import { PITCH, type PitchCopy } from "@/lib/pitch/content";
import { DIAGRAM_LAYOUTS } from "@/lib/pitch/diagram";
import { FEATURES_PER_SLIDE, type PitchSlide } from "@/lib/pitch/slides";
import { cn } from "@/lib/utils/cn";

import { FlowDiagram } from "./flow-diagram";
import {
  CalmContext,
  Card,
  cardTitleClass,
  Highlight,
  IconBadge,
  Index,
  Reveal,
  SlideHeader,
  slideTitleClass,
} from "./slide-parts";

const PILLAR_ICONS: readonly LucideIcon[] = [Play, Gamepad2, HandHeart];
const FEATURE_ICONS: readonly LucideIcon[] = [
  Palette,
  Tv,
  MonitorPlay,
  RadioTower,
  Hand,
  Mic,
  Smartphone,
  Swords,
  HandHeart,
];
const VALUE_ICONS: readonly LucideIcon[] = [Gem, Clock, Users, HandHeart, Boxes, Zap];

/** Píldora chica sobre vidrio (documentos, tecnologías). */
const chip =
  "rounded-full bg-white/6 px-3 py-1.5 text-caption font-medium text-text-primary inset-ring inset-ring-white/10";

export interface PitchSlideViewProps {
  slide: PitchSlide;
  copy: PitchCopy;
  locale: Locale;
  /** Movimiento reducido o equipo `lite`: solo fundidos. */
  calm: boolean;
}

/** Contenido de una diapositiva según su tipo. */
export function PitchSlideView({ slide, copy, locale, calm }: PitchSlideViewProps) {
  return <CalmContext value={calm}>{renderSlide(slide, copy, locale, calm)}</CalmContext>;
}

function renderSlide(slide: PitchSlide, copy: PitchCopy, locale: Locale, calm: boolean) {
  switch (slide.kind) {
    case "opening":
      return <Opening copy={copy} calm={calm} />;
    case "opportunity":
      return <Opportunity copy={copy} />;
    case "proposal":
      return <Proposal copy={copy} />;
    case "features":
      return <Features copy={copy} start={slide.start} part={slide.part} parts={slide.parts} />;
    case "diagram":
      return <Diagram copy={copy} index={slide.index} />;
    case "cloud":
      return <CloudWork copy={copy} />;
    case "agents":
      return <Agents copy={copy} calm={calm} />;
    case "repos":
      return <Repos copy={copy} />;
    case "stack":
      return <Stack copy={copy} />;
    case "prompts":
      return <Prompts copy={copy} />;
    case "quality":
      return <Quality copy={copy} />;
    case "value":
      return <Value copy={copy} />;
    case "comparison":
      return <Comparison copy={copy} />;
    case "roadmap":
      return <Roadmap copy={copy} />;
    case "reception":
      return <Reception copy={copy} />;
    case "closing":
      return <Closing copy={copy} locale={locale} />;
  }
}

/** Sobretítulo de un capítulo: "03 · Equipo de agentes de IA". */
function chapterEyebrow(copy: PitchCopy, id: keyof PitchCopy["chapters"], section?: string) {
  const chapter = copy.chapters[id];
  return (
    <>
      {chapter.number} · {section ?? chapter.title}
    </>
  );
}

/* ---------- Apertura ---------- */

function Opening({ copy, calm }: { copy: PitchCopy; calm: boolean }) {
  const chapters = Object.values(copy.chapters);
  return (
    <div className="relative flex flex-col items-center gap-5 text-center">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[8%] top-0 -z-10 h-[62%] aura-light opacity-80"
      />
      <Reveal className="w-[min(34rem,80vw)] tv:w-[24rem]">
        <AuraLogo title={copy.ui.flowAura} animated={!calm} className="w-full" />
      </Reveal>
      <Reveal as="p" className="mt-4 eyebrow text-aura-1">
        {copy.opening.eyebrow}
      </Reveal>
      <Reveal as="h3" className={slideTitleClass}>
        <Highlight value={copy.opening.subtitle} />
      </Reveal>
      <Reveal as="p" className="max-w-3xl text-lead text-text-secondary">
        {copy.opening.portfolio}
      </Reveal>
      <Reveal
        as="ol"
        aria-label={copy.ui.agenda}
        className="mt-6 grid w-full max-w-6xl gap-3 text-left sm:grid-cols-2 lg:grid-cols-4"
      >
        {chapters.map((chapter) => (
          <li key={chapter.number} className="glass-flat flex flex-col gap-1 rounded-lg p-4">
            <span className="text-aura font-mono text-caption font-semibold">{chapter.number}</span>
            <span className="font-display text-body font-semibold text-text-primary">
              {chapter.title}
            </span>
            <span className="text-caption text-text-secondary">{chapter.subtitle}</span>
          </li>
        ))}
      </Reveal>
    </div>
  );
}

/* ---------- La oportunidad ---------- */

function Opportunity({ copy }: { copy: PitchCopy }) {
  const { section, phrases } = copy.opportunity;
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 tv:max-w-6xl">
      <Reveal as="p" className="eyebrow text-aura-1">
        {section}
      </Reveal>
      {phrases.map((phrase, i) =>
        i === phrases.length - 1 ? (
          <Reveal
            key={phrase.text}
            as="h3"
            className="mt-2 font-display text-[clamp(2rem,1.2rem+3.4vw,4.5rem)] leading-[1.05] font-semibold tracking-[-0.025em] text-balance tv:text-[2.6rem]"
          >
            <Highlight value={phrase} />
          </Reveal>
        ) : (
          <Reveal
            key={phrase.text}
            as="p"
            className="font-display text-[clamp(1.25rem,0.95rem+1.3vw,2.25rem)] leading-tight text-text-secondary tv:text-[1.35rem]"
          >
            <Highlight value={phrase} />
          </Reveal>
        ),
      )}
    </div>
  );
}

/* ---------- La propuesta ---------- */

function Proposal({ copy }: { copy: PitchCopy }) {
  const { section, title, pillars } = copy.proposal;
  return (
    <>
      <SlideHeader eyebrow={section} title={title} />
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {pillars.map((pillar, i) => (
          <Card key={pillar.title} as="li" keyed={i === 0} className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <IconBadge icon={PILLAR_ICONS[i] ?? Play} />
              <Index value={i + 1} />
            </div>
            <h4 className="font-display text-title font-semibold">
              <span className="text-aura">{pillar.title}</span>
            </h4>
            <p className="text-lead text-text-secondary">{pillar.text}</p>
          </Card>
        ))}
      </ul>
    </>
  );
}

/* ---------- El producto ---------- */

function Features({
  copy,
  start,
  part,
  parts,
}: {
  copy: PitchCopy;
  start: number;
  part: number;
  parts: number;
}) {
  const chapter = copy.chapters.product;
  const features = copy.features.slice(start, start + FEATURES_PER_SLIDE);
  return (
    <>
      <SlideHeader
        eyebrow={chapterEyebrow(copy, "product")}
        aside={
          <span className="rounded-full bg-white/8 px-2.5 py-0.5 text-text-secondary tabular-nums">
            {part + 1}/{parts}
          </span>
        }
        title={{ text: chapter.subtitle, highlight: [] }}
      />
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {features.map((feature, i) => (
          <Card key={feature.text} as="li" className="flex flex-col gap-4">
            <IconBadge icon={FEATURE_ICONS[start + i] ?? Palette} />
            <h4 className={cardTitleClass}>
              <Highlight value={feature} />
            </h4>
            <p className="text-body text-text-secondary">{feature.body}</p>
            <ul className="mt-auto flex flex-col gap-2 border-t border-white/8 pt-4">
              {feature.points.map((point) => (
                <li key={point} className="flex items-start gap-2 text-caption text-text-primary">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-aura-1" />
                  {point}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </ul>
    </>
  );
}

/* ---------- Cómo funciona ---------- */

function Diagram({ copy, index }: { copy: PitchCopy; index: number }) {
  const text = copy.diagrams[index];
  const layout = DIAGRAM_LAYOUTS[index];
  if (!text || !layout) return null;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "how", text.section)} title={text} />
      <Reveal className="mt-6">
        <FlowDiagram layout={layout} text={text} ui={copy.ui} />
      </Reveal>
      {text.note && (
        <Reveal
          as="p"
          role="note"
          className="mx-auto mt-4 max-w-4xl rounded-lg border border-warning/50 bg-warning/8 px-4 py-2 text-center text-caption font-medium text-warning"
        >
          {text.note}
        </Reveal>
      )}
    </>
  );
}

/* ---------- Cómo lo construimos ---------- */

const LANE_ICONS: readonly LucideIcon[] = [CodeXml, Clapperboard];
const AGENT_ID = /^[a-z]+(?:-[a-z]+)+$/;

/** Línea del esquema de la nube (se abre en dos carriles y vuelve a juntarse). */
const branchLine = "absolute bg-linear-to-b from-aura-1/70 to-aura-2/70";

/** Las dos ramas: del origen a los carriles (`split`) o de los carriles al resultado. */
function Branch({ merge = false }: { merge?: boolean }) {
  return (
    <div aria-hidden className={cn("relative h-10 w-full tv:h-6", merge && "rotate-180")}>
      <span className={cn(branchLine, "top-0 left-1/2 h-1/2 w-px max-md:h-full")} />
      <span className="absolute top-1/2 right-[calc(25%-0.5rem)] left-[calc(25%-0.5rem)] h-px bg-linear-to-r from-aura-1/70 to-aura-3/70 max-md:hidden" />
      <span
        className={cn(branchLine, "top-1/2 left-[calc(25%-0.5rem)] h-1/2 w-px max-md:hidden")}
      />
      <span
        className={cn(branchLine, "top-1/2 right-[calc(25%-0.5rem)] h-1/2 w-px max-md:hidden")}
      />
    </div>
  );
}

function CloudWork({ copy }: { copy: PitchCopy }) {
  const { section, title, origin, lanes, result, note } = copy.cloud;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "built", section)} title={title} />
      <div className="mx-auto mt-6 flex w-full max-w-5xl flex-col items-center tv:mt-3">
        <Card
          keyed
          className="flex items-center gap-4 rounded-xl px-5 py-4 sm:px-6 sm:py-4 tv:py-3"
        >
          <IconBadge icon={FileText} />
          <div>
            <p className="font-display text-lead font-semibold text-text-primary">{origin.title}</p>
            <p className="text-caption text-text-secondary">{origin.text}</p>
          </div>
        </Card>
        <Reveal className="w-full">
          <Branch />
        </Reveal>
        <ul className="grid w-full gap-8 md:grid-cols-2">
          {lanes.map((lane, i) => (
            <Card key={lane.title} as="li" className="flex flex-col gap-4 tv:gap-3 tv:py-5">
              <div className="flex items-center gap-3">
                <IconBadge icon={LANE_ICONS[i] ?? CodeXml} className="tv:size-10" />
                <h4
                  className={cn(
                    cardTitleClass,
                    // Un agente por su nombre (trailer-arquitect) va en monoespaciada, como en
                    // la diapositiva del equipo.
                    AGENT_ID.test(lane.title) && "text-aura font-mono",
                  )}
                >
                  {lane.title}
                </h4>
              </div>
              <ol className="grid gap-3 lg:grid-cols-3">
                {lane.steps.map((step, n) => (
                  <li
                    key={step}
                    className="flex items-start gap-2 border-white/10 text-caption text-text-primary lg:flex-col lg:gap-1 lg:border-t lg:pt-3"
                  >
                    <Index value={n + 1} />
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </ul>
        <Reveal className="w-full">
          <Branch merge />
        </Reveal>
        <Card
          keyed
          className="relative flex items-center gap-4 rounded-xl px-6 py-4 sm:px-8 tv:py-3"
        >
          <span aria-hidden className="absolute -inset-[30%] -z-20 rounded-full aura-light" />
          <Rocket aria-hidden className="size-6 shrink-0 text-aura-1" />
          <span className="text-aura font-display text-[clamp(2.25rem,1.6rem+2vw,3.25rem)] leading-none font-bold tracking-[-0.03em] whitespace-nowrap tv:text-[2.6rem]">
            {result.value}
          </span>
          <span className="text-lead font-medium text-text-primary">{result.text}</span>
        </Card>
        <Reveal
          as="p"
          className="mt-4 flex items-center gap-2 text-center text-caption text-text-secondary"
        >
          <Cloud aria-hidden className="size-4 shrink-0 text-aura-1" />
          {note}
        </Reveal>
      </div>
    </>
  );
}

function Agents({ copy, calm }: { copy: PitchCopy; calm: boolean }) {
  const { section, title, subtitle, hub, members } = copy.agents;
  const half = Math.ceil(members.length / 2);
  const columns = [members.slice(0, half), members.slice(half)] as const;
  return (
    <>
      <SlideHeader
        eyebrow={chapterEyebrow(copy, "built", section)}
        title={title}
        subtitle={subtitle}
      />
      <div className="mt-8 grid items-center gap-4 md:grid-cols-[1fr_minmax(13rem,17rem)_1fr] md:gap-12 tv:grid-cols-[1fr_16rem_1fr]">
        {columns.map((column, side) => (
          <ul
            key={side}
            className={cn(
              "grid gap-3 sm:grid-cols-2 md:grid-cols-1",
              side === 0 ? "max-md:order-2" : "max-md:order-3 md:col-start-3 md:row-start-1",
            )}
          >
            {column.map((member) => (
              <Reveal
                key={member.name}
                as="li"
                className="glass-flat relative rounded-lg px-4 py-3"
              >
                <p className="text-aura font-mono text-caption font-semibold break-words">
                  {member.name}
                </p>
                <p className="text-caption text-text-secondary">{member.role}</p>
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-1/2 hidden h-px w-12 md:block",
                    side === 0
                      ? "-right-12 bg-linear-to-r from-white/14 to-aura-1/70"
                      : "-left-12 bg-linear-to-l from-white/14 to-aura-3/70",
                  )}
                />
              </Reveal>
            ))}
          </ul>
        ))}
        <Reveal className="relative mx-auto grid aspect-square w-full max-w-[15rem] place-items-center max-md:order-1 md:col-start-2 md:row-start-1 md:max-w-none">
          <span aria-hidden className="absolute -inset-[15%] -z-10 rounded-full aura-light" />
          <span
            aria-hidden
            className={cn(
              "absolute inset-0 rounded-full border border-dashed border-white/16",
              !calm && "animate-[spin_48s_linear_infinite]",
            )}
          />
          <span aria-hidden className="absolute inset-[14%] rounded-full border border-white/8" />
          <div className="glass-flat relative flex flex-col items-center gap-1 rounded-xl px-5 py-5 text-center inset-ring inset-ring-aura-1/45">
            <Bot aria-hidden className="mb-1 size-7 text-aura-1" />
            <p className="text-aura font-display text-title font-semibold whitespace-nowrap tv:text-[1.6rem]">
              {hub.name}
            </p>
            <p className="text-caption text-text-secondary">{hub.role}</p>
          </div>
        </Reveal>
      </div>
    </>
  );
}

function Repos({ copy }: { copy: PitchCopy }) {
  const { section, title, repos, docs, footer } = copy.repos;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "built", section)} title={title} />
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <ul className="flex flex-col gap-3">
          {repos.map((repo, i) => (
            <Card key={repo.name} as="li" keyed={i === 0} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <FolderGit2 aria-hidden className="size-5 shrink-0 text-aura-1" />
                <span className="font-mono text-body font-semibold break-all text-text-primary">
                  {repo.name}
                </span>
                <span
                  className={cn(
                    "ml-auto rounded-full px-3 py-0.5 text-caption font-semibold inset-ring",
                    repo.visibility === "public"
                      ? "text-aura-1 inset-ring-aura-1/50"
                      : "text-warning inset-ring-warning/50",
                  )}
                >
                  {repo.tag}
                </span>
              </div>
              <p className="text-body text-text-secondary">{repo.text}</p>
            </Card>
          ))}
        </ul>
        <div className="flex flex-col gap-4">
          <Reveal as="h4" className="eyebrow">
            {copy.ui.documentation}
          </Reveal>
          <Reveal as="ul" className="flex flex-wrap gap-2">
            {docs.map((doc) => (
              <li key={doc} className={chip}>
                {doc}
              </li>
            ))}
          </Reveal>
          <Reveal as="p" className="mt-2 flex items-start gap-3 text-body text-text-secondary">
            <BookOpen aria-hidden className="mt-0.5 size-5 shrink-0 text-aura-1" />
            {footer}
          </Reveal>
        </div>
      </div>
    </>
  );
}

function Stack({ copy }: { copy: PitchCopy }) {
  const { section, title, groups, footer } = copy.stack;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "built", section)} title={title} />
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((group) => (
          <Card key={group.name} as="li" className="flex flex-col gap-4">
            <h4 className="eyebrow text-aura-1">{group.name}</h4>
            <ul className="flex flex-wrap gap-2">
              {group.items.map((item) => (
                <li key={item} className={chip}>
                  {item}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </ul>
      <Reveal as="p" className="mt-6 text-center text-body text-text-secondary">
        {footer}
      </Reveal>
    </>
  );
}

function Prompts({ copy }: { copy: PitchCopy }) {
  const { section, title, items } = copy.prompts;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "built", section)} title={title} />
      <ol className="mt-8 grid gap-4 lg:grid-cols-6">
        {items.map((prompt, i) => (
          <Card
            key={prompt.label}
            as="li"
            className={cn("flex flex-col gap-3", i < 3 ? "lg:col-span-2" : "lg:col-span-3")}
          >
            <div className="flex items-center gap-3">
              <Index value={i + 1} />
              <h4 className="eyebrow text-text-primary">{prompt.label}</h4>
              <SquareTerminal aria-hidden className="ml-auto size-4 text-text-secondary" />
            </div>
            <p className="text-body leading-relaxed text-text-primary/90 tv:text-caption">
              <span aria-hidden className="mr-1.5 font-mono text-aura-1">
                ›
              </span>
              {prompt.text}
            </p>
          </Card>
        ))}
      </ol>
    </>
  );
}

function Quality({ copy }: { copy: PitchCopy }) {
  const { section, title, numbers, checks } = copy.quality;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "built", section)} title={title} />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-center lg:gap-12">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
          {numbers.map((number) => (
            <Reveal key={number.unit} className="flex flex-col-reverse justify-end gap-2">
              <dt className="text-body text-text-secondary">{number.unit}</dt>
              <dd className="text-aura font-display text-[clamp(2.75rem,1.6rem+3.4vw,5rem)] leading-none font-bold tracking-[-0.04em] whitespace-nowrap tabular-nums tv:text-[3rem]">
                {number.before}
                {number.value}
                {number.after && (
                  <span className="text-[0.45em] tracking-normal">{number.after}</span>
                )}
              </dd>
            </Reveal>
          ))}
        </dl>
        <Card className="flex flex-col gap-5">
          <h4 className="eyebrow">{copy.ui.checksTitle}</h4>
          <ul className="flex flex-col gap-4">
            {checks.map((check) => (
              <li
                key={check}
                className="flex items-start gap-3 text-body font-medium text-text-primary"
              >
                <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-aura-1" />
                {check}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

/* ---------- Por qué Flow Aura ---------- */

function Value({ copy }: { copy: PitchCopy }) {
  const { section, title, cards } = copy.value;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "why", section)} title={title} />
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card, i) => (
          <Card key={card.title} as="li" keyed={i === 0} className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <IconBadge icon={VALUE_ICONS[i] ?? Gem} />
              <h4 className={cardTitleClass}>{card.title}</h4>
            </div>
            <p className="text-body text-text-secondary">{card.text}</p>
          </Card>
        ))}
      </ul>
    </>
  );
}

function Comparison({ copy }: { copy: PitchCopy }) {
  const { section, title, columns, rows } = copy.comparison;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "why", section)} title={title} />
      <Reveal className="glass-flat mt-8 overflow-hidden rounded-xl">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">{title.text}</caption>
          <colgroup>
            <col className="w-[30%] sm:w-[22%]" />
            <col className="w-[33%] sm:w-[36%]" />
            <col />
          </colgroup>
          <thead>
            <tr className="border-b border-white/10">
              <td className="px-3 py-3 sm:px-6 sm:py-4" />
              <th
                scope="col"
                className="px-3 py-3 text-caption font-semibold text-text-secondary sm:px-6 sm:py-4 sm:text-body"
              >
                {columns[1]}
              </th>
              <th scope="col" className="bg-aura-1/8 px-3 py-3 sm:px-6 sm:py-4">
                <span className="text-aura font-display text-body font-semibold sm:text-lead">
                  {columns[2]}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([dimension, typical, flow]) => (
              <tr key={dimension} className="border-b border-white/6 last:border-0">
                <th
                  scope="row"
                  className="px-3 py-3 align-top eyebrow hyphens-auto max-sm:text-[0.625rem] max-sm:tracking-[0.04em] sm:px-6 sm:py-4"
                >
                  {dimension}
                </th>
                <td className="px-3 py-3 align-top text-caption text-text-secondary sm:px-6 sm:py-4 sm:text-body">
                  <span className="flex items-start gap-2">
                    <Minus aria-hidden className="mt-1 size-4 shrink-0 opacity-60 max-sm:hidden" />
                    {typical}
                  </span>
                </td>
                <td className="bg-aura-1/8 px-3 py-3 align-top text-caption font-medium text-text-primary sm:px-6 sm:py-4 sm:text-body">
                  <span className="flex items-start gap-2">
                    <Check aria-hidden className="mt-1 size-4 shrink-0 text-aura-1 max-sm:hidden" />
                    {flow}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Reveal>
    </>
  );
}

function Roadmap({ copy }: { copy: PitchCopy }) {
  const { section, title, steps } = copy.roadmap;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "why", section)} title={title} />
      <div className="relative mt-10">
        <span
          aria-hidden
          className="absolute top-2 right-0 left-0 hidden h-px bg-linear-to-r from-aura-1/80 via-aura-2/50 to-aura-3/80 lg:block"
        />
        <ol className="grid gap-6 md:grid-cols-3 lg:grid-cols-6 lg:gap-5">
          {steps.map((step, i) => (
            <Reveal
              key={step.title}
              as="li"
              className="relative flex flex-col gap-2 border-l border-white/12 pl-5 md:border-0 md:pl-0 lg:pt-10"
            >
              <span
                aria-hidden
                className="absolute top-0 left-0 hidden size-4 rounded-full bg-aura ring-4 ring-bg lg:block"
              />
              <Index value={i + 1} />
              <h4 className={cardTitleClass}>{step.title}</h4>
              <p className="text-body text-text-secondary">{step.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </>
  );
}

/** Marca de "completar": borde punteado ámbar mientras los textos sean de ejemplo. */
const placeholderBox = "border-2 border-dashed border-warning/70 bg-warning/4";

function Reception({ copy }: { copy: PitchCopy }) {
  const { section, title, placeholder, quotes, data, note } = copy.reception;
  const badge = placeholder ? (
    <span className="absolute top-3 right-3 rounded-full bg-warning/15 px-2.5 py-0.5 text-caption font-semibold text-warning">
      {copy.ui.complete}
    </span>
  ) : null;
  return (
    <>
      <SlideHeader eyebrow={chapterEyebrow(copy, "why", section)} title={title} />
      {placeholder && (
        <Reveal
          as="p"
          role="note"
          data-pitch-placeholder
          className="mt-5 inline-flex items-center gap-2 self-start rounded-full border border-dashed border-warning/70 bg-warning/8 px-4 py-1.5 text-caption font-semibold text-warning"
        >
          <PencilLine aria-hidden className="size-4 shrink-0" />
          {note}
        </Reveal>
      )}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {quotes.map((quote, i) => (
          <Reveal
            key={i}
            as="figure"
            className={cn("relative rounded-lg p-6", placeholder ? placeholderBox : "glass-flat")}
          >
            {badge}
            <Quote aria-hidden className="size-7 text-aura-1" />
            <blockquote className="mt-3 font-display text-lead font-semibold text-text-primary sm:text-title tv:text-[1.5rem]">
              {quote.text}
            </blockquote>
            <figcaption className="mt-4 text-body text-text-secondary">— {quote.author}</figcaption>
          </Reveal>
        ))}
      </div>
      {data.length > 0 && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {data.map((item) => (
            <Reveal
              key={item.text}
              className={cn(
                "relative flex items-baseline gap-4 rounded-lg p-6",
                placeholder ? placeholderBox : "glass-flat",
              )}
            >
              {badge}
              <span className="text-aura font-display text-[clamp(2.25rem,1.6rem+2vw,3.5rem)] leading-none font-bold">
                {item.value}
              </span>
              <span className="text-lead text-text-secondary">{item.text}</span>
            </Reveal>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------- Cierre ---------- */

function Closing({ copy, locale }: { copy: PitchCopy; locale: Locale }) {
  const { title, subtitle, qrs, notices } = copy.closing;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Reveal
        as="h3"
        className="font-display text-[clamp(3rem,2rem+5vw,6.5rem)] leading-none font-bold tracking-[-0.03em] tv:text-[3.5rem]"
      >
        <Highlight value={title} />
      </Reveal>
      <Reveal as="p" className="text-lead text-text-secondary">
        {subtitle}
      </Reveal>
      <ul className="mt-6 grid w-full max-w-5xl gap-4 sm:grid-cols-3 tv:max-w-6xl">
        {qrs.map((qr, i) => (
          <Card key={qr.url} as="li" keyed={i === 0} className="flex flex-col items-center gap-3">
            <JoinQr
              url={qr.url}
              label={copy.ui.qr(qr.title)}
              className="size-36 sm:size-40 tv:size-32"
            />
            <p className="font-display text-lead font-semibold text-text-primary">{qr.title}</p>
            <a
              href={qr.url}
              target="_blank"
              rel="noreferrer"
              className="text-caption break-all text-aura-1 underline underline-offset-4 hover:text-text-primary"
            >
              {qr.text}
            </a>
          </Card>
        ))}
      </ul>
      <Reveal className="mt-6 flex flex-col gap-1 text-caption text-text-secondary">
        {/* El aviso legal va siempre en español (como el del pie) y en inglés suma su traducción. */}
        {PITCH.es.closing.notices.map((notice) => (
          <p key={notice} lang="es">
            {notice}
          </p>
        ))}
        {locale === "en" && notices.map((notice) => <p key={notice}>{notice}</p>)}
      </Reveal>
    </div>
  );
}
