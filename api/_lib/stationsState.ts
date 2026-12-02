import type {
  FetchCPCBDataOptions,
  NormalizedAQI,
  NormalizedStation,
  ParsedCPCBResult,
  validateCPCBSnapshot,
} from './cpcb.js';

export const STALE_THRESHOLD_MS = 65 * 60_000;
export const PUBLIC_CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=600';
export const NO_STORE_CACHE_CONTROL = 'no-store';

export interface ResolveLatestStationsInput {
  stations: NormalizedStation[];
  readingsMap: Map<string, NormalizedAQI>;
  latestFetchedAt: string | null;
  cpcbConfigured: boolean;
  nowMs?: number;
  fetchFresh?: (opts: FetchCPCBDataOptions) => Promise<ParsedCPCBResult>;
  validateFresh?: typeof validateCPCBSnapshot;
  persistFresh?: (
    stations: readonly NormalizedStation[],
    readings: readonly NormalizedAQI[],
    skippedCount: number
  ) => Promise<unknown>;
}

export interface ResolveLatestStationsOutput {
  status: number;
  cacheControl: string;
  stations: NormalizedStation[];
  readingsMap: Map<string, NormalizedAQI>;
  latestFetchedAt: string | null;
  refreshAttempted: boolean;
  refreshAccepted: boolean;
  fallbackUsed: 'none' | 'supabase_cached';
  errorCode?: string;
  errorMessage?: string;
}

function extractErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && (err as { code: unknown }).code) {
    return String((err as { code: unknown }).code);
  }
  if (err instanceof Error) {
    return err.name;
  }
  return 'UNKNOWN';
}

export async function resolveLatestStationsState(
  input: ResolveLatestStationsInput
): Promise<ResolveLatestStationsOutput> {
  const nowMs = input.nowMs ?? Date.now();
  let stations = [...input.stations];
  let readingsMap = new Map(input.readingsMap);
  let latestFetchedAt = input.latestFetchedAt;

  const isStale =
    stations.length === 0 ||
    !latestFetchedAt ||
    nowMs - Date.parse(latestFetchedAt) > STALE_THRESHOLD_MS;

  let refreshAttempted = false;
  let refreshAccepted = false;
  let fallbackUsed: 'none' | 'supabase_cached' = 'none';
  let errorCode: string | undefined;
  let errorMessage: string | undefined;

  if (isStale && input.cpcbConfigured && input.fetchFresh && input.persistFresh) {
    refreshAttempted = true;
    try {
      const fetchOpts: FetchCPCBDataOptions = {
        baselineStationCount: stations.length > 0 ? stations.length : undefined,
        ...(stations.length > 0 ? { pageTimeoutMs: 4_500, totalBudgetMs: 6_500 } : {}),
      };
      const fresh = await input.fetchFresh(fetchOpts);
      if (input.validateFresh) {
        const report = input.validateFresh(fresh, {
          baselineStationCount: stations.length > 0 ? stations.length : undefined,
        });
        if (!report.ok) {
          const partialErr = new Error(
            report.reason ?? 'CPCB upstream returned an incomplete dataset'
          ) as Error & { code?: string };
          partialErr.code = 'CPCB_PARTIAL_DATASET';
          throw partialErr;
        }
      }

      stations = fresh.stations;
      readingsMap = new Map(fresh.readings.map((r) => [r.stationId, r]));
      latestFetchedAt = fresh.readings[0]?.fetchedAt ?? new Date(nowMs).toISOString();
      refreshAccepted = true;
      await input.persistFresh(fresh.stations, fresh.readings, fresh.skippedCount);
    } catch (err) {
      errorCode = extractErrorCode(err);
      errorMessage = err instanceof Error ? err.message : 'Background refresh failed';

      if (stations.length > 0) {
        fallbackUsed = 'supabase_cached';
        for (const [id, reading] of readingsMap.entries()) {
          readingsMap.set(id, { ...reading, dataStatus: 'delayed' });
        }
      }
    }
  }

  console.info(
    JSON.stringify({
      event: 'stations_latest_resolved',
      isStale,
      refreshAttempted,
      refreshAccepted,
      fallbackUsed,
      stationsCount: stations.length,
      errorCode: errorCode ?? null,
    })
  );

  if (stations.length === 0) {
    return {
      status: 503,
      cacheControl: NO_STORE_CACHE_CONTROL,
      stations: [],
      readingsMap,
      latestFetchedAt,
      refreshAttempted,
      refreshAccepted: false,
      fallbackUsed: 'none',
      errorCode: errorCode ?? 'NO_COMPLETE_DATASET',
      errorMessage: errorMessage ?? 'No complete air-quality dataset is currently available.',
    };
  }

  const cacheControl =
    fallbackUsed !== 'none' || (refreshAttempted && !refreshAccepted)
      ? NO_STORE_CACHE_CONTROL
      : PUBLIC_CACHE_CONTROL;

  return {
    status: 200,
    cacheControl,
    stations,
    readingsMap,
    latestFetchedAt,
    refreshAttempted,
    refreshAccepted,
    fallbackUsed,
    errorCode,
    errorMessage,
  };
}
