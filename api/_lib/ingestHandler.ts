import type {
  FetchCPCBDataOptions,
  NormalizedAQI,
  NormalizedStation,
  ParsedCPCBResult,
  validateCPCBSnapshot,
  validatePartialCPCBSnapshot,
} from './cpcb.js';
import type { IngestSummary } from './ingestService.js';

export interface IngestAuthEnv {
  cronSecret?: string;
  ingestCronSecret?: string;
  isProd: boolean;
}

export interface IngestLockState {
  inProgress: boolean;
  acquiredAtMs?: number;
  ttlMs?: number;
}

export const DEFAULT_INGEST_LOCK_TTL_MS = 15_000;
export const DEFAULT_INGEST_COOLDOWN_MS = 120_000;

function normalizeTimestampMs(ts: string | null | undefined): number | null {
  if (!ts) return null;
  const parsed = Date.parse(ts);
  return Number.isFinite(parsed) ? parsed : null;
}

export function filterChangedHistoryReadings(
  readings: readonly NormalizedAQI[],
  existingSourceTimestamps: ReadonlyMap<string, string | null>
): NormalizedAQI[] {
  return readings.filter((r) => {
    if (r.aqi === null) return false;
    const incomingMs = normalizeTimestampMs(r.sourceTimestamp);
    if (incomingMs === null) return true;
    const existingMs = normalizeTimestampMs(existingSourceTimestamps.get(r.stationId));
    if (existingMs === null) return true;
    return existingMs !== incomingMs;
  });
}

export function isAuthorizedIngestionHeader(
  authHeader: string | undefined,
  env: IngestAuthEnv
): boolean {
  const expectedSecret = env.cronSecret?.trim() || env.ingestCronSecret?.trim();
  if (expectedSecret) {
    return (authHeader ?? '') === `Bearer ${expectedSecret}`;
  }
  return !env.isProd;
}

export interface ExecuteIngestInput {
  method: string | undefined;
  authHeader: string | undefined;
  authEnv: IngestAuthEnv;
  supabaseConfigured: boolean;
  cpcbConfigured: boolean;
  nowMs?: number;
  cooldownMs?: number;
  getBaselineCount?: () => Promise<number | undefined>;
  getLastIngestAt?: () => Promise<string | null>;
  fetchCPCB: (opts: FetchCPCBDataOptions) => Promise<ParsedCPCBResult>;
  validateSnapshot: typeof validateCPCBSnapshot;
  validatePartialSnapshot?: typeof validatePartialCPCBSnapshot;
  persistData: (
    stations: readonly NormalizedStation[],
    readings: readonly NormalizedAQI[],
    skippedCount: number
  ) => Promise<IngestSummary>;
  lockState?: IngestLockState;
}

export interface ExecuteIngestResult {
  status: number;
  body: Record<string, unknown>;
}

const defaultLockState: IngestLockState = {
  inProgress: false,
  ttlMs: DEFAULT_INGEST_LOCK_TTL_MS,
};

function extractCodeAndStatus(err: unknown): {
  stage: 'CPCB_FETCH' | 'SUPABASE_WRITE' | 'UNKNOWN';
  code: string;
  statusCode: number;
  message: string;
} {
  const name = err instanceof Error ? err.name : 'UnexpectedError';
  const message = err instanceof Error ? err.message : 'Unexpected error';
  const code =
    err && typeof err === 'object' && 'code' in err && (err as { code: unknown }).code
      ? String((err as { code: unknown }).code)
      : 'INTERNAL_ERROR';
  const statusCode =
    err &&
    typeof err === 'object' &&
    'statusCode' in err &&
    typeof (err as { statusCode: unknown }).statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : 500;

  if (name === 'CPCBError' || code.startsWith('CPCB_')) {
    return { stage: 'CPCB_FETCH', code, statusCode, message };
  }
  if (name === 'DatabaseIngestError' || code.startsWith('SUPABASE_') || code === 'INVALID_FETCHED_AT') {
    return { stage: 'SUPABASE_WRITE', code, statusCode, message };
  }
  return { stage: 'UNKNOWN', code, statusCode, message: name };
}

