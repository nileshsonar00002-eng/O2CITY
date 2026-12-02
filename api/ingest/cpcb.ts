import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  fetchCPCBData,
  validateCPCBSnapshot,
  validatePartialCPCBSnapshot,
} from '../_lib/cpcb.js';
import { executeCpcbIngestRequest } from '../_lib/ingestHandler.js';
import { persistIngestedData } from '../_lib/ingestService.js';
import { getSupabaseAdminClient, isSupabaseConfigured } from '../_lib/supabaseAdmin.js';

async function readActiveStationCount(): Promise<number | undefined> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return undefined;
  const { count, error } = await supabase
    .from('stations')
    .select('station_id', { count: 'exact', head: true })
    .eq('active', true);
  if (error || typeof count !== 'number') return undefined;
  return count;
}

async function readLastIngestTimestamp(): Promise<string | null> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('aqi_latest')
    .select('fetched_at')
    .order('fetched_at', { ascending: false })
    .limit(1);
  if (error || !Array.isArray(data) || data.length === 0) return null;
  const row = data[0] as { fetched_at?: string | null };
  return row.fetched_at ?? null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const result = await executeCpcbIngestRequest({
    method: req.method,
    authHeader: req.headers.authorization,
    authEnv: {
      cronSecret: process.env.CRON_SECRET,
      ingestCronSecret: process.env.INGEST_CRON_SECRET,
      isProd: process.env.VERCEL === '1' || process.env.NODE_ENV === 'production',
    },
    supabaseConfigured: isSupabaseConfigured(),
    cpcbConfigured: Boolean(process.env.CPCB_API_KEY?.trim()),
    getBaselineCount: readActiveStationCount,
    getLastIngestAt: readLastIngestTimestamp,
    fetchCPCB: fetchCPCBData,
    validateSnapshot: validateCPCBSnapshot,
    validatePartialSnapshot: validatePartialCPCBSnapshot,
    persistData: persistIngestedData,
  });

  res.setHeader('Cache-Control', 'no-store');
  res.status(result.status).json(result.body);
}
