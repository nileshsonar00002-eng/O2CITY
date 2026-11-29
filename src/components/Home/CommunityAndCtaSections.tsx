import { ArrowRight, BarChart3, Bike, Bus, Map, PowerOff, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ScrollReveal } from './ScrollReveal';

const EVERYDAY_CHOICES = [
  {
    icon: Bus,
    title: 'Choose Shared Mobility',
    description: 'Consider public transport or carpooling when practical.',
    badgeBg: 'bg-sky-50 text-sky-700',
  },
  {
    icon: Bike,
    title: 'Walk More',
    description: 'Choose walking or cycling for suitable short journeys.',
    badgeBg: 'bg-emerald-50 text-emerald-700',
  },
  {
    icon: PowerOff,
    title: 'Avoid Unnecessary Idling',
    description: 'Switch off your vehicle when waiting for longer periods.',
    badgeBg: 'bg-amber-50 text-amber-700',
  },
] as const;

export function EverydayChoicesSection() {
  return (
    <section className="border-t border-slate-200/60 bg-white/80 py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Small Choices. Cleaner Future.
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Everyday decisions can contribute to a more sustainable city.
          </p>
        </ScrollReveal>

        <div className="mt-10 space-y-4">
          {EVERYDAY_CHOICES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <ScrollReveal key={item.title} delayMs={idx * 80}>
                <article className="flex flex-col items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition-shadow hover:shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="flex items-start gap-4 sm:items-center">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${item.badgeBg}`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">{item.description}</p>
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function CommunityIntelligenceSection({
  stationCount,
  cityCount,
}: {
  stationCount: number;
  cityCount: number;
}) {
  const panels = [
    {
      icon: Map,
      title: 'Explore Live Air Quality',
      description:
        cityCount > 0
          ? `View live readings across ${cityCount} monitored Indian cities on the interactive map.`
          : 'View live station readings across India on the interactive map.',
      to: '/map',
      cta: 'Open Live Map',
    },
    {
      icon: BarChart3,
      title: 'Understand Air Quality Trends',
      description:
        'Compare national trends, pollutant drivers, states, and city rankings.',
      to: '/analytics',
      cta: 'View Analytics',
    },
    {
      icon: Radio,
      title: 'Explore Monitoring Stations',
      description:
        stationCount > 0
          ? `Inspect station-level CPCB readings from ${stationCount} active monitoring stations.`
          : 'Inspect station-level CPCB readings and recent hourly history.',
      to: '/map',
      cta: 'Inspect Stations',
    },
  ] as const;

  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Your City. Your Air. Your Community.
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Explore how air quality changes across monitored cities and regions.
          </p>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {panels.map((panel, idx) => {
            const Icon = panel.icon;
            return (
              <ScrollReveal key={panel.title} delayMs={idx * 90} className="h-full">
                <Link
                  to={panel.to}
                  className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 font-display text-lg font-bold text-slate-900">
                      {panel.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {panel.description}
                    </p>
                  </div>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <span>{panel.cta}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FinalCtaSection() {
  return (
    <section className="border-t border-slate-200/60 bg-gradient-to-b from-emerald-50/50 to-white py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <ScrollReveal>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Better Air Begins With Awareness.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
            Stay informed. Make mindful choices. Help your community breathe better.
          </p>
          <div className="mt-8">
            <Link
              to="/map"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
            >
              <span>Explore Air Quality</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
