export type AQICategory =
  | 'Good'
  | 'Satisfactory'
  | 'Moderate'
  | 'Poor'
  | 'Very Poor'
  | 'Severe'
  | 'Unavailable';

export interface CPCBRecordRaw {
  country?: string;
  state?: string;
  city?: string;
  station?: string;
  last_update?: string;
  latitude?: string | number;
  longitude?: string | number;
  pollutant_id?: string;
  pollutant?: string;
  pollutant_min?: string | number;
  pollutant_max?: string | number;
  pollutant_avg?: string | number;
  avg_value?: string | number;
  value?: string | number;
}

export interface NormalizedStation {
  stationId: string;
  stationName: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  active: boolean;
  source: string;
}

export interface NormalizedAQI {
  stationId: string;
  aqi: number | null;
  aqiCategory: AQICategory;
  pollutants: {
    pm25: number | null;
    pm10: number | null;
    no2: number | null;
    so2: number | null;
    co: number | null;
    o3: number | null;
    nh3: number | null;
  };
  sourceTimestamp: string | null;
  fetchedAt: string;
  dataStatus: 'live' | 'delayed' | 'unavailable';
}

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

// Official Indian National AQI (CPCB) breakpoints
const PM25_BREAKPOINTS: readonly Breakpoint[] = [
  { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
  { cLow: 31, cHigh: 60, iLow: 51, iHigh: 100 },
  { cLow: 61, cHigh: 90, iLow: 101, iHigh: 200 },
  { cLow: 91, cHigh: 120, iLow: 201, iHigh: 300 },
  { cLow: 121, cHigh: 250, iLow: 301, iHigh: 400 },
  { cLow: 251, cHigh: 500, iLow: 401, iHigh: 500 },
];

const PM10_BREAKPOINTS: readonly Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 101, cHigh: 250, iLow: 101, iHigh: 200 },
  { cLow: 251, cHigh: 350, iLow: 201, iHigh: 300 },
  { cLow: 351, cHigh: 430, iLow: 301, iHigh: 400 },
  { cLow: 431, cHigh: 600, iLow: 401, iHigh: 500 },
];

const NO2_BREAKPOINTS: readonly Breakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 81, cHigh: 180, iLow: 101, iHigh: 200 },
  { cLow: 181, cHigh: 280, iLow: 201, iHigh: 300 },
  { cLow: 281, cHigh: 400, iLow: 301, iHigh: 400 },
  { cLow: 401, cHigh: 800, iLow: 401, iHigh: 500 },
];

const SO2_BREAKPOINTS: readonly Breakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 81, cHigh: 380, iLow: 101, iHigh: 200 },
  { cLow: 381, cHigh: 800, iLow: 201, iHigh: 300 },
  { cLow: 801, cHigh: 1600, iLow: 301, iHigh: 400 },
  { cLow: 1601, cHigh: 2620, iLow: 401, iHigh: 500 },
];

const O3_BREAKPOINTS: readonly Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 101, cHigh: 168, iLow: 101, iHigh: 200 },
  { cLow: 169, cHigh: 208, iLow: 201, iHigh: 300 },
  { cLow: 209, cHigh: 748, iLow: 301, iHigh: 400 },
  { cLow: 749, cHigh: 1000, iLow: 401, iHigh: 500 },
];

const NH3_BREAKPOINTS: readonly Breakpoint[] = [
  { cLow: 0, cHigh: 200, iLow: 0, iHigh: 50 },
  { cLow: 201, cHigh: 400, iLow: 51, iHigh: 100 },
  { cLow: 401, cHigh: 800, iLow: 101, iHigh: 200 },
  { cLow: 801, cHigh: 1200, iLow: 201, iHigh: 300 },
  { cLow: 1201, cHigh: 1800, iLow: 301, iHigh: 400 },
  { cLow: 1801, cHigh: 2400, iLow: 401, iHigh: 500 },
];

