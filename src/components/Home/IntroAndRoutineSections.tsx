import { Home, MapPin, Moon, Sun, Sunrise, Users } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal';

const INTRO_FEATURES = [
  {
    icon: MapPin,
    title: 'Your Local Air',
    description: "Know what's in the air around you.",
  },
  {
    icon: Home,
    title: 'Your Home',
    description: 'Simple ways to improve indoor air.',
  },
  {
    icon: Users,
    title: 'Your Family',
    description: 'Smarter everyday decisions together.',
  },
] as const;

const ROUTINE_CARDS = [
  {
    period: 'MORNING',
    icon: Sunrise,
    title: 'Start Your Day Right',
    description: 'Check air conditions before morning walks, exercise and school routines.',
    cardBg: 'border-amber-200/60 bg-amber-50/45',
    iconBg: 'bg-amber-100/80 text-amber-700',
    accentText: 'text-amber-700',
  },
  {
    period: 'AFTERNOON',
    icon: Sun,
    title: 'Make Smarter Choices',
    description: 'Plan outdoor activities around the available air-quality information.',
    cardBg: 'border-sky-200/60 bg-sky-50/50',
    iconBg: 'bg-sky-100/80 text-sky-700',
    accentText: 'text-sky-700',
  },
  {
    period: 'EVENING',
    icon: Moon,
    title: 'End Your Day Better',
    description: 'Check conditions before evening walks, outdoor play and family activities.',
    cardBg: 'border-emerald-200/60 bg-emerald-50/45',
    iconBg: 'bg-emerald-100/80 text-emerald-700',
    accentText: 'text-emerald-700',
  },
] as const;

export function IntroSection() {
  return (
    <section className="border-t border-slate-200/60 bg-white/80 py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <ScrollReveal className="lg:col-span-6">
            <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
              Family Air Awareness
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Breathe Better. Live Better.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Understand your city&apos;s air. Make healthier everyday choices for your family.
            </p>
          </ScrollReveal>

          <ScrollReveal delayMs={100} className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-slate-200/70 bg-[#fafcfe] p-3 shadow-sm">
              <img
                src="/illustrations/family-park.jpg"
                alt="Multigenerational Indian family enjoying fresh air in a green urban park"
                className="h-auto w-full rounded-2xl object-contain"
                loading="lazy"
              />
            </div>
          </ScrollReveal>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3 lg:gap-6">
          {INTRO_FEATURES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <ScrollReveal key={item.title} delayMs={idx * 80}>
                <div className="flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition-shadow hover:shadow-sm">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">{item.description}</p>
                  </div>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function DailyRoutineSection() {
  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Plan Your Day Around the Air
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Small changes in your daily routine can make a meaningful difference.
          </p>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {ROUTINE_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <ScrollReveal key={card.period} delayMs={idx * 90} className="h-full">
                <article
                  className={`flex h-full flex-col justify-between rounded-2xl border p-6 shadow-2xs transition-transform hover:-translate-y-0.5 ${card.cardBg}`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className={`text-[11px] font-bold tracking-widest uppercase ${card.accentText}`}>
                        {card.period}
                      </span>
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.iconBg}`}>
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
                      {card.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {card.description}
                    </p>
                  </div>
                  <div className="mt-6 h-1 w-12 rounded-full bg-slate-900/10" aria-hidden="true" />
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
