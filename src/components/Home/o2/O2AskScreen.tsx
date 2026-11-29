import {
  ArrowUp,
  Baby,
  Footprints,
  HeartHandshake,
  Home as HomeIcon,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { AQICategory } from '../../../types/aqi';
import type { StationWithAQI } from '../../../types/station';
import { O2AtmosphericOrb } from './O2AtmosphericOrb';
import type { ChatMessage } from './o2Types';

const ASK_O2_CHIPS: Array<{ text: string; icon: typeof Baby }> = [
  { text: 'Can my child play outside today?', icon: Baby },
  { text: 'Is it a good time for my morning walk?', icon: Footprints },
  { text: 'How can I protect my parents from polluted air?', icon: HeartHandshake },
  { text: 'What can I do to improve indoor air?', icon: HomeIcon },
  { text: "Plan my day according to today's AQI.", icon: Sparkles },
];

interface O2AskScreenProps {
  station: StationWithAQI | null;
  aqiValue: number | null;
  category: AQICategory;
  groqActive: boolean;
  messages: ChatMessage[];
  chatInput: string;
  aiLoading: boolean;
  aiError: string | null;
  lastFailedQuestion: string | null;
  onChatInputChange: (value: string) => void;
  onSendMessage: (question: string, isRetry?: boolean) => void;
  onClearChat: () => void;
}

export function O2AskScreen({
  station,
  aqiValue,
  category,
  groqActive,
  messages,
  chatInput,
  aiLoading,
  aiError,
  lastFailedQuestion,
  onChatInputChange,
  onSendMessage,
  onClearChat,
}: O2AskScreenProps) {
  const [expandedChatIds, setExpandedChatIds] = useState<Record<string, boolean>>({});

  return (
    <div className="flex h-full min-h-[440px] flex-col justify-between gap-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <O2AtmosphericOrb category={category} compact />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-sm font-bold text-white">
                O2 Intelligence
              </p>
              {groqActive && (
                <span className="rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[9px] font-semibold text-cyan-200">
                  Powered by Groq AI
                </span>
              )}
            </div>
            <p className="text-[11px] text-cyan-200/75">
              {station ? `${station.city} · ${aqiValue ?? '—'} AQI` : 'Live station context'}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      <div
        aria-live="polite"
        className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 backdrop-blur-md"
      >
        <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-cyan-400/25 bg-white/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-slate-100">
          Hi! I&apos;m O2. Ask me about today&apos;s outdoor timing, your family&apos;s activities, or indoor air steps.
        </div>

        {messages.map((m) => {
          const isExpanded = Boolean(expandedChatIds[m.id]);
          return (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'rounded-tr-sm bg-gradient-to-r from-cyan-400 to-teal-400 font-semibold text-slate-950'
                    : 'rounded-tl-sm border border-cyan-400/25 bg-white/[0.07] text-slate-100'
                }`}
              >
                <p>{m.text}</p>
                {m.role === 'assistant' && m.dataNote && (
                  <div className="mt-2 border-t border-white/10 pt-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedChatIds((prev) => ({
                          ...prev,
                          [m.id]: !prev[m.id],
                        }))
                      }
                      className="text-[10px] font-semibold text-cyan-300 hover:underline"
                    >
                      {isExpanded ? 'Hide data context' : 'View data context'}
                    </button>
                    {isExpanded && (
                      <p className="mt-1 text-[10px] text-slate-400">
                        Measured context: {m.dataNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {aiLoading && (
          <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-cyan-400/25 bg-white/[0.07] px-3.5 py-2 text-xs text-cyan-200">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
            O2 is analyzing live readings...
          </div>
        )}

        {aiError && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {aiError}
            </span>
            {lastFailedQuestion && (
              <button
                type="button"
                onClick={() => onSendMessage(lastFailedQuestion, true)}
                className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950"
              >
                Retry
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {ASK_O2_CHIPS.map((chip) => {
          const Icon = chip.icon;
          return (
            <button
              key={chip.text}
              type="button"
              disabled={aiLoading}
              onClick={() => onSendMessage(chip.text)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-cyan-400/40 hover:bg-cyan-400/15 hover:text-cyan-200 disabled:opacity-60"
            >
              <Icon className="h-3 w-3 text-cyan-300" aria-hidden="true" />
              <span>{chip.text}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onSendMessage(chatInput);
        }}
        className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] p-1.5 focus-within:border-cyan-400/60"
      >
        <label htmlFor="o2-chat-input" className="visually-hidden">
          Message O2
        </label>
        <input
          id="o2-chat-input"
          type="text"
          value={chatInput}
          onChange={(e) => onChatInputChange(e.target.value)}
          placeholder="Ask O2 about your air..."
          className="min-h-10 min-w-0 flex-1 bg-transparent px-3 text-sm text-white placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={aiLoading || !chatInput.trim()}
          aria-label="Send message to O2"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 transition-all hover:brightness-105 disabled:opacity-40"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