function computeSubIndex(value: number | null, table: readonly Breakpoint[]): number | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  for (const bp of table) {
    if (value <= bp.cHigh) {
      const ratio = (value - bp.cLow) / Math.max(1, bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }
  return 500;
}

export function classifyAQI(aqi: number | null): AQICategory {
  if (aqi === null || !Number.isFinite(aqi) || aqi < 0) return 'Unavailable';
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

function toStationId(state: string, city: string, station: string): string {
  const raw = `${state}_${city}_${station}`.toLowerCase();
  return raw
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function parseNumeric(val: string | number | undefined): number | null {
  if (val === undefined || val === null || val === '' || val === 'NA') return null;
  const num = typeof val === 'number' ? val : Number.parseFloat(String(val));
  return Number.isFinite(num) ? num : null;
}

function parsePollutantValue(val: string | number | undefined): number | null {
  const num = parseNumeric(val);
  if (num === null || num < 0 || num > 5000) return null;
  return Math.round(num * 100) / 100;
}

function isValidIndianCoordinate(lat: number | null, lon: number | null): lat is number {
  return (
    lat !== null &&
    lon !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= 5 &&
    lat <= 38 &&
    lon >= 67 &&
    lon <= 98
  );
}

function parseCpcbTimestamp(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const ddmmyyyy = /^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy, hh, min, ss = '00'] = ddmmyyyy;
    const iso = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}+05:30`;
    const parsed = Date.parse(iso);
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

export interface ParsedCPCBResult {
  stations: NormalizedStation[];
  readings: NormalizedAQI[];
  totalRawRecords: number;
  skippedCount: number;
  pagesFetched?: number;
  reportedTotal?: number;
  distinctStates?: number;
  validReadingsCount?: number;
  paginationComplete?: boolean;
  duplicateStationIds?: number;
}

export interface CPCBCompletenessThresholds {
  minStations: number;
  minStates: number;
  minValidReadingsRatio: number;
  baselineStationCount?: number;
  minBaselineRatio: number;
}

export interface CPCBCompletenessReport {
  ok: boolean;
  reason?: string;
  stationsCount: number;
  distinctStates: number;
  validReadingsCount: number;
  validReadingsRatio: number;
  paginationComplete: boolean;
  duplicateStationIds: number;
  validTimestampsCount: number;
}

export class CPCBError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 502) {
    super(message);
    this.name = 'CPCBError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function sanitizeErrorText(input: string): string {
  return input
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/api-key=[^&\s]+/gi, 'api-key=[redacted]')
    .slice(0, 200);
}

function classifyNetworkFailure(
  errorName: string,
  causeCode: string | null
): 'DNS' | 'TLS' | 'CONNECTION_RESET' | 'CONNECTION_TIMEOUT' | 'OTHER' {
  if (
    errorName === 'TimeoutError' ||
    causeCode === 'UND_ERR_CONNECT_TIMEOUT' ||
    causeCode === 'ETIMEDOUT'
  ) {
    return 'CONNECTION_TIMEOUT';
  }
  if (causeCode === 'ENOTFOUND' || causeCode === 'EAI_AGAIN' || causeCode === 'EAI_FAIL') {
    return 'DNS';
  }
  if (
    causeCode &&
    (causeCode.startsWith('CERT_') ||
      causeCode.startsWith('ERR_TLS_') ||
      causeCode === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
      causeCode === 'DEPTH_ZERO_SELF_SIGNED_CERT')
  ) {
    return 'TLS';
  }
  if (
    causeCode === 'ECONNRESET' ||
    causeCode === 'EPIPE' ||
    causeCode === 'UND_ERR_SOCKET' ||
    causeCode === 'ECONNREFUSED'
  ) {
    return 'CONNECTION_RESET';
  }
  return 'OTHER';
}

async function fetchCPCBPage(
  baseUrl: string,
  apiKey: string,
  offset: number,
  limit: number,
  timeoutMs = 7_000
): Promise<{ records: CPCBRecordRaw[]; total: number }> {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new CPCBError('CPCB_INVALID_BASE_URL', 'CPCB_API_BASE_URL is not a valid URL', 503);
  }

  url.searchParams.set('api-key', apiKey);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('offset', String(offset));

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const errorName = err instanceof Error ? err.name : 'UnknownError';
    const errorMessage = err instanceof Error ? sanitizeErrorText(err.message) : 'Unknown error';
    const causeObj =
      err instanceof Error && err.cause && typeof err.cause === 'object'
        ? (err.cause as { code?: unknown; message?: unknown })
        : null;
    const causeCode = causeObj && typeof causeObj.code === 'string' ? causeObj.code : null;
    const causeMessage =
      causeObj && typeof causeObj.message === 'string'
        ? sanitizeErrorText(causeObj.message)
        : null;
    const category = classifyNetworkFailure(errorName, causeCode);

    console.error(
      JSON.stringify({
        event: 'cpcb_fetch_network_detail',
        category,
        errorName,
        errorMessage,
        causeCode,
        causeMessage,
      })
    );

    const isTimeout = errorName === 'TimeoutError';
    throw new CPCBError(
      isTimeout ? 'CPCB_TIMEOUT' : 'CPCB_NETWORK_ERROR',
      isTimeout
        ? 'CPCB upstream request timed out'
        : `Network error reaching CPCB upstream (${category}${causeCode ? `: ${causeCode}` : ''})`,
      isTimeout ? 504 : 502
    );
  }

  if (response.status === 429) {
    throw new CPCBError('CPCB_RATE_LIMITED', 'CPCB upstream rate limit reached', 429);
  }

  if (response.status === 401 || response.status === 403) {
    throw new CPCBError('CPCB_AUTH_REJECTED', 'CPCB upstream rejected credentials', 502);
  }

  if (!response.ok) {
    throw new CPCBError(
      'CPCB_HTTP_ERROR',
      `CPCB upstream responded with status ${response.status}`,
      502
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new CPCBError('CPCB_MALFORMED_JSON', 'Malformed JSON from CPCB upstream', 502);
  }

  if (!payload || typeof payload !== 'object') {
    throw new CPCBError('CPCB_INVALID_PAYLOAD', 'Unexpected payload structure from CPCB upstream', 502);
  }

  const typed = payload as { records?: unknown; total?: unknown };
  const records = Array.isArray(typed.records) ? (typed.records as CPCBRecordRaw[]) : [];
  const total =
    typeof typed.total === 'number'
      ? typed.total
      : typeof typed.total === 'string'
        ? Number.parseInt(typed.total, 10) || records.length
        : records.length;

  return { records, total };
}

function logSafeBaseUrlDiagnostic(baseUrl: string): void {
  const isEnvConfigured = Boolean(process.env.CPCB_API_BASE_URL?.trim());
  let isExpectedHost = false;
  try {
    const parsed = new URL(baseUrl);
    isExpectedHost = parsed.hostname === 'api.data.gov.in';
  } catch {
    isExpectedHost = false;
  }

  console.info(
    JSON.stringify({
      event: 'cpcb_base_url_check',
      cpcbBaseUrlConfigured: isEnvConfigured,
      isDataGovHost: isExpectedHost,
    })
  );
}

export const CPCB_PAGE_LIMIT = 1000;
export const CPCB_MAX_PAGES = 6;
const DEFAULT_CPCB_MIN_STATIONS = 250;
const DEFAULT_CPCB_MIN_PARTIAL_STATIONS = 20;
const DEFAULT_CPCB_MIN_STATES = 15;
const DEFAULT_CPCB_MIN_VALID_READINGS_RATIO = 0.5;
const DEFAULT_CPCB_MIN_BASELINE_RATIO = 0.55;

function parseEnvPositiveNumber(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getCPCBCompletenessThresholds(
  baselineStationCount?: number
): CPCBCompletenessThresholds {
  return {
    minStations: Math.floor(
      parseEnvPositiveNumber(process.env.CPCB_MIN_STATIONS, DEFAULT_CPCB_MIN_STATIONS)
    ),
    minStates: Math.floor(
      parseEnvPositiveNumber(process.env.CPCB_MIN_STATES, DEFAULT_CPCB_MIN_STATES)
    ),
    minValidReadingsRatio: Math.min(
      1,
      parseEnvPositiveNumber(
        process.env.CPCB_MIN_VALID_READINGS_RATIO,
        DEFAULT_CPCB_MIN_VALID_READINGS_RATIO
      )
    ),
    baselineStationCount,
    minBaselineRatio: Math.min(
      1,
      parseEnvPositiveNumber(
        process.env.CPCB_MIN_BASELINE_RATIO,
        DEFAULT_CPCB_MIN_BASELINE_RATIO
      )
    ),
  };
}

export function validateCPCBSnapshot(
  result: ParsedCPCBResult,
  thresholds: Partial<CPCBCompletenessThresholds> = {}
): CPCBCompletenessReport {
  const cfg = {
    ...getCPCBCompletenessThresholds(thresholds.baselineStationCount),
    ...thresholds,
  };

  const stationsCount = result.stations.length;
  const distinctStates =
    result.distinctStates ??
    new Set(result.stations.map((s) => s.state.trim()).filter(Boolean)).size;

  const validReadingsCount =
    result.validReadingsCount ??
    result.readings.filter((r) => r.aqi !== null && Number.isFinite(r.aqi) && r.aqi >= 0).length;
  const validReadingsRatio = stationsCount > 0 ? validReadingsCount / stationsCount : 0;

  const seenIds = new Set<string>();
  let duplicateStationIds = result.duplicateStationIds ?? 0;
  let invalidStationIds = 0;
  for (const s of result.stations) {
    if (!s.stationId || s.stationId.trim().length < 2) {
      invalidStationIds += 1;
    }
    if (seenIds.has(s.stationId)) {
      duplicateStationIds += 1;
    }
    seenIds.add(s.stationId);
  }

  const validTimestampsCount = result.readings.filter(
    (r) => r.sourceTimestamp !== null && Number.isFinite(Date.parse(r.sourceTimestamp))
  ).length;
  const paginationComplete = result.paginationComplete ?? true;

  const buildReport = (ok: boolean, reason?: string): CPCBCompletenessReport => ({
    ok,
    reason,
    stationsCount,
    distinctStates,
    validReadingsCount,
    validReadingsRatio: Math.round(validReadingsRatio * 1000) / 1000,
    paginationComplete,
    duplicateStationIds,
    validTimestampsCount,
  });

  if (stationsCount === 0) {
    return buildReport(false, 'No valid stations parsed from CPCB payload');
  }
  if (invalidStationIds > 0) {
    return buildReport(false, `Found ${invalidStationIds} invalid station IDs`);
  }
  if (duplicateStationIds > 0) {
    return buildReport(false, `Found ${duplicateStationIds} duplicate station IDs`);
  }
  if (!paginationComplete) {
    return buildReport(false, 'CPCB pagination ended before collecting reported total');
  }
  if (stationsCount < cfg.minStations) {
    return buildReport(
      false,
      `Station count ${stationsCount} is below completeness threshold ${cfg.minStations}`
    );
  }
  if (distinctStates < cfg.minStates) {
    return buildReport(
      false,
      `Distinct state count ${distinctStates} is below completeness threshold ${cfg.minStates}`
    );
  }
  if (
    cfg.baselineStationCount &&
    cfg.baselineStationCount >= cfg.minStations &&
    stationsCount < Math.floor(cfg.baselineStationCount * cfg.minBaselineRatio)
  ) {
    return buildReport(
      false,
      `Station count ${stationsCount} dropped sharply below baseline ${cfg.baselineStationCount}`
    );
  }
  if (validReadingsRatio < cfg.minValidReadingsRatio) {
    return buildReport(
      false,
      `Valid AQI reading coverage ${Math.round(validReadingsRatio * 100)}% is below ${Math.round(cfg.minValidReadingsRatio * 100)}%`
    );
  }
  if (validTimestampsCount === 0) {
    return buildReport(false, 'No valid source timestamps found in CPCB readings');
  }

  return buildReport(true);
}

export function isCompleteCPCBSnapshot(
  result: ParsedCPCBResult,
  thresholds: Partial<CPCBCompletenessThresholds> = {}
): boolean {
  return validateCPCBSnapshot(result, thresholds).ok;
}

/**
 * Validates whether a CPCB snapshot is safe for station-level partial merging
 * into an already-populated database (updates received valid stations while
 * retaining missing stations' existing readings).
 */
export function validatePartialCPCBSnapshot(
  result: ParsedCPCBResult,
  minPartialStations = Math.floor(
    parseEnvPositiveNumber(
      process.env.CPCB_MIN_PARTIAL_STATIONS,
      DEFAULT_CPCB_MIN_PARTIAL_STATIONS
    )
  )
): CPCBCompletenessReport {
  const fullReport = validateCPCBSnapshot(result);
  if (fullReport.ok) {
    return fullReport;
  }

  if (fullReport.stationsCount < minPartialStations) {
    return {
      ...fullReport,
      ok: false,
      reason: `Station count ${fullReport.stationsCount} is below partial merge minimum ${minPartialStations}`,
    };
  }
  if (fullReport.duplicateStationIds > 0) {
    return fullReport;
  }
  if (fullReport.validReadingsRatio < DEFAULT_CPCB_MIN_VALID_READINGS_RATIO) {
    return fullReport;
  }
  if (fullReport.validTimestampsCount === 0) {
    return fullReport;
  }

  return {
    ...fullReport,
    ok: true,
    reason: undefined,
  };
}

export interface CPCBPaginationMeta {
  records: CPCBRecordRaw[];
  pagesFetched: number;
  reportedTotal: number;
  paginationComplete: boolean;
}

export async function fetchAllCPCBRecordsWithMeta(
  fetchPage: (
    offset: number,
    limit: number
  ) => Promise<{ records: CPCBRecordRaw[]; total: number }>,
  pageLimit = CPCB_PAGE_LIMIT,
  maxPages = CPCB_MAX_PAGES,
  totalBudgetMs?: number
): Promise<CPCBPaginationMeta> {
  const startedAt = Date.now();
  const firstPage = await fetchPage(0, pageLimit);
  const allRecords: CPCBRecordRaw[] = [...firstPage.records];
  const initialTotal = firstPage.total;

  if (firstPage.records.length === 0 || allRecords.length >= initialTotal) {
    return {
      records: allRecords,
      pagesFetched: 1,
      reportedTotal: initialTotal,
      paginationComplete: firstPage.records.length > 0 && allRecords.length >= initialTotal,
    };
  }

  let offset = firstPage.records.length;
  let pagesFetched = 1;
  let effectiveTotal = initialTotal;
  let stoppedEarlyEmpty = false;

  while (pagesFetched < maxPages && allRecords.length < effectiveTotal) {
    if (totalBudgetMs && Date.now() - startedAt > totalBudgetMs) {
      throw new CPCBError('CPCB_TIMEOUT', 'CPCB pagination exceeded request time budget', 504);
    }

    const nextPage = await fetchPage(offset, pageLimit);
    pagesFetched += 1;

    if (nextPage.records.length === 0) {
      stoppedEarlyEmpty = true;
      break;
    }

    allRecords.push(...nextPage.records);
    offset += nextPage.records.length;

    if (nextPage.total > 0) {
      effectiveTotal = Math.min(initialTotal, nextPage.total);
    }
    if (allRecords.length >= effectiveTotal) {
      break;
    }
  }

  const paginationComplete =
    !stoppedEarlyEmpty && allRecords.length > 0 && allRecords.length >= effectiveTotal;

  return {
    records: allRecords,
    pagesFetched,
    reportedTotal: effectiveTotal,
    paginationComplete,
  };
}

export async function fetchAllCPCBRecords(
  fetchPage: (
    offset: number,
    limit: number
  ) => Promise<{ records: CPCBRecordRaw[]; total: number }>,
  pageLimit = CPCB_PAGE_LIMIT,
  maxPages = CPCB_MAX_PAGES
): Promise<CPCBRecordRaw[]> {
  const meta = await fetchAllCPCBRecordsWithMeta(fetchPage, pageLimit, maxPages);
  return meta.records;
}

export interface FetchCPCBDataOptions {
  baselineStationCount?: number;
  pageTimeoutMs?: number;
  totalBudgetMs?: number;
  enforceCompleteness?: boolean;
}

export async function fetchCPCBData(
  options: FetchCPCBDataOptions = {}
): Promise<ParsedCPCBResult> {
  const apiKey = process.env.CPCB_API_KEY?.trim();
  const baseUrl =
    process.env.CPCB_API_BASE_URL?.trim() ||
    'https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69';

  if (!apiKey) {
    throw new CPCBError('CPCB_API_KEY_MISSING', 'CPCB_API_KEY is not configured', 503);
  }

  logSafeBaseUrlDiagnostic(baseUrl);
  console.info(JSON.stringify({ event: 'cpcb_fetch_started', timestamp: new Date().toISOString() }));

  const paginationMeta = await fetchAllCPCBRecordsWithMeta(
    (offset, limit) => fetchCPCBPage(baseUrl, apiKey, offset, limit, options.pageTimeoutMs ?? 7_000),
    CPCB_PAGE_LIMIT,
    CPCB_MAX_PAGES,
    options.totalBudgetMs
  );
  const allRecords = paginationMeta.records;

  if (allRecords.length === 0) {
    throw new CPCBError('CPCB_EMPTY_DATASET', 'CPCB upstream returned an empty dataset', 502);
  }

  const firstRow = allRecords[0];
  if (firstRow && typeof firstRow === 'object') {
    const samplePollutantIds = Array.from(
      new Set(
        allRecords
          .slice(0, 30)
          .map((r) => String(r.pollutant_id ?? r.pollutant ?? '').trim())
          .filter(Boolean)
      )
    ).slice(0, 10);

    console.info(
      JSON.stringify({
        event: 'cpcb_schema_check',
        totalRawRecords: allRecords.length,
        recordKeys: Object.keys(firstRow),
        samplePollutantIds,
        sampleAvgRawType: typeof (firstRow.pollutant_avg ?? firstRow.avg_value ?? firstRow.value),
      })
    );
  }

  const stationMap = new Map<
    string,
    {
      station: NormalizedStation;
      pollutants: NormalizedAQI['pollutants'];
      sourceTimestamp: string | null;
    }
  >();

  const fetchedAt = new Date().toISOString();
  let skippedCount = 0;

  for (const row of allRecords) {
    const stationName = row.station?.trim();
    const city = row.city?.trim();
    const state = row.state?.trim() || 'India';
    const lat = parseNumeric(row.latitude);
    const lon = parseNumeric(row.longitude);

    if (!stationName || !city || !isValidIndianCoordinate(lat, lon)) {
      skippedCount += 1;
      continue;
    }

    const stationId = toStationId(state, city, stationName);
    if (stationId.length < 2) {
      skippedCount += 1;
      continue;
    }

    let entry = stationMap.get(stationId);
    if (!entry) {
      entry = {
        station: {
          stationId,
          stationName,
          city,
          state,
          latitude: lat,
          longitude: lon as number,
          active: true,
          source: 'CPCB / data.gov.in',
        },
        pollutants: {
          pm25: null,
          pm10: null,
          no2: null,
          so2: null,
          co: null,
          o3: null,
          nh3: null,
        },
        sourceTimestamp: parseCpcbTimestamp(row.last_update),
      };
      stationMap.set(stationId, entry);
    }

    const rawAvg = row.pollutant_avg ?? row.avg_value ?? row.value;
    const avgVal = parsePollutantValue(rawAvg);
    const pid = (row.pollutant_id ?? row.pollutant ?? '')
      .trim()
      .toUpperCase()
      .replace(/[\s_]+/g, '');

    if (pid === 'PM2.5' || pid === 'PM25') entry.pollutants.pm25 = avgVal;
    else if (pid === 'PM10') entry.pollutants.pm10 = avgVal;
    else if (pid === 'NO2') entry.pollutants.no2 = avgVal;
    else if (pid === 'SO2') entry.pollutants.so2 = avgVal;
    else if (pid === 'CO') entry.pollutants.co = avgVal;
    else if (pid === 'OZONE' || pid === 'O3') entry.pollutants.o3 = avgVal;
    else if (pid === 'NH3') entry.pollutants.nh3 = avgVal;
  }

  const stations: NormalizedStation[] = [];
  const readings: NormalizedAQI[] = [];

  for (const { station, pollutants, sourceTimestamp } of stationMap.values()) {
    const subIndices = [
      computeSubIndex(pollutants.pm25, PM25_BREAKPOINTS),
      computeSubIndex(pollutants.pm10, PM10_BREAKPOINTS),
      computeSubIndex(pollutants.no2, NO2_BREAKPOINTS),
      computeSubIndex(pollutants.so2, SO2_BREAKPOINTS),
      computeSubIndex(pollutants.o3, O3_BREAKPOINTS),
      computeSubIndex(pollutants.nh3, NH3_BREAKPOINTS),
    ].filter((v): v is number => v !== null);

    const aqi = subIndices.length > 0 ? Math.max(...subIndices) : null;
    const aqiCategory = classifyAQI(aqi);

    stations.push(station);
    readings.push({
      stationId: station.stationId,
      aqi,
      aqiCategory,
      pollutants,
      sourceTimestamp,
      fetchedAt,
      dataStatus: aqi !== null ? 'live' : 'unavailable',
    });
  }

  const distinctStates = new Set(stations.map((s) => s.state.trim()).filter(Boolean)).size;
  const validReadingsCount = readings.filter(
    (r) => r.aqi !== null && Number.isFinite(r.aqi) && r.aqi >= 0
  ).length;
  const sortedTimestamps = readings
    .map((r) => r.sourceTimestamp)
    .filter((ts): ts is string => Boolean(ts))
    .sort();

  const result: ParsedCPCBResult = {
    stations,
    readings,
    totalRawRecords: allRecords.length,
    skippedCount,
    pagesFetched: paginationMeta.pagesFetched,
    reportedTotal: paginationMeta.reportedTotal,
    distinctStates,
    validReadingsCount,
    paginationComplete: paginationMeta.paginationComplete,
    duplicateStationIds: 0,
  };

  const report = validateCPCBSnapshot(result, {
    baselineStationCount: options.baselineStationCount,
  });

  console.info(
    JSON.stringify({
      event: 'cpcb_fetch_summary',
      pagesFetched: paginationMeta.pagesFetched,
      rawRecords: allRecords.length,
      reportedTotal: paginationMeta.reportedTotal,
      mergedStations: stations.length,
      distinctStates,
      validReadings: validReadingsCount,
      oldestSourceTimestamp: sortedTimestamps[0] ?? null,
      newestSourceTimestamp: sortedTimestamps[sortedTimestamps.length - 1] ?? null,
      completenessOk: report.ok,
      completenessReason: report.reason ?? null,
    })
  );

  if (options.enforceCompleteness !== false && !report.ok) {
    throw new CPCBError(
      'CPCB_PARTIAL_DATASET',
      report.reason ?? 'CPCB upstream returned an incomplete dataset',
      502
    );
  }

  return result;
}
