import { Activity, Baby, Filter, Flame, HeartHandshake, Sparkles, UserCheck, Wind } from 'lucide-react';
import { useState } from 'react';
import { ScrollReveal } from './ScrollReveal';

const HOME_AIR_CARDS = [
  {
    icon: Wind,
    title: 'Ventilation',
    description: 'Choose suitable times to bring fresh outdoor air inside.',
  },
  {
    icon: Flame,
    title: 'Indoor Sources',
    description: 'Reduce smoke and unnecessary indoor pollution sources.',
  },
  {
    icon: Sparkles,
    title: 'Cleaner Spaces',
    description: 'Keep dust under control with regular cleaning.',
  },
  {
    icon: Filter,
    title: 'Air Purification',
    description: 'Understand how air filtration can support indoor air quality.',
  },
] as const;

const FAMILY_PROFILES = [
  {
    id: 'parents',
    icon: UserCheck,
    title: 'Parents & Adults',
    description: 'Daily commute, work and outdoor routines.',
  },
  {
    id: 'children',
    icon: Baby,
    title: 'Children',
    description: 'School, outdoor play and activities.',
  },
  {
    id: 'elderly',
    icon: HeartHandshake,
    title: 'Elderly',
    description: 'Comfortable daily routines and outdoor exposure.',
  },
  {
    id: 'active',
    icon: Activity,
    title: 'Active Lifestyle',
    description: 'Walking, running and outdoor exercise.',
  },
] as const;

export function HomeAirSection() {
  return (
    <section className="border-y border-slate-200/60 bg-white/85 py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Better Air Starts at Home
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Simple everyday habits to help create a cleaner indoor environment.
          </p>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <ScrollReveal className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-slate-200/70 bg-[#fafcfe] p-3 shadow-sm">
              <img
                src="/illustrations/indian-living-room.jpg"
                alt="Bright modern Indian family living room with natural daylight and indoor plants"
                className="h-auto w-full rounded-2xl object-contain"
                loading="lazy"
              />
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            {HOME_AIR_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <ScrollReveal key={card.title} delayMs={idx * 80} className="h-full">
                  <article className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition-shadow hover:shadow-sm">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {card.description}
                    </p>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function FamilyProfilesSection() {
  const [selectedProfile, setSelectedProfile] = useState<string>('parents');

  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Who Are You Planning For?
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Different routines. Different needs. One goal — better air awareness.
          </p>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FAMILY_PROFILES.map((profile, idx) => {
            const Icon = profile.icon;
            const isSelected = selectedProfile === profile.id;
            return (
              <ScrollReveal key={profile.id} delayMs={idx * 80} className="h-full">
                <button
                  type="button"
                  onClick={() => setSelectedProfile(profile.id)}
                  aria-pressed={isSelected}
                  className={`flex h-full w-full flex-col items-start rounded-2xl border p-6 text-left transition-all ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-50/60 shadow-sm ring-1 ring-emerald-300/60'
                      : 'border-slate-200/80 bg-white shadow-2xs hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                    {profile.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {profile.description}
                  </p>
                </button>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
