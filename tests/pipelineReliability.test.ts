import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CPCBError,
  isCompleteCPCBSnapshot,
  validateCPCBSnapshot,
  type NormalizedAQI,
  type NormalizedStation,
  type ParsedCPCBResult,
} from '../api/_lib/cpcb.ts';
import {
  NO_STORE_CACHE_CONTROL,
  PUBLIC_CACHE_CONTROL,
  resolveLatestStationsState,
} from '../api/_lib/stationsState.ts';
import { fetchLatestAQI, isFirestoreSnapshotFresh } from '../src/services/aqiService.ts';

function buildDataset(stateCount: number, stationsPerState: number, fetchedAt: string): ParsedCPCBResult {
  const stations: NormalizedStation[] = [];
  const readings: NormalizedAQI[] = [];

  for (let st = 0; st < stateCount; st += 1) {
    const state = `State_${st + 1}`;
    for (let i = 0; i < stationsPerState; i += 1) {
      const stationId = `state-${st + 1}-city-${i + 1}-station-${i + 1}`;
      stations.push({
        stationId,
        stationName: `Station ${st + 1}-${i + 1}`,
        city: `City ${i + 1}`,
        state,
        latitude: 20 + st * 0.2,
        longitude: 75 + i * 0.1,
        active: true,
        source: 'CPCB / data.gov.in',
      });
      readings.push({
        stationId,
        aqi: 120 + ((st + i) % 80),
        aqiCategory: 'Moderate',
        pollutants: {
          pm25: 55,
          pm10: 110,
          no2: 30,
          so2: 12,
          co: 0.9,
          o3: 24,
          nh3: 18,
        },
        sourceTimestamp: fetchedAt,
        fetchedAt,
        dataStatus: 'live',
      });
    }
  }

  return {
    stations,
    readings,
    totalRawRecords: stations.length * 6,
    skippedCount: 0,
    pagesFetched: 4,
    reportedTotal: stations.length * 6,
    distinctStates: stateCount,
    validReadingsCount: stations.length,
    paginationComplete: true,
    duplicateStationIds: 0,
  };
}

