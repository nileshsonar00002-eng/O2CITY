import {
  AlertTriangle,
  Check,
  ChevronDown,
  Home as HomeIcon,
  MessageCircle,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunrise,
} from 'lucide-react';
import { useState } from 'react';
import type {
  O2ExposureSummary,
  O2FamilyMember,
  O2PlanCard,
  O2PlanStatus,
} from '../../../utils/o2Planner';

function getPeriodIcon(period: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'AT HOME') {
  switch (period) {
    case 'MORNING':
      return Sunrise;
    case 'AFTERNOON':
      return Sun;
    case 'EVENING':
      return Moon;
    default:
      return HomeIcon;
  }
}

function getPlanStatusBadge(status: O2PlanStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'indoor':
      return {
        label: 'INDOOR',
        className: 'border-rose-400/35 bg-rose-500/15 text-rose-200',
      };
    case 'caution':
      return {
        label: 'CAUTION',
        className: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
      };
    default:
      return {
        label: 'GO',
        className: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
      };
  }
}

interface O2PlanScreenProps {
  savedMembers: O2FamilyMember[];
  selectedMemberId: string | null;
  exposureSummary: O2ExposureSummary;
  activePlan: O2PlanCard[];
  planLoading: boolean;
  isAiPlanActive: boolean;
  planError: string | null;
  onSelectMember: (id: string | null) => void;
  onRefreshAi: () => void;
  onManageFamily: () => void;
  onAskO2: () => void;
}

export function O2PlanScreen({
  savedMembers,
  selectedMemberId,
  exposureSummary,
  activePlan,
  planLoading,
  isAiPlanActive,
  planError,
  onSelectMember,
  onRefreshAi,
  onManageFamily,
  onAskO2,
}: O2PlanScreenProps) {
  const [expandedTimeline, setExpandedTimeline] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles
            className={`h-3.5 w-3.5 ${
              planLoading
                ? 'animate-pulse text-cyan-300'
                : isAiPlanActive
                  ? 'text-cyan-300'
                  : 'text-slate-400'
            }`}
            aria-hidden="true"
          />
          {planLoading
            ? 'Personalizing with O2 AI...'
            : isAiPlanActive
              ? `O2 AI · ${exposureSummary.focusLabel}`
              : `Live Plan · ${exposureSummary.focusLabel}`}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={planLoading}
            onClick={onRefreshAi}
            className="font-semibold text-cyan-300 hover:underline disabled:opacity-50"
          >
            {planLoading ? 'Updating...' : 'Refresh AI'}
          </button>
          <button
            type="button"
            onClick={onManageFamily}
            className="font-semibold text-cyan-300 hover:underline"
          >
            Manage Family
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onSelectMember(null)}
          className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
            selectedMemberId === null
              ? 'border-cyan-400 bg-cyan-400/20 text-cyan-100'
              : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
          }`}
        >
          All Family ({savedMembers.length})
        </button>
        {savedMembers.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelectMember(m.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
              selectedMemberId === m.id
                ? 'border-cyan-400 bg-cyan-400/20 text-cyan-100'
                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
            }`}
          >
            <span>{m.name}</span>
            {m.sensitivity && m.sensitivity !== 'none' && (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
            )}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-cyan-400/20 bg-white/[0.04] p-2.5 text-center backdrop-blur-md">
        <div className="rounded-xl bg-white/[0.03] px-2 py-2">
          <p className="text-[9px] font-bold tracking-wider text-cyan-300/80 uppercase">
            Outdoor Cap
          </p>
          <p className="mt-0.5 text-xs font-bold text-white">
            {exposureSummary.outdoorWindow}
          </p>
        </div>
        <div className="rounded-xl bg-white/[0.03] px-2 py-2">
          <p className="text-[9px] font-bold tracking-wider text-cyan-300/80 uppercase">
            Mask
          </p>
          <p className="mt-0.5 text-xs font-bold text-white">
            {exposureSummary.maskAdvice}
          </p>
        </div>
        <div className="rounded-xl bg-white/[0.03] px-2 py-2">
          <p className="text-[9px] font-bold tracking-wider text-cyan-300/80 uppercase">
            Windows
          </p>
          <p className="mt-0.5 text-xs font-bold text-white">
            {exposureSummary.ventilationAdvice}
          </p>
        </div>
      </div>

      {planError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-[11px] text-amber-200">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {planError}
          </span>
          <button
            type="button"
            disabled={planLoading}
            onClick={onRefreshAi}
            className="rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {activePlan.map((item) => {
          const Icon = getPeriodIcon(item.period);
          const isExpanded = expandedTimeline === item.period;
          const badge = getPlanStatusBadge(item.status);
          return (
            <div
              key={item.period}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <span className="text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                      {item.period}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedTimeline(isExpanded ? null : item.period)
                      }
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-0.5 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-white/10"
                    >
                      <span>Why?</span>
                      <ChevronDown
                        className={`h-3 w-3 transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                <p className="mt-2.5 text-xs font-bold leading-snug text-white">
                  {item.recommendation}
                </p>
              </div>

              <div className="mt-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center gap-1.5 rounded-lg bg-teal-400/10 px-2.5 py-1 text-teal-200">
                  <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.whatToDo}</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-rose-500/10 px-2.5 py-1 text-rose-200">
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.whatToAvoid}</span>
                </div>
              </div>

              {isExpanded && (
                <div className="mt-2.5 border-t border-white/10 pt-2 text-[10px] text-slate-300">
                  <p>{item.why}</p>
                  <p className="mt-1 text-slate-400">{item.dataContext}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAskO2}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-teal-400 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        <span>Ask O2 About This Plan</span>
      </button>
    </div>
  );
}
