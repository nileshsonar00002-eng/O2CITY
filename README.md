# O2CITY — Know Your Air. Live Better.

GenAI-powered air quality intelligence and personal family air assistant for Indian cities and households.  
Combines live CPCB station data, Mappls interactive mapping, WeatherAPI conditions, and Groq-powered family air planning.

**Live demo:** [https://o2city.vercel.app](https://o2city.vercel.app)  
**Repository:** [https://github.com/nileshsonar00002-eng/O2CITY](https://github.com/nileshsonar00002-eng/O2CITY)

## Problem
People see an AQI number on a dashboard, but rarely know what it actually means for their family's daily routine—whether children can play outside, when seniors should stay indoors, or what practical steps help at home. **O2CITY** turns live Indian monitoring station readings into clear, personalized daily guidance.

## Features
- **Live India AQI Map (Mappls):** Interactive map with 50 km nearby station markers, State / City / Station selectors, and station side-card pollutant history (`src/components/AQIMap/AQIMap.tsx`, `src/pages/Map/MapPage.tsx`).
- **Real-time AQI & Weather Dashboard:** Displays live AQI, category, pollutants (`PM2.5`, `PM10`, `NO2`, `SO2`, `CO`, `O3`, `NH3`), freshness status, and WeatherAPI temperature (`src/components/AQIStatus/FloatingAQICard.tsx`, `api/weather.ts`).
- **O2 — Personal Family Air Intelligence (GenAI):** Multi-screen assistant (`Welcome`, `Air Status`, `My Family`, `My Plan`, `Ask O2`) powered by Groq (`llama-3.3-70b-versatile`) with authoritative server-side station/weather resolution and deterministic baseline fallback (`src/components/Home/MeetO2Section.tsx`, `src/utils/o2Planner.ts`, `api/airwatch-ai.ts`).
- **Analytics & AI Air Story:** National AQI distribution, dominant pollutants, state/city rankings, deterministic short-term outlook, and AI-assisted Q&A (`src/pages/Analytics/AnalyticsPage.tsx`, `api/analytics/summary.ts`).
- **Everyday Action Awareness:** Practical household actions (*Plant More Trees*, *Choose EVs*, *Say No to Smoking*, *Walk More*) in `src/components/Home/SmallActionsSection.tsx`.

## How Each Requirement Is Met
| Requirement | Feature | Where |
|---|---|---|
| Location-aware air quality | GPS detection + nearest CPCB station & distance | `src/hooks/useLocation.ts`, `src/components/AQIMap/AQIMap.tsx` |
| Live AQI & weather context | CPCB station readings + WeatherAPI temperature | `api/_lib/stationsHandler.ts`, `api/_lib/weather.ts`, `src/components/AQIStatus/FloatingAQICard.tsx` |
| Personalized family air plan | Morning, Afternoon, Evening & At Home AI/baseline plan | `api/airwatch-ai.ts`, `api/_lib/o2AiLogic.ts`, `src/utils/o2Planner.ts` |
| Natural-language AI Q&A | Session-aware `Ask O2` chat with Groq & context inspection | `src/components/Home/MeetO2Section.tsx`, `api/_lib/o2AiLogic.ts` |
| Indoor & daily air guidance | Home air tips, family profile & action cards | `src/components/Home/HomeAirAndProfilesSections.tsx`, `src/components/Home/SmallActionsSection.tsx` |

## Architecture
```text
data.gov.in (CPCB)
  -> /api/ingest/cpcb (paginated ingestion)
  -> Supabase (stations, aqi_latest, aqi_history)
  -> /api/stations/latest & /api/aqi/history (CDN cached)
  -> React + Vite UI (Mappls + FloatingAQICard + O2 Assistant)

O2 Assistant / Analytics AI:
React UI
  -> /api/airwatch-ai (resolves authoritative Supabase AQI + WeatherAPI tempC)
  -> Groq Chat Completions API (llama-3.3-70b-versatile)
  -> Structured Plan / Chat Response (with deterministic fallback where applicable)
```
Frontend code never receives `SUPABASE_SECRET_KEY`, `CPCB_API_KEY`, `WEATHERAPI_KEY`, or `GROQ_API_KEY`.

## Setup
```bash
npm install
cp .env.example .env.local   # Add client-safe VITE_MAPPLS_MAP_KEY for local UI dev
npm run dev
```

### Build, Lint & Tests
```bash
npm run lint
npm run build
node --test tests/*.test.ts
```

## Environment Variables
- **Server-only (Vercel Project Environment Variables):**
  - `SUPABASE_URL`, `SUPABASE_SECRET_KEY`
  - `CPCB_API_KEY`, `CPCB_API_BASE_URL`
  - `WEATHERAPI_KEY`
  - `GROQ_API_KEY`, `GROQ_MODEL` (optional override; defaults to `llama-3.3-70b-versatile`)
  - `CRON_SECRET` / `INGEST_CRON_SECRET`
- **Client-safe (`VITE_*`):**
  - `VITE_MAPPLS_MAP_KEY`

Never prefix server secrets with `VITE_` or commit `.env.local`.

## Security & Privacy
- All AI, weather, CPCB, and Supabase admin calls execute server-side in `api/`.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) are configured in `vercel.json`.
- `Ask O2` enforces message length limits, bounded 6-turn session history, request timeouts, and safe error mapping without leaking keys or headers.
- Family profile preferences are stored only in browser `sessionStorage` and GPS coordinates are not persisted on the server.

## Accessibility
- AQI is communicated with numeric values, category labels, and color coding (never color alone).
- Keyboard-accessible navigation, `aria-current`, `aria-live`, and `prefers-reduced-motion` support.

## Tests
`node --test tests/*.test.ts` runs 4 test suites:
- `tests/cpcbPagination.test.ts` — Paginated CPCB record collection and safe terminal conditions
- `tests/ingestBucket.test.ts` — UTC hourly bucket normalization
- `tests/analytics.test.ts` — AQI distribution, city/state rankings, dominant pollutants, and deterministic forecast
- `tests/o2Groq.test.ts` — Groq `family_chat`, `family_plan`, `story`/`ask` fallback, history capping, error mapping, and secret non-leakage

## Limitations
- Upstream CPCB station updates can occasionally be delayed or unavailable; O2 explicitly marks and discloses delayed/stale readings.
- Distance-based station estimates represent the nearest active monitoring station, not hyper-local street sensors.
- O2 provides general air-awareness guidance, not medical advice.

## Data Sources
- **Air Quality:** Central Pollution Control Board (CPCB) via `data.gov.in`
- **Weather:** WeatherAPI (`weatherapi.com`)
- **Maps:** Mappls (`mappls.com`)
- **GenAI Inference:** Groq (`api.groq.com`)
