import type { AQIHistoryPoint, AQIResponseMeta } from '../types/aqi';
import type { CitySummary, StationWithAQI } from '../types/station';
import { getAQICategory } from '../utils/aqi.ts';

export const MAX_FIRESTORE_AGE_MS = 6 * 60 * 60 * 1000;

export interface LatestAQIResponse {
  stations: StationWithAQI[];
  meta: AQIResponseMeta;
}

export interface FetchLatestAQIDeps {
  fetchImpl?: typeof fetch;
  fetchFirestoreImpl?: () => Promise<{
    stations: StationWithAQI[];
    lastUpdated: string | null;
  }>;
  nowMs?: number;
  maxFirestoreAgeMs?: number;
}

export function isFirestoreSnapshotFresh(
  lastUpdated: string | null | undefined,
  nowMs = Date.now(),
  maxAgeMs = MAX_FIRESTORE_AGE_MS
): boolean {
  if (!lastUpdated) return false;
  const parsedMs = Date.parse(lastUpdated);
  if (!Number.isFinite(parsedMs)) return false;
  return nowMs - parsedMs <= maxAgeMs;
}

export async function fetchLatestAQI(deps: FetchLatestAQIDeps = {}): Promise<LatestAQIResponse> {
  const fetchFn = deps.fetchImpl ?? fetch;
  const nowMs = deps.nowMs ?? Date.now();
  const maxFirestoreAgeMs = deps.maxFirestoreAgeMs ?? MAX_FIRESTORE_AGE_MS;

  try {
    const response = await fetchFn('/api/stations/latest', {
      headers: { Accept: 'application/json' },
    });

    if (response.ok) {
      const data = (await response.json()) as Partial<LatestAQIResponse> & {
        count?: number;
        lastUpdated?: string | null;
        dataStatus?: LatestAQIResponse['meta']['dataStatus'];
      };
      if (Array.isArray(data.stations) && data.stations.length > 0) {
        return {
          stations: data.stations,
          meta: data.meta ?? {
            totalStations: data.count ?? data.stations.length,
            lastUpdated: data.lastUpdated ?? null,
            dataStatus: data.dataStatus ?? 'live',
            source: 'CPCB / data.gov.in via O2CITY',
          },
        };
      }
    }
  } catch {
    // Fall through to freshness-checked Firestore fallback if configured
  }

  try {
    const fetchFirestore =
      deps.fetchFirestoreImpl ??
      (await import('./firebaseService')).fetchLatestFromFirestore;
    const firestoreData = await fetchFirestore();
    if (
      firestoreData.stations.length > 0 &&
      isFirestoreSnapshotFresh(firestoreData.lastUpdated, nowMs, maxFirestoreAgeMs)
    ) {
      return {
        stations: firestoreData.stations,
        meta: {
          totalStations: firestoreData.stations.length,
          lastUpdated: firestoreData.lastUpdated,
          dataStatus: 'delayed',
          source: 'Firebase Firestore',
        },
      };
    }
  } catch {
    // Handled below with honest unavailable state
  }

  return {
    stations: [],
    meta: {
      totalStations: 0,
      lastUpdated: null,
      dataStatus: 'unavailable',
      source: 'CPCB / data.gov.in',
    },
  };
}

export async function fetchStationHistory(
  stationId: string,
  limit = 24
): Promise<AQIHistoryPoint[]> {
  try {
    const params = new URLSearchParams({
      stationId,
      limit: String(limit),
    });
    const response = await fetch(`/api/aqi/history?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { history?: AQIHistoryPoint[] };
    return Array.isArray(data.history) ? data.history : [];
  } catch {
    return [];
  }
}

/**
 * Aggregates station-level AQI readings into city-level summaries for search and analytics.
 */
export function aggregateCities(stations: readonly StationWithAQI[]): CitySummary[] {
  const grouped = new Map<string, StationWithAQI[]>();

  for (const station of stations) {
    const key = `${station.city.toLowerCase()}__${station.state.toLowerCase()}`;
    const list = grouped.get(key) ?? [];
    list.push(station);
    grouped.set(key, list);
  }

  const summaries: CitySummary[] = [];

  for (const group of grouped.values()) {
    const primaryStation =
      group.find((s) => s.aqi !== null) ?? group[0]!;
    const validAqis = group
      .map((s) => s.aqi)
      .filter((v): v is number => v !== null && Number.isFinite(v));

    const averageAqi =
      validAqis.length > 0
        ? Math.round(validAqis.reduce((acc, v) => acc + v, 0) / validAqis.length)
        : null;

    const latestTs = group
      .map((s) => s.fetchedAt ?? s.sourceTimestamp)
      .filter((t): t is string => Boolean(t))
      .sort()
      .at(-1) ?? null;

    summaries.push({
      city: primaryStation.city,
      state: primaryStation.state,
      stationCount: group.length,
      averageAqi,
      aqiCategory: getAQICategory(averageAqi),
      primaryStation,
      lastUpdated: latestTs,
    });
  }

  return summaries.sort((a, b) => a.city.localeCompare(b.city));
}