export async function executeCpcbIngestRequest(
  input: ExecuteIngestInput
): Promise<ExecuteIngestResult> {
  const startedAt = input.nowMs ?? Date.now();
  const lock = input.lockState ?? defaultLockState;
  const lockTtlMs = lock.ttlMs ?? DEFAULT_INGEST_LOCK_TTL_MS;

  if (input.method !== 'POST' && input.method !== 'GET') {
    return { status: 405, body: { success: false, error: 'Method not allowed' } };
  }

  if (!isAuthorizedIngestionHeader(input.authHeader, input.authEnv)) {
    return { status: 401, body: { success: false, error: 'Unauthorized' } };
  }

  if (!input.supabaseConfigured) {
    console.error(
      JSON.stringify({
        event: 'cron_ingest_failed',
        stage: 'CONFIG',
        code: 'SUPABASE_ENV_MISSING',
        durationMs: Date.now() - startedAt,
      })
    );
    return {
      status: 503,
      body: {
        success: false,
        stage: 'CONFIG',
        code: 'SUPABASE_ENV_MISSING',
        error: 'Server database credentials are not configured',
      },
    };
  }

  if (!input.cpcbConfigured) {
    console.error(
      JSON.stringify({
        event: 'cron_ingest_failed',
        stage: 'CONFIG',
        code: 'CPCB_ENV_MISSING',
        durationMs: Date.now() - startedAt,
      })
    );
    return {
      status: 503,
      body: {
        success: false,
        stage: 'CONFIG',
        code: 'CPCB_ENV_MISSING',
        error: 'CPCB API credentials are not configured',
      },
    };
  }

  const isLockExpired =
    lock.inProgress &&
    typeof lock.acquiredAtMs === 'number' &&
    startedAt - lock.acquiredAtMs > lockTtlMs;
  if (isLockExpired) {
    lock.inProgress = false;
    lock.acquiredAtMs = undefined;
  }

  if (lock.inProgress) {
    console.warn(
      JSON.stringify({
        event: 'cron_ingest_rejected',
        code: 'INGEST_IN_PROGRESS',
        durationMs: 0,
      })
    );
    return {
      status: 409,
      body: {
        success: false,
        stage: 'LOCK',
        code: 'INGEST_IN_PROGRESS',
        error: 'Another CPCB ingestion run is already in progress.',
      },
    };
  }

  const cooldownMs = input.cooldownMs ?? DEFAULT_INGEST_COOLDOWN_MS;
  if (input.getLastIngestAt && cooldownMs > 0) {
    const lastIngestIso = await input.getLastIngestAt().catch(() => null);
    const lastIngestMs = normalizeTimestampMs(lastIngestIso);
    if (lastIngestMs !== null && startedAt - lastIngestMs < cooldownMs) {
      console.info(
        JSON.stringify({
          event: 'cron_ingest_skipped_cooldown',
          lastIngestAt: lastIngestIso,
          cooldownMs,
        })
      );
      return {
        status: 200,
        body: {
          success: true,
          skippedOverlap: true,
          reason: 'Recent ingestion completed within cooldown window.',
          lastIngestAt: lastIngestIso,
        },
      };
    }
  }

  lock.inProgress = true;
  lock.acquiredAtMs = startedAt;
  try {
    const baselineStationCount = input.getBaselineCount
      ? await input.getBaselineCount().catch(() => undefined)
      : undefined;

    console.info(
      JSON.stringify({
        event: 'cron_ingest_started',
        baselineStationCount: baselineStationCount ?? null,
        timestamp: new Date(startedAt).toISOString(),
      })
    );

    // Reserve ~4.5s on a 10s serverless function for Supabase persistence + HTTP response.
    const fresh = await input.fetchCPCB({
      baselineStationCount,
      pageTimeoutMs: 3_500,
      totalBudgetMs: 5_500,
      enforceCompleteness: false,
    });

    const fullReport = input.validateSnapshot(fresh, { baselineStationCount });
    let mergeMode: 'full' | 'partial_merge' = 'full';

    if (!fullReport.ok) {
      const canTryPartialMerge =
        typeof baselineStationCount === 'number' &&
        baselineStationCount > 0 &&
        Boolean(input.validatePartialSnapshot);

      const partialReport = canTryPartialMerge
        ? input.validatePartialSnapshot!(fresh)
        : fullReport;

      if (!canTryPartialMerge || !partialReport.ok) {
        console.warn(
          JSON.stringify({
            event: 'cron_ingest_rejected',
            code: 'CPCB_PARTIAL_DATASET',
            reason: partialReport.reason ?? fullReport.reason ?? null,
            stationsCount: partialReport.stationsCount,
            distinctStates: partialReport.distinctStates,
            durationMs: Date.now() - startedAt,
          })
        );
        return {
          status: 502,
          body: {
            success: false,
            stage: 'CPCB_FETCH',
            code: 'CPCB_PARTIAL_DATASET',
            error:
              partialReport.reason ??
              fullReport.reason ??
              'CPCB upstream returned an incomplete dataset',
          },
        };
      }

      mergeMode = 'partial_merge';
    }

    const summary = await input.persistData(fresh.stations, fresh.readings, fresh.skippedCount);

    console.info(
      JSON.stringify({
        event: 'cron_ingest_succeeded',
        mergeMode,
        stationsProcessed: summary.stationsProcessed,
        updated: summary.updated,
        historyInserted: summary.historyInserted ?? 0,
        skipped: summary.skipped,
        durationMs: Date.now() - startedAt,
      })
    );

    return {
      status: 200,
      body: { ...summary, mergeMode },
    };
  } catch (err) {
    const parsed = extractCodeAndStatus(err);
    const eventName =
      parsed.code === 'CPCB_PARTIAL_DATASET' ? 'cron_ingest_rejected' : 'cron_ingest_failed';

    console.error(
      JSON.stringify({
        event: eventName,
        stage: parsed.stage,
        code: parsed.code,
        message: parsed.message,
        durationMs: Date.now() - startedAt,
      })
    );

    return {
      status: parsed.statusCode,
      body: {
        success: false,
        stage: parsed.stage,
        code: parsed.code,
        error:
          parsed.stage === 'UNKNOWN'
            ? 'CPCB ingestion failed due to an internal server error.'
            : parsed.message,
      },
    };
  } finally {
    lock.inProgress = false;
    lock.acquiredAtMs = undefined;
  }
}
