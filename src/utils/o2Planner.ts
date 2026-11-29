import type { AQICategory } from '../types/aqi';
import type { StationWithAQI } from '../types/station';
import { getAQIMetaByValue } from './aqi';

export type O2AgeGroup = 'child' | 'adult' | 'senior';
export type O2Gender = 'female' | 'male' | 'prefer_not_to_say';
export type O2HealthSensitivity =
  | 'none'
  | 'asthma'
  | 'allergies'
  | 'heart'
  | 'elderly_care';

export interface O2FamilyMember {
  id: string;
  name: string;
  ageGroup: O2AgeGroup;
  gender?: O2Gender;
  sensitivity?: O2HealthSensitivity;
}

export interface O2FamilyProfile {
  members: O2FamilyMember[];
  ageGroup: O2AgeGroup;
  exactAge?: string;
  gender?: O2Gender;
  familyMembers: {
    children: number;
    adults: number;
    seniors: number;
  };
}

export type O2PlanStatus = 'go' | 'caution' | 'indoor';

export interface O2PlanCard {
  period: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'AT HOME';
  status: O2PlanStatus;
  recommendation: string;
  why: string;
  whatToDo: string;
  whatToAvoid: string;
  dataContext: string;
}

export interface O2ExposureSummary {
  outdoorWindow: string;
  maskAdvice: string;
  ventilationAdvice: string;
  statusTone: O2PlanStatus;
  focusLabel: string;
}

export const SENSITIVITY_LABELS: Record<O2HealthSensitivity, string> = {
  none: 'No special sensitivity',
  asthma: 'Asthma / Breathing',
  allergies: 'Allergies / Sinus',
  heart: 'Heart / Sensitive',
  elderly_care: 'Elderly Care',
};

export function summarizeFamilyMembers(members: readonly O2FamilyMember[]): {
  ageGroup: O2AgeGroup;
  familyMembers: { children: number; adults: number; seniors: number };
} {
  let children = 0;
  let adults = 0;
  let seniors = 0;
  for (const m of members) {
    if (m.ageGroup === 'child') children += 1;
    else if (m.ageGroup === 'senior') seniors += 1;
    else adults += 1;
  }
  const ageGroup: O2AgeGroup =
    children > 0 ? 'child' : seniors > 0 ? 'senior' : 'adult';
  return {
    ageGroup,
    familyMembers: { children, adults, seniors },
  };
}

export function getLocalTimeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function getO2FriendlyMessage(
  category: AQICategory,
  isStale: boolean
): string {
  if (isStale) {
    return 'Latest CPCB station readings are delayed. Check the station timestamp before planning prolonged outdoor time.';
  }
  switch (category) {
    case 'Good':
      return 'Air quality is Good right now — a comfortable window for everyday outdoor routines.';
    case 'Satisfactory':
      return 'Air quality is Satisfactory. Most routines are comfortable; sensitive members should pace heavy exertion.';
    case 'Moderate':
      return 'Air quality is Moderate. Children, seniors, and sensitive members should keep outdoor sessions shorter.';
    case 'Poor':
      return 'Air quality is Poor. Shift vigorous exercise indoors and keep commutes low-exposure.';
    case 'Very Poor':
      return 'Air quality is Very Poor. Prefer indoor routines today and take extra care for children and seniors.';
    case 'Severe':
      return 'Air quality is Severe. Stay indoors as much as practical and minimize outdoor exposure.';
    default:
      return 'Live station reading is currently unavailable. Check nearby stations on the map before heading out.';
  }
}

export function buildO2ExposureSummary(
  station: StationWithAQI | null,
  isStale: boolean,
  members: readonly O2FamilyMember[],
  selectedMemberId?: string | null
): O2ExposureSummary {
  const aqi = station?.aqi ?? null;
  const targetMembers = selectedMemberId
    ? members.filter((m) => m.id === selectedMemberId)
    : members;

  const hasSensitive = targetMembers.some(
    (m) =>
      m.ageGroup === 'child' ||
      m.ageGroup === 'senior' ||
      (m.sensitivity && m.sensitivity !== 'none')
  );
  const focusLabel =
    selectedMemberId && targetMembers[0]
      ? `${targetMembers[0].name} (${targetMembers[0].ageGroup})`
      : `Whole Family (${members.length})`;

  if (aqi === null) {
    return {
      outdoorWindow: 'Check Station',
      maskAdvice: 'Keep Handy',
      ventilationAdvice: 'Check First',
      statusTone: 'caution',
      focusLabel,
    };
  }

  if (aqi > 200 || (aqi > 150 && hasSensitive)) {
    return {
      outdoorWindow: aqi > 300 ? 'Stay Indoors' : 'Max 15–20 min',
      maskAdvice: 'N95 Outdoors',
      ventilationAdvice: 'Keep Closed',
      statusTone: 'indoor',
      focusLabel,
    };
  }

  if (aqi > 100 || (aqi > 50 && hasSensitive) || isStale) {
    return {
      outdoorWindow: hasSensitive ? 'Max 30 min' : 'Max 45–60 min',
      maskAdvice: aqi > 150 ? 'N95 Outdoors' : 'Recommended',
      ventilationAdvice: 'Brief Cross-Vent',
      statusTone: 'caution',
      focusLabel,
    };
  }

  return {
    outdoorWindow: 'Open Window',
    maskAdvice: 'Optional',
    ventilationAdvice: 'Fresh Air OK',
    statusTone: 'go',
    focusLabel,
  };
}

