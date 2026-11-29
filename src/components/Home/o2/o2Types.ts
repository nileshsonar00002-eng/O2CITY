import type { AQICategory } from '../../../types/aqi';

export type O2Screen = 'welcome' | 'home' | 'family' | 'plan' | 'ask';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  dataNote?: string;
}

export function getOrbAtmosphere(category: AQICategory) {
  switch (category) {
    case 'Good':
    case 'Satisfactory':
      return {
        glow: 'from-cyan-400/35 via-teal-400/25 to-emerald-400/30',
        ring: '#2dd4bf',
        badge: 'border-teal-400/40 bg-teal-400/15 text-teal-200',
      };
    case 'Moderate':
    case 'Poor':
      return {
        glow: 'from-amber-400/30 via-cyan-400/20 to-orange-400/25',
        ring: '#fbbf24',
        badge: 'border-amber-400/40 bg-amber-400/15 text-amber-200',
      };
    case 'Very Poor':
    case 'Severe':
      return {
        glow: 'from-rose-500/35 via-amber-500/20 to-cyan-400/20',
        ring: '#f87171',
        badge: 'border-rose-400/40 bg-rose-500/20 text-rose-200',
      };
    default:
      return {
        glow: 'from-cyan-400/30 via-sky-400/20 to-teal-400/25',
        ring: '#22d3ee',
        badge: 'border-cyan-400/35 bg-cyan-400/15 text-cyan-200',
      };
  }
}
