import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AQIMap } from '../../components/AQIMap/AQIMap';
import { MapStationSideCard } from '../../components/AQIStatus/MapStationSideCard';
import { fetchStationHistory } from '../../services/aqiService';
import type { AQIHistoryPoint, AQIResponseMeta } from '../../types/aqi';
import type { CitySummary, StationWithAQI } from '../../types/station';

interface MapPageProps {
  stations: readonly StationWithAQI[];
  cities: readonly CitySummary[];
  meta: AQIResponseMeta;
  isLoading: boolean;
  onRefresh: () => Promise<void>;
}

export function MapPage({
  stations,
  meta,
  isLoading,
  onRefresh,
}: MapPageProps) {
  const [selectedStation, setSelectedStation] = useState<StationWithAQI | null>(null);
  const [history, setHistory] = useState<AQIHistoryPoint[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!selectedStation) {
      return;
    }

    let cancelled = false;
    void (async () => {
      setLoadingHistory(true);
      try {
        const points = await fetchStationHistory(selectedStation.stationId, 24);
        if (!cancelled) setHistory(points);
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedStation]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            India AQI Map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Explore real-time air-quality monitoring stations across India.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isLoading}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin motion-reduce:hidden' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="relative mt-6">
        <AQIMap
          stations={stations}
          meta={meta}
          isLoading={isLoading}
          selectedStation={selectedStation}
          onSelectStation={setSelectedStation}
          heightClass="h-[500px] sm:h-[600px]"
          popupPosition="none"
        />

        {selectedStation && (
          <MapStationSideCard
            station={selectedStation}
            history={history}
            loadingHistory={loadingHistory}
            onClose={() => setSelectedStation(null)}
          />
        )}
      </div>
    </div>
  );
}
