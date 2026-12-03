export type WaterType = 'salt' | 'fresh';

export interface LocationData {
  lat: number;
  lng: number;
  placeName: string;
  source: 'exif' | 'gps' | 'manual';
}

export interface WeatherData {
  weatherCode: number;
  weatherLabel: string;
  weatherIcon: string;
  temperature: number | null;       // ℃
  humidity: number | null;          // %
  precipitation: number | null;     // mm
  windSpeed: number | null;         // m/s
  windDirection: number | null;     // degrees
  windDirectionLabel: string;       // N, NNE, ...
  pressure: number | null;          // hPa
  pressureTrend: number | null;     // hPa change over past 3h
  fetchedAt: string;
}

export interface MarineData {
  waveHeight: number | null;        // m
  wavePeriod: number | null;        // s
  seaTemperature: number | null;    // ℃
}

export interface TidePoint {
  hour: number;   // 0..24
  level: number;  // 0..100 normalized tide height
}

export interface TideInfo {
  moonAge: number;                  // 0..29.53
  moonEmoji: string;
  tideName: '大潮' | '中潮' | '小潮' | '長潮' | '若潮';
  tideState: '上げ潮' | '下げ潮' | '満潮前後' | '干潮前後';
  points: TidePoint[];
}

export interface CatchRecord {
  id: string;
  createdAt: string;                // ISO string
  caughtAt: string;                 // ISO string (EXIF DateTimeOriginal or capture time)
  waterType: WaterType;
  species: string;
  lengthCm: number | null;
  weightG: number | null;
  lureOrRig: string;
  memo: string;
  photoDataUrl: string;             // Compressed JPEG (max 1280px)
  thumbnailDataUrl: string;         // Small JPEG (max 400px)
  location: LocationData | null;
  weather: WeatherData | null;
  marine: MarineData | null;
  tide: TideInfo | null;
}
