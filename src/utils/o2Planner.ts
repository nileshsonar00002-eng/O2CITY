import type { AQICategory } from '../types/aqi';
import type { StationWithAQI } from '../types/station';
import { getAQIMetaByValue } from './aqi';

export type O2AgeGroup = 'child' | 'adult' | 'senior';
export type O2Gender = 'male' | 'female' | 'prefer_not_to_say';
export type O2Routine = 'school' | 'office' | 'outdoors' | 'home' | 'other';
export type O2Activity =
  | 'morning_walk'
  | 'exercise_gym'
  | 'outdoor_sports'
  | 'children_play'
  | 'commuting'
  | 'other';

export interface O2FamilyProfile {
  ageGroup: O2AgeGroup;
  exactAge: string;
  gender: O2Gender;
  routine: O2Routine;
  activities: O2Activity[];
  familyMembers: {
    children: number;
    adults: number;
    seniors: number;
  };
}

export interface O2PlanCard {
  period: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'AT HOME';
  title: string;
  recommendation: string;
  why: string;
  whatToDo: string;
  whatToAvoid: string;
  dataContext: string;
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
    return 'Latest CPCB station readings are delayed. Check the station timestamp below before planning prolonged outdoor time.';
  }
  switch (category) {
    case 'Good':
      return 'Air quality is Good right now — a comfortable window for everyday outdoor routines.';
    case 'Satisfactory':
      return 'Air quality is Satisfactory. Most routines are comfortable, though unusually sensitive people should pace exertion.';
    case 'Moderate':
      return 'Air quality is Moderate. Children, seniors, and sensitive family members may prefer shorter outdoor sessions.';
    case 'Poor':
      return 'Air quality is Poor. Consider shifting intense outdoor exercise indoors and keeping commutes low-exposure.';
    case 'Very Poor':
      return 'Air quality is Very Poor. Prefer indoor routines today and take extra care for children and senior family members.';
    case 'Severe':
      return 'Air quality is Severe. Stay indoors as much as practical and minimize outdoor exposure for the whole family.';
    default:
      return 'Live station reading is currently unavailable. Check nearby stations on the map before heading out.';
  }
}

function getRoutineLabel(routine: O2Routine): string {
  switch (routine) {
    case 'school':
      return 'School / College commute';
    case 'office':
      return 'Office routine';
    case 'outdoors':
      return 'Outdoor work';
    case 'home':
      return 'Mostly at home';
    default:
      return 'Daily routine';
  }
}

