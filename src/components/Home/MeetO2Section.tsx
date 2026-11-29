import {
  Activity,
  ArrowUp,
  Baby,
  HeartHandshake,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ScrollReveal } from './ScrollReveal';

const QUICK_QUESTIONS = [
  'Can my child play outside?',
  'Is it okay for elderly people to walk?',
  'How can we improve our home air?',
  "How is today's air?",
] as const;

const FAMILY_CONTEXT_OPTIONS = [
  { id: 'parents', label: 'Parents & Adults', icon: UserCheck },
  { id: 'children', label: 'Children', icon: Baby },
  { id: 'elderly', label: 'Elderly', icon: HeartHandshake },
  { id: 'active', label: 'Active Lifestyle', icon: Activity },
] as const;

function O2OrbitEmblem() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-24 w-24 shrink-0 items-center justify-center sm:h-28 sm:w-28"
    >
      {/* Subtle ambient mint/sky glow */}
      <div className="absolute inset-1 rounded-full bg-gradient-to-tr from-emerald-200/45 via-teal-100/35 to-sky-200/45 blur-md motion-safe:animate-pulse" />

      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative h-full w-full"
      >
        {/* Outer orbital ring */}
        <circle
          cx="60"
          cy="60"
          r="50"
          stroke="url(#o2-orbit-grad)"
          strokeWidth="1.4"
          strokeDasharray="6 5"
          opacity="0.75"
        />
        {/* Inner orbital ring */}
        <circle
          cx="60"
          cy="60"
          r="38"
          stroke="#CBD5E1"
          strokeWidth="1"
          opacity="0.8"
        />
        {/* Orbital air nodes */}
        <circle cx="96" cy="26" r="4" fill="#10B981" opacity="0.85" />
        <circle cx="22" cy="86" r="3" fill="#0EA5E9" opacity="0.75" />

        {/* Center badge */}
        <circle
          cx="60"
          cy="60"
          r="29"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="1.2"
        />

        {/* Abstract O2 mark inside center */}
        <circle cx="52" cy="58" r="10.5" stroke="#0F172A" strokeWidth="3.6" />
        <path
          d="M46 59.5A6.5 6.5 0 0 0 56.5 63"
          stroke="#10B981"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M64.5 57.5C64.5 54 67.2 51.8 70.5 51.8C73.8 51.8 76.2 53.8 76.2 56.8C76.2 59.4 74.2 61.3 70.6 63.9L66.8 66.8H76.8"
          stroke="#0F172A"
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <defs>
          <linearGradient id="o2-orbit-grad" x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
            <stop stopColor="#10B981" />
            <stop offset="1" stopColor="#0EA5E9" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

export function MeetO2Section() {
  const [question, setQuestion] = useState('');
  const [selectedFamily, setSelectedFamily] = useState<string>('parents');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    // UI-only phase: AI integration will connect here in a future release.
  };

  return (
    <section
      aria-labelledby="meet-o2-heading"
      className="relative py-14 sm:py-20"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-lg shadow-slate-900/5 sm:p-10">
            {/* Subtle blue-green ambient shapes */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-emerald-100/45 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-sky-100/45 blur-3xl"
            />

            <div className="relative z-10">
              {/* Top Header + Abstract O2 Visual */}
              <div className="flex flex-col-reverse items-start justify-between gap-6 sm:flex-row sm:items-center">
                <div className="max-w-xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3 py-1 text-[11px] font-bold tracking-wider text-emerald-800 uppercase">
                    <Sparkles className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                    O2 • Air Intelligence
                  </span>

                  <h2
                    id="meet-o2-heading"
                    className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
                  >
                    Meet O2
                  </h2>
                  <p className="mt-1 text-base font-semibold text-emerald-700 sm:text-lg">
                    Your Family Air Assistant
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                    I help you understand your city&apos;s air and make better everyday choices for your family.
                  </p>
                </div>

                <O2OrbitEmblem />
              </div>

              {/* Ask O2 Input */}
              <form onSubmit={handleSubmit} className="mt-7">
                <label htmlFor="meet-o2-input" className="visually-hidden">
                  Ask O2 about your air
                </label>
                <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-2 shadow-2xs transition-colors focus-within:border-emerald-400 focus-within:bg-white">
                  <input
                    id="meet-o2-input"
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask O2 about your air..."
                    className="min-h-10 min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
                  />
                  <button
                    type="submit"
                    aria-label="Send question to O2"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-colors hover:bg-emerald-700 active:scale-95"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Try asking quick-question chips */}
                <div className="mt-3.5">
                  <p className="text-xs font-semibold text-slate-500">Try asking</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {QUICK_QUESTIONS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setQuestion(chip)}
                        className="min-h-9 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-800 active:translate-y-0"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              </form>

              {/* Family Context Selector */}
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-semibold text-slate-600">
                  Who are you planning for?
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {FAMILY_CONTEXT_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const isSelected = selectedFamily === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSelectedFamily(option.id)}
                        aria-pressed={isSelected}
                        className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                          isSelected
                            ? 'border-emerald-400 bg-emerald-50/80 text-emerald-900 shadow-2xs ring-1 ring-emerald-300/60'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 ${
                            isSelected ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* AI Response Placeholder */}
              <div
                aria-live="polite"
                className="mt-6 rounded-2xl border border-dashed border-slate-200/90 bg-slate-50/60 px-5 py-6 text-center"
              >
                <p className="font-display text-sm font-bold text-slate-800">
                  O2 is ready to help
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  &ldquo;Ask a question about your city&apos;s air.&rdquo;
                </p>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