describe('CPCB snapshot completeness & pipeline reliability', () => {
  const nowIso = '2026-12-02T05:00:00.000Z';
  const staleIso = '2026-12-02T02:00:00.000Z';
  const nowMs = Date.parse(nowIso);

  it('TEST 1: Full CPCB dataset is accepted', () => {
    const full = buildDataset(28, 18, nowIso); // 504 stations, 28 states
    const report = validateCPCBSnapshot(full);
    assert.equal(report.ok, true);
    assert.equal(isCompleteCPCBSnapshot(full), true);
  });

  it('TEST 2: CPCB response containing only 4 states is rejected as partial', () => {
    const partial4 = buildDataset(4, 20, nowIso); // 80 stations, 4 states
    const report = validateCPCBSnapshot(partial4);
    assert.equal(report.ok, false);
    assert.match(report.reason ?? '', /below completeness threshold/i);
  });

  it('TEST 3: CPCB response containing only 8 states is rejected as partial', () => {
    const partial8 = buildDataset(8, 35, nowIso); // 280 stations, 8 states
    const report = validateCPCBSnapshot(partial8);
    assert.equal(report.ok, false);
    assert.match(report.reason ?? '', /Distinct state count 8/i);
  });

  it('TEST 4: CPCB timeout/error preserves existing complete Supabase dataset', async () => {
    const cached = buildDataset(28, 18, staleIso);
    const readingsMap = new Map(cached.readings.map((r) => [r.stationId, r]));

    const resolved = await resolveLatestStationsState({
      stations: cached.stations,
      readingsMap,
      latestFetchedAt: staleIso,
      cpcbConfigured: true,
      nowMs,
      fetchFresh: async () => {
        throw new CPCBError('CPCB_TIMEOUT', 'CPCB upstream request timed out', 504);
      },
      persistFresh: async () => {
        throw new Error('persistFresh should not be called on timeout');
      },
    });

    assert.equal(resolved.status, 200);
    assert.equal(resolved.stations.length, cached.stations.length);
    assert.equal(resolved.fallbackUsed, 'supabase_cached');
    assert.equal(resolved.refreshAccepted, false);
    assert.equal(resolved.cacheControl, NO_STORE_CACHE_CONTROL);
    assert.equal(resolved.readingsMap.get(cached.stations[0]!.stationId)?.dataStatus, 'delayed');
  });

  it('TEST 5: Partial CPCB response does NOT replace complete station dataset', async () => {
    const cached = buildDataset(28, 18, staleIso);
    const readingsMap = new Map(cached.readings.map((r) => [r.stationId, r]));
    const partial8 = buildDataset(8, 15, nowIso);
    let persistCalled = false;

    const resolved = await resolveLatestStationsState({
      stations: cached.stations,
      readingsMap,
      latestFetchedAt: staleIso,
      cpcbConfigured: true,
      nowMs,
      fetchFresh: async () => partial8,
      validateFresh: validateCPCBSnapshot,
      persistFresh: async () => {
        persistCalled = true;
      },
    });

    assert.equal(persistCalled, false);
    assert.equal(resolved.status, 200);
    assert.equal(resolved.stations.length, cached.stations.length);
    assert.equal(resolved.refreshAccepted, false);
    assert.equal(resolved.fallbackUsed, 'supabase_cached');
  });

  it('TEST 6: Old Firestore fallback is rejected when beyond maximum freshness', async () => {
    const nov27 = '2026-11-27T08:10:55.539Z';
    assert.equal(isFirestoreSnapshotFresh(nov27, nowMs), false);

    const oldFirestoreStations = buildDataset(28, 15, nov27).stations.map((s) => ({
      ...s,
      aqi: 140,
      aqiCategory: 'Moderate' as const,
      pollutants: {
        pm25: 60,
        pm10: 120,
        no2: 20,
        so2: 10,
        co: 1,
        o3: 20,
        nh3: 15,
      },
      sourceTimestamp: nov27,
      fetchedAt: nov27,
      dataStatus: 'live' as const,
    }));

    const result = await fetchLatestAQI({
      nowMs,
      fetchImpl: async () => new Response(JSON.stringify({ error: 'timeout' }), { status: 504 }),
      fetchFirestoreImpl: async () => ({
        stations: oldFirestoreStations,
        lastUpdated: nov27,
      }),
    });

    assert.equal(result.stations.length, 0);
    assert.equal(result.meta.dataStatus, 'unavailable');
  });

  it('TEST 7: Valid fresh dataset is accepted, persisted, and cacheable', async () => {
    const cached = buildDataset(28, 18, staleIso);
    const readingsMap = new Map(cached.readings.map((r) => [r.stationId, r]));
    const fresh = buildDataset(30, 19, nowIso);
    let persistedCount = 0;

    const resolved = await resolveLatestStationsState({
      stations: cached.stations,
      readingsMap,
      latestFetchedAt: staleIso,
      cpcbConfigured: true,
      nowMs,
      fetchFresh: async () => fresh,
      validateFresh: validateCPCBSnapshot,
      persistFresh: async (sts) => {
        persistedCount = sts.length;
      },
    });

    assert.equal(resolved.status, 200);
    assert.equal(resolved.refreshAccepted, true);
    assert.equal(resolved.fallbackUsed, 'none');
    assert.equal(resolved.stations.length, fresh.stations.length);
    assert.equal(persistedCount, fresh.stations.length);
    assert.equal(resolved.cacheControl, PUBLIC_CACHE_CONTROL);
  });

  it('TEST 8: Partial dataset is never cached as a successful full response', async () => {
    const partial4 = buildDataset(4, 15, nowIso);

    // Case A: Cached Supabase exists -> served with no-store
    const cached = buildDataset(28, 18, staleIso);
    const withCache = await resolveLatestStationsState({
      stations: cached.stations,
      readingsMap: new Map(cached.readings.map((r) => [r.stationId, r])),
      latestFetchedAt: staleIso,
      cpcbConfigured: true,
      nowMs,
      fetchFresh: async () => partial4,
      validateFresh: validateCPCBSnapshot,
      persistFresh: async () => undefined,
    });
    assert.equal(withCache.cacheControl, NO_STORE_CACHE_CONTROL);

    // Case B: No cached Supabase exists -> 503 with no-store (never 200 partial)
    const withoutCache = await resolveLatestStationsState({
      stations: [],
      readingsMap: new Map(),
      latestFetchedAt: null,
      cpcbConfigured: true,
      nowMs,
      fetchFresh: async () => partial4,
      validateFresh: validateCPCBSnapshot,
      persistFresh: async () => undefined,
    });
    assert.equal(withoutCache.status, 503);
    assert.equal(withoutCache.stations.length, 0);
    assert.equal(withoutCache.cacheControl, NO_STORE_CACHE_CONTROL);
  });
});