export function buildO2DailyPlan(
  station: StationWithAQI | null,
  tempC: number | null,
  isStale: boolean,
  profile: O2FamilyProfile,
  selectedMemberId?: string | null
): O2PlanCard[] {
  const aqi = station?.aqi ?? null;
  const meta = getAQIMetaByValue(aqi);
  const category = meta.category;

  const targetMembers = selectedMemberId
    ? profile.members.filter((m) => m.id === selectedMemberId)
    : profile.members;
  const activeMember = selectedMemberId ? targetMembers[0] : undefined;

  const hasHighRisk =
    targetMembers.some(
      (m) =>
        m.ageGroup === 'child' ||
        m.ageGroup === 'senior' ||
        (m.sensitivity && m.sensitivity !== 'none')
    ) ||
    profile.familyMembers.children > 0 ||
    profile.familyMembers.seniors > 0;

  const hasAsthmaOrHeart = targetMembers.some(
    (m) => m.sensitivity === 'asthma' || m.sensitivity === 'heart'
  );

  const isUnavailable = aqi === null;
  const isElevated = aqi !== null && aqi > 100;
  const isHigh = aqi !== null && aqi > 200;
  const needsExtraCare = isHigh || (isElevated && hasHighRisk) || (aqi !== null && aqi > 150 && hasAsthmaOrHeart);

  const tone: O2PlanStatus = isUnavailable
    ? 'caution'
    : needsExtraCare
      ? 'indoor'
      : isElevated || hasHighRisk
        ? 'caution'
        : 'go';

  const subject = activeMember ? activeMember.name : 'Family';
  const stationSummary = station
    ? `${station.city} (${station.stationName}): ${aqi !== null ? `${aqi} AQI · ${category}` : 'AQI unavailable'}${tempC !== null ? ` · ${tempC}°C` : ''}`
    : 'No active station selected';
  const staleSuffix = isStale ? ' (Reading delayed)' : '';
  const forecastNote = 'Based on current measured conditions (no invented forecasts).';

  return [
    {
      period: 'MORNING',
      status: tone,
      recommendation: isUnavailable
        ? `${subject}: Check nearby station before outdoor walks`
        : needsExtraCare
          ? `${subject}: Keep morning movement indoors`
          : isElevated
            ? `${subject}: Short 20-min light walk only`
            : `${subject}: Comfortable window for morning walk`,
      why:
        aqi !== null
          ? `Measured ${aqi} AQI (${category})${hasAsthmaOrHeart ? ' with respiratory/heart sensitivity noted' : hasHighRisk ? ' with child/senior caution' : ''}.`
          : 'Live AQI is currently unavailable.',
      whatToDo: needsExtraCare
        ? 'Indoor stretching or yoga'
        : 'Walk on tree-lined lanes',
      whatToAvoid: isElevated
        ? 'Heavy cardio near traffic'
        : 'Idling vehicle exhaust',
      dataContext: `${stationSummary}${staleSuffix} · ${forecastNote}`,
    },
    {
      period: 'AFTERNOON',
      status: isHigh ? 'indoor' : isElevated ? 'caution' : 'go',
      recommendation: isHigh
        ? `${subject}: Use enclosed transit; skip outdoor errands`
        : isElevated
          ? `${subject}: Wear mask on busy road commutes`
          : `${subject}: Normal errands & outdoor commutes`,
      why:
        tempC !== null
          ? `Measured ${tempC}°C${aqi !== null ? ` and ${aqi} AQI (${category})` : ''}.`
          : `Based on current ${category} station reading.`,
      whatToDo: isHigh
        ? 'Keep vehicle windows closed'
        : 'Batch errands into one trip',
      whatToAvoid: 'Waiting in traffic queues',
      dataContext: `${stationSummary}${staleSuffix}`,
    },
    {
      period: 'EVENING',
      status: tone,
      recommendation: isUnavailable
        ? `${subject}: Verify AQI before evening outdoor play`
        : needsExtraCare
          ? `${subject}: Indoor games & calm family time`
          : isElevated
            ? `${subject}: Brief courtyard break, no dust zones`
            : `${subject}: Great time for relaxed park walk`,
      why: hasHighRisk
        ? 'Children, seniors, and sensitive lungs react faster to fine particulates.'
        : `Aligned with current ${category} station level.`,
      whatToDo: needsExtraCare
        ? 'Indoor board games & hydration'
        : 'Stay away from main roads',
      whatToAvoid: isElevated
        ? 'Construction dust & rush hour'
        : 'Dry leaf or waste smoke',
      dataContext: `${stationSummary}${staleSuffix} · ${forecastNote}`,
    },
    {
      period: 'AT HOME',
      status: isHigh ? 'indoor' : 'go',
      recommendation: isHigh
        ? 'Seal windows; run purifier or wet-mop'
        : 'Damp-mop dust & ventilate briefly',
      why:
        station?.pollutants.pm25 !== null && station?.pollutants.pm25 !== undefined
          ? `Outdoor PM2.5 is ${Math.round(station.pollutants.pm25)} µg/m³.`
          : 'Clean indoor air habits lower particle buildup.',
      whatToDo: 'Wet mop & kitchen exhaust',
      whatToAvoid: 'Incense, smoke & dry dusting',
      dataContext: 'Indoor AQI is not directly measured unless an indoor sensor is connected.',
    },
  ];
}
