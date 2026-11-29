import { ArrowRight, CalendarDays, MessageCircle, Sparkles, Users } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal';

export type O2TargetScreen = 'welcome' | 'home' | 'family' | 'plan' | 'ask';

interface O2HeroSpotlightProps {
  groqActive: boolean;
  onOpenO2: (target: O2TargetScreen) => void;
}

const CAPABILITIES: Array<{
  id: O2TargetScreen;
  label: string;
  title: string;
  description: string;
  icon: typeof Users;
}> = [
  {
    id: 'family',
    label: 'A. My Family',
    title: 'My Family',
    description: 'Set your age group, daily routine, activities, and optional family details.',
    icon: Users,
  },
  {
    id: 'plan',
    label: 'B. My Plan',
    title: 'My Plan',
    description:
      'Personalized Morning, Afternoon, Evening, and At Home steps using live AQI, weather, and family context.',
    icon: CalendarDays,
  },
  {
    id: 'ask',
    label: 'C. Ask O2',
    title: 'Ask O2',
    description:
      'Ask natural-language questions and get real Groq-powered air guidance for your family.',
    icon: MessageCircle,
  },
];

export function O2HeroSpotlight({ groqActive, onOpenO2 }: O2HeroSpotlightProps) {
  return (
    <section
      aria-labelledby="o2-spotlight-heading"
      className="relative py-6 sm:py-8"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="relative overflow-hidden rounded-[28px] border border-emerald-400/25 bg-gradient-to-br from-[#071f18] via-[#0b2b22] to-[#081c24] p-6 text-white shadow-[0_24px_60px_-18px_rgba(6,55,41,0.45)] sm:p-8 lg:p-10">
            {/* Subtle Atmospheric Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl"
            />

            <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-900/55 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-100 uppercase">
                    <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300 opacity-75 motion-reduce:hidden" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-cyan-400" />
                    </span>
                    O2 GenAI Air Assistant
                  </span>

                  {groqActive && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/35 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200">
                      <Sparkles className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                      Powered by Groq AI
                    </span>
                  )}
                </div>

                <h2
                  id="o2-spotlight-heading"
                  className="mt-4 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
                >
                  Meet O2 –{' '}
                  <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
                    Your Family&apos;s Air Intelligence Assistant
                  </span>
                </h2>

                <p className="mt-2.5 text-sm leading-relaxed text-emerald-100/85 sm:text-base">
                  Understand your environment, get personalized family air plans, and make
                  smarter everyday decisions with AI.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenO2('family')}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:brightness-105"
                  >
                    <CalendarDays className="h-4 w-4" aria-hidden="true" />
                    <span>Create My Family Air Plan</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenO2('ask')}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-cyan-300/40 bg-white/[0.07] px-5 py-2.5 text-sm font-semibold text-cyan-100 backdrop-blur-sm transition-all hover:border-cyan-300/70 hover:bg-white/[0.12] hover:text-white"
                  >
                    <MessageCircle className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <span>Ask O2</span>
                  </button>
                </div>
              </div>

              {/* Subtle AI Orb Visual */}
              <div className="hidden shrink-0 lg:flex lg:items-center lg:justify-center">
                <div className="relative flex h-36 w-36 items-center justify-center rounded-full border border-cyan-300/30 bg-gradient-to-br from-emerald-400/20 via-teal-400/15 to-cyan-400/25 shadow-[0_0_50px_rgba(34,211,238,0.22)]">
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border border-emerald-200/35 bg-[#061816]/85 shadow-inner">
                    <div className="text-center">
                      <Sparkles className="mx-auto h-6 w-6 text-cyan-300" aria-hidden="true" />
                      <span className="mt-1 block font-display text-sm font-extrabold tracking-tight text-white">
                        O2 AI
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3 GenAI Capabilities */}
            <div className="relative z-10 mt-8 grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => onOpenO2(cap.id)}
                    className="group flex flex-col items-start rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-left backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-cyan-300/40 hover:bg-white/[0.09]"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                        {cap.label}
                      </span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200 transition-colors group-hover:bg-cyan-400/20 group-hover:text-cyan-200">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-white">
                      {cap.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
                      {cap.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
