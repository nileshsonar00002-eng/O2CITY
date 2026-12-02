import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CPCBError,
  validateCPCBSnapshot,
  validatePartialCPCBSnapshot,
  type NormalizedAQI,
  type NormalizedStation,
  type ParsedCPCBResult,
} from '../api/_lib/cpcb.ts';
import {
  executeCpcbIngestRequest,
  filterChangedHistoryReadings,
  isAuthorizedIngestionHeader,
  type IngestLockState,
} from '../api/_lib/ingestHandler.ts';

function buildSnapshot(stateCount: number, stationsPerState: number, ts: string): ParsedCPCBResult {
  const stations: NormalizedStation[] = [];
  const readings: NormalizedAQI[] = [];

  for (let s = 0; s < stateCount; s += 1) {
    const state = `State_${s + 1}`;
    for (let i = 0; i < stationsPerState; i += 1) {
      const stationId = `st-${s + 1}-${i + 1}`;
      stations.push({
        stationId,
        stationName: `Station ${s + 1}-${i + 1}`,
        city: `City ${i + 1}`,
        state,
        latitude: 20 + s * 0.2,
        longitude: 75 + i * 0.1,
        active: true,
        source: 'CPCB / data.gov.in',
      });
      readings.push({
        stationId,
        aqi: 110 + ((s + i) % 60),
        aqiCategory: 'Moderate',
        pollutants: {
          pm25: 50,
          pm10: 95,
          no2: 24,
          so2: 11,
          co: 0.8,
          o3: 22,
          nh3: 15,
        },
        sourceTimestamp: ts,
        fetchedAt: ts,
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

describe('Vercel Cron CPCB ingestion', () => {
  const ts = '2026-12-02T06:00:00.000Z';

  it('configures a valid 30-minute Vercel cron job in vercel.json', () => {
    const vercelPath = path.resolve(process.cwd(), 'vercel.json');
    const config = JSON.parse(fs.readFileSync(vercelPath, 'utf8')) as {
      crons?: Array<{ path: string; schedule: string }>;
    };
    assert.ok(Array.isArray(config.crons));
    assert.deepEqual(config.crons, [
      {
        path: '/api/ingest/cpcb',
        schedule: '*/30 * * * *',
      },
    ]);
  });

  it('authorizes valid Bearer CRON_SECRET and rejects unauthorized requests', async () => {
    assert.equal(
      isAuthorizedIngestionHeader('Bearer super-secret', {
        cronSecret: 'super-secret',
        isProd: true,
      }),
      true
    );
    assert.equal(
      isAuthorizedIngestionHeader('Bearer wrong-secret', {
        cronSecret: 'super-secret',
        isProd: true,
      }),
      false
    );
    assert.equal(
      isAuthorizedIngestionHeader(undefined, {
        cronSecret: undefined,
        isProd: true,
      }),
      false
    );

    const unauth = await executeCpcbIngestRequest({
      method: 'GET',
      authHeader: 'Bearer wrong',
      authEnv: { cronSecret: 'super-secret', isProd: true },
      supabaseConfigured: true,
      cpcbConfigured: true,
      fetchCPCB: async () => buildSnapshot(28, 18, ts),
      validateSnapshot: validateCPCBSnapshot,
      validatePartialSnapshot: validatePartialCPCBSnapshot,
      persistData: async () => ({
        success: true,
        stationsProcessed: 0,
        updated: 0,
        historyInserted: 0,
        skipped: 0,
        timestamp: ts,
      }),
      lockState: { inProgress: false },
    });

    assert.equal(unauth.status, 401);
    assert.equal(unauth.body.success, false);
  });

  it('executes successful first-time ingestion when database baseline is empty (0 stations)', async () => {
    const full = buildSnapshot(28, 18, ts);
    let persisted = 0;

    const res = await executeCpcbIngestRequest({
      method: 'GET',
      authHeader: 'Bearer cron-secret-123',
      authEnv: { cronSecret: 'cron-secret-123', isProd: true },
      supabaseConfigured: true,
      cpcbConfigured: true,
      getBaselineCount: async () => 0,
      fetchCPCB: async () => full,
      validateSnapshot: validateCPCBSnapshot,
      validatePartialSnapshot: validatePartialCPCBSnapshot,
      persistData: async (stations) => {
        persisted = stations.length;
        return {
          success: true,
          stationsProcessed: stations.length,
          updated: stations.length,
          historyInserted: stations.length,
          skipped: 0,
          timestamp: ts,
        };
      },
      lockState: { inProgress: false },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.mergeMode, 'full');
    assert.equal(persisted, full.stations.length);
  });

  it('merges valid partial CPCB station updates while retaining missing stations in Supabase', async () => {
    // Existing DB has 504 stations; CPCB returns 90 valid stations across 6 states.
    const existingStore = new Map<string, { aqi: number | null; fetchedAt: string }>();
    for (let i = 0; i < 504; i += 1) {
      existingStore.set(`existing-${i}`, { aqi: 100, fetchedAt: '2026-12-02T05:00:00.000Z' });
    }
    const partialValid = buildSnapshot(6, 15, ts); // 90 valid stations

    const res = await executeCpcbIngestRequest({
      method: 'GET',
      authHeader: 'Bearer cron-secret-123',
      authEnv: { cronSecret: 'cron-secret-123', isProd: true },
      supabaseConfigured: true,
      cpcbConfigured: true,
      getBaselineCount: async () => existingStore.size,
      fetchCPCB: async () => partialValid,
      validateSnapshot: validateCPCBSnapshot,
      validatePartialSnapshot: validatePartialCPCBSnapshot,
      persistData: async (stations, readings) => {
        // Upsert-only merge: updates received stations, retains missing stations
        for (const r of readings) {
          existingStore.set(r.stationId, { aqi: r.aqi, fetchedAt: r.fetchedAt });
        }
        return {
          success: true,
          stationsProcessed: stations.length,
          updated: readings.length,
          historyInserted: readings.length,
          skipped: 0,
          timestamp: ts,
        };
      },
      lockState: { inProgress: false },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.mergeMode, 'partial_merge');
    assert.equal(res.body.stationsProcessed, 90);
    // Missing stations retained with their previous readings
    assert.equal(existingStore.get('existing-0')?.aqi, 100);
    assert.equal(existingStore.size, 504 + 90);
  });

  it('rejects suspiciously incomplete CPCB snapshot without writing to Supabase', async () => {
    const tinySuspicious = buildSnapshot(1, 5, ts); // Only 5 stations -> rejected
    let persistCalled = false;

    const res = await executeCpcbIngestRequest({
      method: 'GET',
      authHeader: 'Bearer cron-secret-123',
      authEnv: { cronSecret: 'cron-secret-123', isProd: true },
      supabaseConfigured: true,
      cpcbConfigured: true,
      getBaselineCount: async () => 580,
      fetchCPCB: async () => tinySuspicious,
      validateSnapshot: validateCPCBSnapshot,
      validatePartialSnapshot: validatePartialCPCBSnapshot,
      persistData: async () => {
        persistCalled = true;
        return {
          success: true,
          stationsProcessed: 0,
          updated: 0,
          historyInserted: 0,
          skipped: 0,
          timestamp: ts,
        };
      },
      lockState: { inProgress: false },
    });

    assert.equal(res.status, 502);
    assert.equal(res.body.code, 'CPCB_PARTIAL_DATASET');
    assert.equal(persistCalled, false);
  });

  it('handles CPCB timeout cleanly and releases lock afterward', async () => {
    let persistCalled = false;
    const lockState: IngestLockState = { inProgress: false };

    const res = await executeCpcbIngestRequest({
      method: 'GET',
      authHeader: 'Bearer cron-secret-123',
      authEnv: { cronSecret: 'cron-secret-123', isProd: true },
      supabaseConfigured: true,
      cpcbConfigured: true,
      fetchCPCB: async () => {
        throw new CPCBError('CPCB_TIMEOUT', 'CPCB upstream request timed out', 504);
      },
      validateSnapshot: validateCPCBSnapshot,
      validatePartialSnapshot: validatePartialCPCBSnapshot,
      persistData: async () => {
        persistCalled = true;
        return {
          success: true,
          stationsProcessed: 0,
          updated: 0,
          historyInserted: 0,
          skipped: 0,
          timestamp: ts,
        };
      },
      lockState,
    });

    assert.equal(res.status, 504);
    assert.equal(res.body.code, 'CPCB_TIMEOUT');
    assert.equal(persistCalled, false);
    assert.equal(lockState.inProgress, false);
  });

  it('prevents concurrent overlapping runs and recovers expired TTL locks', async () => {
    const nowMs = Date.parse(ts);
    const activeLock: IngestLockState = {
      inProgress: true,
      acquiredAtMs: nowMs - 2_000,
      ttlMs: 15_000,
    };

    const blocked = await executeCpcbIngestRequest({
      method: 'GET',
      authHeader: 'Bearer cron-secret-123',
      authEnv: { cronSecret: 'cron-secret-123', isProd: true },
      supabaseConfigured: true,
      cpcbConfigured: true,
      nowMs,
      fetchCPCB: async () => buildSnapshot(28, 18, ts),
      validateSnapshot: validateCPCBSnapshot,
      validatePartialSnapshot: validatePartialCPCBSnapshot,
      persistData: async () => ({
        success: true,
        stationsProcessed: 0,
        updated: 0,
        historyInserted: 0,
        skipped: 0,
        timestamp: ts,
      }),
      lockState: activeLock,
    });

    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.code, 'INGEST_IN_PROGRESS');

    // Cross-instance cooldown skip when another instance just completed
    const cooledDown = await executeCpcbIngestRequest({
      method: 'GET',
      authHeader: 'Bearer cron-secret-123',
      authEnv: { cronSecret: 'cron-secret-123', isProd: true },
      supabaseConfigured: true,
      cpcbConfigured: true,
      nowMs,
      cooldownMs: 120_000,
      getLastIngestAt: async () => new Date(nowMs - 30_000).toISOString(),
      fetchCPCB: async () => buildSnapshot(28, 18, ts),
      validateSnapshot: validateCPCBSnapshot,
      validatePartialSnapshot: validatePartialCPCBSnapshot,
      persistData: async () => ({
        success: true,
        stationsProcessed: 0,
        updated: 0,
        historyInserted: 0,
        skipped: 0,
        timestamp: ts,
      }),
      lockState: { inProgress: false },
    });

    assert.equal(cooledDown.status, 200);
    assert.equal(cooledDown.body.skippedOverlap, true);
  });

  it('prevents duplicate aqi_history inserts even when Postgres returns +00:00 vs .000Z format', () => {
    const readings: NormalizedAQI[] = [
      {
        stationId: 'st-unchanged',
        aqi: 120,
        aqiCategory: 'Moderate',
        pollutants: { pm25: 50, pm10: 90, no2: 20, so2: 10, co: 0.7, o3: 20, nh3: 10 },
        sourceTimestamp: '2026-12-02T05:30:00.000Z',
        fetchedAt: '2026-12-02T06:00:00.000Z',
        dataStatus: 'live',
      },
      {
        stationId: 'st-updated',
        aqi: 135,
        aqiCategory: 'Moderate',
        pollutants: { pm25: 60, pm10: 100, no2: 22, so2: 12, co: 0.8, o3: 25, nh3: 12 },
        sourceTimestamp: '2026-12-02T06:00:00.000Z',
        fetchedAt: '2026-12-02T06:00:00.000Z',
        dataStatus: 'live',
      },
    ];

    const existing = new Map<string, string | null>([
      ['st-unchanged', '2026-12-02T05:30:00+00:00'],
      ['st-updated', '2026-12-02T05:30:00+00:00'],
    ]);

    const changed = filterChangedHistoryReadings(readings, existing);
    assert.equal(changed.length, 1);
    assert.equal(changed[0]?.stationId, 'st-updated');
  });
});