export function buildO2DailyPlan(
  station: StationWithAQI | null,
  tempC: number | null,
  isStale: boolean,
  profile: O2FamilyProfile
): O2PlanCard[] {
  const aqi = station?.aqi ?? null;
  const meta = getAQIMetaByValue(aqi);
  const category = meta.category;
  const hasHighRiskMembers =
    profile.ageGroup === 'child' ||
    profile.ageGroup === 'senior' ||
    profile.familyMembers.children > 0 ||
    profile.familyMembers.seniors > 0;

  const isUnavailable = aqi === null;
  const isElevated = aqi !== null && aqi > 100;
  const isHigh = aqi !== null && aqi > 200;
  const memberCaution = hasHighRiskMembers
    ? ' Extra caution for children and senior citizens.'
    : '';

  const stationSummary = station
    ? `${station.city} (${station.stationName}): ${aqi !== null ? `${aqi} AQI · ${category}` : 'AQI unavailable'}${tempC !== null ? ` · ${tempC}°C` : ''}`
    : 'No active station selected';

  const staleSuffix = isStale ? ' (Reading delayed)' : '';
  const forecastNote = 'Hourly AQI forecast unavailable — based on current measured conditions.';

  const hasWalk = profile.activities.includes('morning_walk');
  const hasGym = profile.activities.includes('exercise_gym');
  const hasSports = profile.activities.includes('outdoor_sports');
  const hasKidsPlay =
    profile.activities.includes('children_play') || profile.familyMembers.children > 0;
  const hasCommute =
    profile.activities.includes('commuting') ||
    profile.routine === 'office' ||
    profile.routine === 'school';

  return [
    {
      period: 'MORNING',
      title: 'Outdoor Walk & Exercise Guidance',
      recommendation: isUnavailable
        ? `Live AQI is currently unavailable — check nearby stations before vigorous morning exercise.${memberCaution}`
        : isHigh
          ? hasWalk || hasGym
            ? `Shift vigorous morning exercise indoors and keep any brief outdoor walk light.${memberCaution}`
            : `Keep morning outdoor time brief and low-intensity.${memberCaution}`
          : isElevated
            ? `Pace morning walks and prefer lighter outdoor movement.${memberCaution}`
            : `Morning air conditions support light outdoor walks and exercise.${memberCaution}`,
      why:
        aqi !== null
          ? `Current measured AQI is ${aqi} (${category})${hasHighRiskMembers ? ', and your household includes children or senior members who benefit from extra caution' : ''}.`
          : 'Live AQI reading is currently unavailable; err on the side of moderate pacing.',
      whatToDo: isHigh
        ? 'Stretch or exercise indoors; check live station readings before stepping out.'
        : 'Choose tree-lined lanes away from main traffic roads.',
      whatToAvoid: isElevated
        ? 'Avoid heavy outdoor cardio or jogging near busy intersections.'
        : 'Avoid idling vehicles near morning pickup points.',
      dataContext: `${stationSummary}${staleSuffix} · ${forecastNote}`,
    },
    {
      period: 'AFTERNOON',
      title: 'Outdoor Activity & Commuting Guidance',
      recommendation: hasCommute
        ? `For your ${getRoutineLabel(profile.routine).toLowerCase()}, prefer enclosed or shared transit when air quality is ${category}.`
        : 'Plan errands and midday outdoor tasks around current station readings.',
      why:
        tempC !== null
          ? `Current measured conditions show ${tempC}°C${aqi !== null ? ` with ${aqi} AQI (${category})` : ''}.`
          : `Routine context: ${getRoutineLabel(profile.routine)}.`,
      whatToDo: isHigh
        ? 'Use public transit/carpool, keep car windows closed in traffic, and hydrate well.'
        : 'Combine short errands into a single low-emission trip or walk short distances when comfortable.',
      whatToAvoid:
        profile.routine === 'outdoors' || hasSports
          ? 'Avoid prolonged strenuous outdoor work or sports without breaks when AQI exceeds 200.'
          : 'Avoid waiting in congested roadside queues with engines running.',
      dataContext: `${stationSummary}${staleSuffix}`,
    },
    {
      period: 'EVENING',
      title: "Children's Play & Family Guidance",
      recommendation: isUnavailable
        ? `Live AQI is unavailable — verify local station readings before prolonged evening outdoor play.${memberCaution}`
        : isHigh
          ? hasKidsPlay
            ? `Prefer indoor play, board games, or reading for children and calm indoor family time.${memberCaution}`
            : `Keep evening family outings indoors or brief.${memberCaution}`
          : isElevated
            ? `Limit prolonged outdoor play for children and senior citizens; take breaks indoors.${memberCaution}`
            : `Evening conditions are suitable for relaxed family walks.${memberCaution}`,
      why: hasHighRiskMembers
        ? 'Children and older adults breathe more air per body weight or may be more sensitive to particulate matter.'
        : `Tailored to your family profile and current ${category} reading.`,
      whatToDo: isHigh
        ? 'Plan engaging indoor activities and keep drinking water handy.'
        : 'Stick to parks or courtyards away from evening rush-hour traffic.',
      whatToAvoid: isElevated
        ? 'Avoid outdoor play near dusty construction or evening traffic corridors.'
        : 'Avoid burning dry leaves or garden waste in residential areas.',
      dataContext: `${stationSummary}${staleSuffix} · ${forecastNote}`,
    },
    {
      period: 'AT HOME',
      title: 'Practical Indoor Air Quality Suggestions',
      recommendation: isHigh
        ? 'Keep windows closed during polluted spells and focus on clean indoor air habits.'
        : 'Maintain clean indoor surfaces and ventilate briefly when outdoor air looks cleaner.',
      why:
        station?.pollutants.pm25 !== null && station?.pollutants.pm25 !== undefined
          ? `Outdoor PM2.5 is currently measured at ${Math.round(station.pollutants.pm25)} µg/m³.`
          : 'Indoor air quality is influenced by outdoor particulate entry and indoor sources.',
      whatToDo:
        'Use wet mopping instead of dry sweeping, run kitchen exhaust while cooking, and use HEPA filtration if available.',
      whatToAvoid:
        'Avoid incense smoke, indoor smoking, aerosol sprays, and dry dusting that kicks up settled particles.',
      dataContext: 'Indoor AQI is not directly measured unless an indoor sensor is connected.',
    },
  ];
}
