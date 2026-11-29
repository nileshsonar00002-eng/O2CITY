import { AlertCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation as useRouterLocation } from 'react-router-dom';
import { Hero } from '../../components/Hero/Hero';
import {
  CommunityIntelligenceSection,
  EverydayChoicesSection,
} from '../../components/Home/CommunityAndCtaSections';
import { HomeAirSection } from '../../components/Home/HomeAirAndProfilesSections';
import {
  DailyRoutineSection,
  IntroSection,
} from '../../components/Home/IntroAndRoutineSections';
import { MeetO2Section } from '../../components/Home/MeetO2Section';
import {
  O2HeroSpotlight,
  type O2TargetScreen,
} from '../../components/Home/O2HeroSpotlight';
import { SmallActionsSection } from '../../components/Home/SmallActionsSection';
import { useLocation } from '../../hooks/useLocation';
import type { AQIResponseMeta } from '../../types/aqi';
import type { CitySummary, StationWithAQI } from '../../types/station';

interface HomePageProps {
  stations: readonly StationWithAQI[];
  cities: readonly CitySummary[];
  meta: AQIResponseMeta;
  isLoading: boolean;
  error: string | null;
}

export function HomePage({
  stations,
  cities,
  meta,
  isLoading,
  error,
}: HomePageProps) {
  const routerLocation = useRouterLocation();
  const { status: locationStatus, nearest, detectLocation, resetLocation } =
    useLocation();
  const [manualStation, setManualStation] = useState<StationWithAQI | null>(null);
  const [groqActive, setGroqActive] = useState(false);
  const [requestedO2Screen, setRequestedO2Screen] = useState<{
    screen: O2TargetScreen;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/airwatch-ai', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { configured?: boolean };
        if (!cancelled) {
          setGroqActive(Boolean(data.configured));
        }
      } catch {
        // Keep groqActive false if endpoint is unreachable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (routerLocation.hash === '#o2-assistant') {
      const target = document.getElementById('o2-assistant');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [routerLocation.hash]);

  const openO2Screen = (targetScreen: O2TargetScreen = 'home') => {
    setRequestedO2Screen((prev) => ({
      screen: targetScreen,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    const el = document.getElementById('o2-assistant');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const defaultStation = useMemo(() => {
    if (stations.length === 0) return null;
    const pune = cities.find((c) => c.city.toLowerCase() === 'pune');
    if (pune?.primaryStation) return pune.primaryStation;
    return stations.find((s) => s.aqi !== null) ?? stations[0] ?? null;
  }, [cities, stations]);

  const activeStation =
    locationStatus === 'found' && nearest
      ? nearest.station
      : (manualStation ?? defaultStation);
  const activeDistance =
    locationStatus === 'found' && nearest ? nearest.distanceKm : null;

  const handleUseMyLocation = () => {
    setManualStation(null);
    detectLocation(stations);
  };

  const handleSelectStation = (station: StationWithAQI) => {
    resetLocation();
    setManualStation(station);
  };

  return (
    <>
      {error && (
        <div
          role="alert"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900"
        >
          <AlertCircle className="mr-1.5 inline h-4 w-4" aria-hidden="true" />
          {error}
        </div>
      )}

      <Hero
        stations={stations}
        meta={meta}
        isLoading={isLoading}
        locationStatus={locationStatus}
        selectedStation={activeStation}
        distanceKm={activeDistance}
        onUseMyLocation={handleUseMyLocation}
        onSelectStation={handleSelectStation}
        onOpenO2={() => openO2Screen('home')}
      />

      <O2HeroSpotlight groqActive={groqActive} onOpenO2={openO2Screen} />

      <IntroSection />
      <DailyRoutineSection />
      <MeetO2Section
        station={activeStation}
        distanceKm={activeDistance}
        isLoading={isLoading}
        locationStatus={locationStatus}
        onUseMyLocation={handleUseMyLocation}
        requestedScreen={requestedO2Screen}
        groqActive={groqActive}
        onGroqStatusChange={setGroqActive}
      />
      <HomeAirSection />
      <EverydayChoicesSection />
      <CommunityIntelligenceSection
        stationCount={stations.length}
        cityCount={cities.length}
      />
      <SmallActionsSection />
    </>
  );
}
