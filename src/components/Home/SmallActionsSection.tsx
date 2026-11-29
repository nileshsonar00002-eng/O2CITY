import { ArrowRight, CigaretteOff, Footprints, Leaf, Trees, Zap } from 'lucide-react';
import { useState } from 'react';
import { ScrollReveal } from './ScrollReveal';

const ACTION_CARDS = [
  {
    id: 'plant-trees',
    icon: Trees,
    title: 'Plant More Trees',
    text: 'Trees help create cleaner, healthier surroundings.',
    cta: 'Plant a Tree',
    pledgedLabel: 'Pledged: Plant a Tree',
  },
  {
    id: 'choose-ev',
    icon: Zap,
    title: 'Choose EVs',
    text: 'Choose cleaner mobility when possible.',
    cta: 'Go Electric',
    pledgedLabel: 'Pledged: Go Electric',
  },
  {
    id: 'no-smoking',
    icon: CigaretteOff,
    title: 'Say No to Smoking',
    text: 'Protect your family and the air around you.',
    cta: 'Keep Air Smoke-Free',
    pledgedLabel: 'Pledged: Smoke-Free Air',
  },
  {
    id: 'walk-more',
    icon: Footprints,
    title: 'Walk More',
    text: 'Short trips can be cleaner without a car.',
    cta: 'Choose Clean Travel',
    pledgedLabel: 'Pledged: Clean Travel',
  },
] as const;

export function SmallActionsSection() {
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const toggleAction = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section
      aria-labelledby="small-actions-heading"
      className="relative overflow-hidden border-t border-emerald-800/40 bg-gradient-to-b from-[#0b2920] via-[#0e3629] to-[#082018] py-16 text-white sm:py-20"
    >
      {/* Subtle organic green depth & floating leaf/particle atmosphere */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/4 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="absolute right-10 bottom-0 h-96 w-96 rounded-full bg-teal-400/10 blur-3xl" />
        <div className="absolute top-1/2 -left-16 h-72 w-72 rounded-full bg-emerald-950/70 blur-2xl" />

        {/* Faint leaf silhouettes & air particles */}
        <svg
          viewBox="0 0 1440 520"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full opacity-55"
        >
          <path
            d="M96 96C124 62 172 64 190 98C160 116 122 114 96 96Z"
            fill="#34D399"
            fillOpacity="0.08"
          />
          <path
            d="M1260 118C1286 88 1332 90 1348 120C1320 136 1284 134 1260 118Z"
            fill="#2DD4BF"
            fillOpacity="0.08"
          />
          <path
            d="M1140 432C1162 406 1198 408 1212 434C1188 446 1158 446 1140 432Z"
            fill="#34D399"
            fillOpacity="0.07"
          />
          <circle cx="240" cy="145" r="2.5" fill="#6EE7B7" fillOpacity="0.28" />
          <circle cx="540" cy="84" r="2" fill="#22D3EE" fillOpacity="0.24" />
          <circle cx="910" cy="108" r="2.2" fill="#6EE7B7" fillOpacity="0.25" />
          <circle cx="1190" cy="210" r="2" fill="#2DD4BF" fillOpacity="0.24" />
          <circle cx="380" cy="440" r="2.2" fill="#6EE7B7" fillOpacity="0.2" />
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-900/50 px-3 py-1 text-[11px] font-semibold tracking-wider text-emerald-200 uppercase">
            <Leaf className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            <span>Air → Nature → Action</span>
          </div>
          <h2
            id="small-actions-heading"
            className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
          >
            Small Actions.{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
              Cleaner Air.
            </span>
          </h2>
          <p className="mt-3 text-base text-emerald-100/80">
            Small everyday choices can make the air around us better.
          </p>
        </ScrollReveal>

        {/* Action Cards with subtle connecting vine/leaf visual behind desktop row */}
        <div className="relative mt-12">
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 180"
            fill="none"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-1/2 left-0 hidden h-36 w-full -translate-y-1/2 lg:block"
          >
            <path
              d="M40 105C220 35 380 155 590 88C790 25 970 148 1160 72"
              stroke="url(#o2-vine-gradient)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Small leaves attached to the connecting vine */}
            <path
              d="M275 74C286 58 308 58 316 72C302 82 286 82 275 74Z"
              fill="#34D399"
              fillOpacity="0.26"
            />
            <path
              d="M598 84C608 66 632 66 640 82C626 92 608 92 598 84Z"
              fill="#2DD4BF"
              fillOpacity="0.26"
            />
            <path
              d="M915 92C926 74 950 76 958 92C944 102 926 102 915 92Z"
              fill="#34D399"
              fillOpacity="0.26"
            />
            <defs>
              <linearGradient
                id="o2-vine-gradient"
                x1="40"
                y1="90"
                x2="1160"
                y2="90"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#34D399" stopOpacity="0.08" />
                <stop offset="0.5" stopColor="#2DD4BF" stopOpacity="0.35" />
                <stop offset="1" stopColor="#22D3EE" stopOpacity="0.08" />
              </linearGradient>
            </defs>
          </svg>

          <div className="relative z-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ACTION_CARDS.map((card, idx) => {
              const Icon = card.icon;
              const isSelected = Boolean(selectedIds[card.id]);
              return (
                <ScrollReveal key={card.id} delayMs={idx * 70} className="h-full">
                  <article className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-emerald-400/20 bg-emerald-950/65 p-6 shadow-xl shadow-black/25 backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:border-emerald-300/45 hover:bg-emerald-900/55">
                    {/* Leaf-shaped corner decorative highlight */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-6 -right-6 h-20 w-20 rounded-bl-[44px] bg-gradient-to-br from-emerald-400/15 to-cyan-400/5 transition-opacity group-hover:from-emerald-400/25"
                    />

                    <div>
                      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-800/60 text-emerald-200 shadow-inner transition-all duration-300 group-hover:border-cyan-300/45 group-hover:bg-emerald-700/60 group-hover:text-cyan-200 group-hover:shadow-[0_0_24px_rgba(52,211,153,0.3)]">
                        <Icon className="h-7 w-7" aria-hidden="true" />
                      </div>

                      <h3 className="mt-5 font-display text-lg font-bold tracking-tight text-white">
                        {card.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-emerald-100/80">
                        {card.text}
                      </p>
                    </div>

                    <div className="mt-6 pt-2">
                      <button
                        type="button"
                        onClick={() => toggleAction(card.id)}
                        aria-pressed={isSelected}
                        className={`inline-flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                          isSelected
                            ? 'border-cyan-300/60 bg-gradient-to-r from-emerald-400/25 to-cyan-400/25 text-cyan-100 shadow-sm'
                            : 'border-emerald-400/25 bg-emerald-900/50 text-emerald-100 hover:border-emerald-300/45 hover:bg-emerald-800/65 hover:text-white'
                        }`}
                      >
                        <span>{isSelected ? card.pledgedLabel : card.cta}</span>
                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                            isSelected ? 'text-cyan-300' : 'text-emerald-300 group-hover:translate-x-0.5'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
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
