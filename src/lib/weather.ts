import { MarineData, WeatherData } from '../types';

export function wmoCodeToJapanese(code: number): { label: string; icon: string } {
  if (code === 0) return { label: '快晴', icon: '☀️' };
  if (code === 1) return { label: '晴れ', icon: '🌤️' };
  if (code === 2) return { label: '薄曇り', icon: '⛅' };
  if (code === 3) return { label: '曇り', icon: '☁️' };
  if (code === 45 || code === 48) return { label: '霧', icon: '🌫️' };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: '霧雨', icon: '🌦️' };
  if ([61, 63, 65, 66, 67].includes(code)) return { label: '雨', icon: '🌧️' };
  if ([71, 73, 75, 77].includes(code)) return { label: '雪', icon: '❄️' };
  if ([80, 81, 82].includes(code)) return { label: 'にわか雨', icon: '🌦️' };
  if ([85, 86].includes(code)) return { label: 'にわか雪', icon: '🌨️' };
  if ([95, 96, 99].includes(code)) return { label: '雷雨', icon: '⛈️' };
  return { label: '不明', icon: '🌡️' };
}

export function windDegreesToLabel(deg: number | null): string {
  if (deg === null || isNaN(deg)) return '-';
  const dirs = ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return dirs[idx];
}

function formatDateYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function fetchWeatherForPoint(lat: number, lng: number, targetDate: Date): Promise<WeatherData | null> {
  try {
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24));
    const dateStr = formatDateYMD(targetDate);

    // For dates older than 5 days, use Open-Meteo archive API; otherwise forecast API (supports past_days)
    const isArchive = diffDays > 5;
    const baseUrl = isArchive
      ? 'https://archive-api.open-meteo.com/v1/archive'
      : 'https://api.open-meteo.com/v1/forecast';

    const params = new URLSearchParams({
      latitude: lat.toFixed(5),
      longitude: lng.toFixed(5),
      hourly: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m',
      wind_speed_unit: 'ms',
      timezone: 'auto',
      start_date: dateStr,
      end_date: dateStr
    });

    const res = await fetch(`${baseUrl}?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    const hourly = data?.hourly;
    if (!hourly || !Array.isArray(hourly.time) || hourly.time.length === 0) return null;

    const hourIdx = Math.min(Math.max(targetDate.getHours(), 0), hourly.time.length - 1);
    const prevIdx = Math.max(0, hourIdx - 3);

    const code = Number(hourly.weather_code?.[hourIdx] ?? 0);
    const { label, icon } = wmoCodeToJapanese(code);
    const windDir = hourly.wind_direction_10m?.[hourIdx] ?? null;
    const pressure = hourly.pressure_msl?.[hourIdx] ?? null;
    const prevPressure = hourly.pressure_msl?.[prevIdx] ?? null;
    const pressureTrend =
      pressure !== null && prevPressure !== null
        ? Math.round((pressure - prevPressure) * 10) / 10
        : null;

    return {
      weatherCode: code,
      weatherLabel: label,
      weatherIcon: icon,
      temperature: hourly.temperature_2m?.[hourIdx] ?? null,
      humidity: hourly.relative_humidity_2m?.[hourIdx] ?? null,
      precipitation: hourly.precipitation?.[hourIdx] ?? null,
      windSpeed: hourly.wind_speed_10m?.[hourIdx] ?? null,
      windDirection: windDir,
      windDirectionLabel: windDegreesToLabel(windDir),
      pressure: pressure !== null ? Math.round(pressure * 10) / 10 : null,
      pressureTrend,
      fetchedAt: new Date().toISOString()
    };
  } catch {
    return null;
  }
}

export async function fetchMarineForPoint(lat: number, lng: number, targetDate: Date): Promise<MarineData | null> {
  try {
    const dateStr = formatDateYMD(targetDate);
    const params = new URLSearchParams({
      latitude: lat.toFixed(5),
      longitude: lng.toFixed(5),
      hourly: 'wave_height,wave_period,sea_surface_temperature',
      timezone: 'auto',
      start_date: dateStr,
      end_date: dateStr
    });

    const res = await fetch(`https://marine-api.open-meteo.com/v1/marine?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    const hourly = data?.hourly;
    if (!hourly || !Array.isArray(hourly.time) || hourly.time.length === 0) return null;

    const hourIdx = Math.min(Math.max(targetDate.getHours(), 0), hourly.time.length - 1);
    const waveHeight = hourly.wave_height?.[hourIdx] ?? null;
    const wavePeriod = hourly.wave_period?.[hourIdx] ?? null;
    const seaTemperature = hourly.sea_surface_temperature?.[hourIdx] ?? null;

    if (waveHeight === null && wavePeriod === null && seaTemperature === null) {
      return null;
    }

    return {
      waveHeight: waveHeight !== null ? Math.round(waveHeight * 100) / 100 : null,
      wavePeriod: wavePeriod !== null ? Math.round(wavePeriod * 10) / 10 : null,
      seaTemperature: seaTemperature !== null ? Math.round(seaTemperature * 10) / 10 : null
    };
  } catch {
    return null;
  }
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&accept-language=ja`,
      { headers: { 'Accept-Language': 'ja' } }
    );
    if (!res.ok) return '';
    const data = await res.json();
    const addr = data?.address;
    if (!addr) return data?.display_name?.split(',')[0] || '';
    const parts = [
      addr.province || addr.state,
      addr.city || addr.town || addr.village || addr.county,
      addr.suburb || addr.neighbourhood || addr.water || addr.bay
    ].filter(Boolean);
    return parts.join(' ');
  } catch {
    return '';
  }
}
