import { TideInfo, TidePoint } from '../types';

const SYNODIC_MONTH = 29.530588853;
// Known new moon reference: 2000-01-06 18:14 UTC
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export function calculateMoonAge(date: Date): number {
  const diffDays = (date.getTime() - KNOWN_NEW_MOON_MS) / (1000 * 60 * 60 * 24);
  const age = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  return Math.round(age * 10) / 10;
}

export function getMoonEmoji(moonAge: number): string {
  if (moonAge < 1.8 || moonAge >= 27.7) return '🌑';
  if (moonAge < 5.5) return '🌒';
  if (moonAge < 9.2) return '🌓';
  if (moonAge < 12.9) return '🌔';
  if (moonAge < 16.6) return '🌕';
  if (moonAge < 20.3) return '🌖';
  if (moonAge < 24.0) return '🌗';
  return '🌘';
}

export function getTideName(moonAge: number): TideInfo['tideName'] {
  const day = Math.round(moonAge) % 30;
  // Japanese meteorological agency style approximation by lunar day
  if ([29, 0, 1, 2, 13, 14, 15, 16].includes(day)) return '大潮';
  if ([3, 4, 5, 11, 12, 17, 18, 19, 26, 27, 28].includes(day)) return '中潮';
  if ([6, 7, 8, 20, 21, 22].includes(day)) return '小潮';
  if ([9, 23].includes(day)) return '長潮';
  return '若潮';
}

/**
 * Generates an approximate semi-diurnal tide curve for the given date & longitude.
 * Accurate enough as a quick offline fishing reference (lunar transit + M2/S2 harmonics).
 */
export function calculateTideInfo(date: Date, lng = 139.7): TideInfo {
  const moonAge = calculateMoonAge(date);
  const moonEmoji = getMoonEmoji(moonAge);
  const tideName = getTideName(moonAge);

  // Amplitude factor: spring tide (大潮) = larger range, neap tide (小潮) = smaller range
  const springPhase = Math.cos((moonAge / SYNODIC_MONTH) * 4 * Math.PI); // +1 at new/full, -1 at quarters
  const amplitude = 32 + springPhase * 14; // range 18..46 around center 50

  // Phase shift: high tide shifts ~50 min later each lunar day, plus minor longitude offset
  const baseHighTideHour = ((moonAge * 0.81) + (lng - 135) * 0.04 + 6.0) % 12.42;

  const evalTide = (hour: number): number => {
    // M2 (principal lunar semi-diurnal, 12.42h) + small K1 diurnal inequality
    const m2 = Math.cos(((hour - baseHighTideHour) / 12.42) * 2 * Math.PI);
    const k1 = 0.18 * Math.cos(((hour - baseHighTideHour - 3) / 24.0) * 2 * Math.PI);
    const val = 50 + amplitude * (m2 * 0.85 + k1);
    return Math.max(5, Math.min(95, Math.round(val)));
  };

  const points: TidePoint[] = [];
  for (let h = 0; h <= 24; h += 0.5) {
    points.push({ hour: h, level: evalTide(h) });
  }

  const currentHour = date.getHours() + date.getMinutes() / 60;
  const nowLevel = evalTide(currentHour);
  const prevLevel = evalTide(Math.max(0, currentHour - 0.5));
  const nextLevel = evalTide(Math.min(24, currentHour + 0.5));
  const slope = nextLevel - prevLevel;

  let tideState: TideInfo['tideState'];
  if (Math.abs(slope) < 2.2) {
    tideState = nowLevel >= 50 ? '満潮前後' : '干潮前後';
  } else if (slope > 0) {
    tideState = '上げ潮';
  } else {
    tideState = '下げ潮';
  }

  return {
    moonAge,
    moonEmoji,
    tideName,
    tideState,
    points
  };
}
