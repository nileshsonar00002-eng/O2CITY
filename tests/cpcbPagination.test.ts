import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  classifyAQI,
  computeStationAqiFromSubIndices,
  fetchAllCPCBRecords,
} from '../api/_lib/cpcb.ts';

function makeRows(count: number, startId = 0) {
  return Array.from({ length: count }, (_, idx) => ({
    station: `Station ${startId + idx}`,
  }));
}

describe('fetchAllCPCBRecords pagination', () => {
  it('Scenario A: total=500, page 1=500 -> 1 request', async () => {
    const calls: Array<{ offset: number; limit: number }> = [];
    const rows = await fetchAllCPCBRecords(async (offset, limit) => {
      calls.push({ offset, limit });
      return { records: makeRows(500, offset), total: 500 };
    }, 1000, 6);

    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0], { offset: 0, limit: 1000 });
    assert.equal(rows.length, 500);
  });

  it('Scenario B: total=1500, page 1=1000, page 2=500 -> 2 requests', async () => {
    const calls: Array<{ offset: number; limit: number }> = [];
    const rows = await fetchAllCPCBRecords(async (offset, limit) => {
      calls.push({ offset, limit });
      if (offset === 0) return { records: makeRows(1000, 0), total: 1500 };
      if (offset === 1000) return { records: makeRows(500, 1000), total: 1500 };
      return { records: [], total: 1500 };
    }, 1000, 6);

    assert.equal(calls.length, 2);
    assert.deepEqual(calls, [
      { offset: 0, limit: 1000 },
      { offset: 1000, limit: 1000 },
    ]);
    assert.equal(rows.length, 1500);
  });

  it('Scenario C: total=3000, page 1=1000, page 2=1000, page 3=1000 -> 3 requests', async () => {
    const calls: Array<{ offset: number; limit: number }> = [];
    const rows = await fetchAllCPCBRecords(async (offset, limit) => {
      calls.push({ offset, limit });
      return { records: makeRows(1000, offset), total: 3000 };
    }, 1000, 6);

    assert.equal(calls.length, 3);
    assert.deepEqual(calls, [
      { offset: 0, limit: 1000 },
      { offset: 1000, limit: 1000 },
      { offset: 2000, limit: 1000 },
    ]);
    assert.equal(rows.length, 3000);
  });

  it('Scenario D: total=3000, page 1=1000, page 2=700 -> stops safely at terminal condition', async () => {
    const calls: Array<{ offset: number; limit: number }> = [];
    const rows = await fetchAllCPCBRecords(async (offset, limit) => {
      calls.push({ offset, limit });
      if (offset === 0) return { records: makeRows(1000, 0), total: 3000 };
      if (offset === 1000) return { records: makeRows(700, 1000), total: 1700 };
      return { records: [], total: 1700 };
    }, 1000, 6);

    assert.equal(calls.length, 2);
    assert.equal(rows.length, 1700);
  });

  it('Scenario E: total=0, records=[] -> no additional requests', async () => {
    const calls: Array<{ offset: number; limit: number }> = [];
    const rows = await fetchAllCPCBRecords(async (offset, limit) => {
      calls.push({ offset, limit });
      return { records: [], total: 0 };
    }, 1000, 6);

    assert.equal(calls.length, 1);
    assert.equal(rows.length, 0);
  });

  it('Scenario F: total > collected with empty subsequent page -> stops safely without infinite loop', async () => {
    const calls: Array<{ offset: number; limit: number }> = [];
    const rows = await fetchAllCPCBRecords(async (offset, limit) => {
      calls.push({ offset, limit });
      if (offset === 0) return { records: makeRows(1000, 0), total: 3000 };
      return { records: [], total: 3000 };
    }, 1000, 6);

    assert.equal(calls.length, 2);
    assert.equal(rows.length, 1000);
  });
});

describe('computeStationAqiFromSubIndices', () => {
  it('matches official CPCB AQI as max of reported 24h sub-indices (Hadapsar example = 229 Poor)', () => {
    const aqi = computeStationAqiFromSubIndices({
      pm25: 229,
      pm10: 143,
      no2: 83,
      so2: null,
      co: 83,
      o3: 17,
      nh3: null,
    });
    assert.equal(aqi, 229);
    assert.equal(classifyAQI(aqi), 'Poor');
  });

  it('caps sub-indices at 500 and returns null when all pollutants are null', () => {
    assert.equal(
      computeStationAqiFromSubIndices({
        pm25: 612,
        pm10: 320,
        no2: null,
        so2: null,
        co: null,
        o3: null,
        nh3: null,
      }),
      500
    );
    assert.equal(
      computeStationAqiFromSubIndices({
        pm25: null,
        pm10: null,
        no2: null,
        so2: null,
        co: null,
        o3: null,
        nh3: null,
      }),
      null
    );
  });
});
