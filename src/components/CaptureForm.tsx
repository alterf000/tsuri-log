import React, { useState } from 'react';
import {
  Camera,
  Image as ImageIcon,
  MapPin,
  RefreshCw,
  Sparkles,
  Waves,
  Trees,
  Check,
  X,
  Crosshair
} from 'lucide-react';
import { CatchRecord, LocationData, MarineData, TideInfo, WaterType, WeatherData } from '../types';
import { processPhotoFile } from '../lib/photo';
import { fetchMarineForPoint, fetchWeatherForPoint, reverseGeocode } from '../lib/weather';
import { calculateTideInfo } from '../lib/tide';
import { analyzeCatchPhotoWithGemini, getStoredGeminiKey } from '../lib/ai';
import { TideGraph } from './TideGraph';
import { CatchMap } from './CatchMap';

interface CaptureFormProps {
  initialRecord?: CatchRecord | null;
  onSave: (record: CatchRecord) => Promise<void>;
  onCancel: () => void;
}

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const CaptureForm: React.FC<CaptureFormProps> = ({ initialRecord, onSave, onCancel }) => {
  const [photoDataUrl, setPhotoDataUrl] = useState(initialRecord?.photoDataUrl || '');
  const [thumbnailDataUrl, setThumbnailDataUrl] = useState(initialRecord?.thumbnailDataUrl || '');
  const [caughtAt, setCaughtAt] = useState(initialRecord?.caughtAt || new Date().toISOString());
  const [waterType, setWaterType] = useState<WaterType>(initialRecord?.waterType || 'salt');
  const [species, setSpecies] = useState(initialRecord?.species || '');
  const [lengthCm, setLengthCm] = useState(initialRecord?.lengthCm?.toString() || '');
  const [weightG, setWeightG] = useState(initialRecord?.weightG?.toString() || '');
  const [lureOrRig, setLureOrRig] = useState(initialRecord?.lureOrRig || '');
  const [memo, setMemo] = useState(initialRecord?.memo || '');

  const [location, setLocation] = useState<LocationData | null>(initialRecord?.location || null);
  const [weather, setWeather] = useState<WeatherData | null>(initialRecord?.weather || null);
  const [marine, setMarine] = useState<MarineData | null>(initialRecord?.marine || null);
  const [tide, setTide] = useState<TideInfo | null>(
    initialRecord?.tide || calculateTideInfo(new Date(initialRecord?.caughtAt || Date.now()))
  );

  const [statusMsg, setStatusMsg] = useState('');
  const [isLoadingEnv, setIsLoadingEnv] = useState(false);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fetchEnvironmentData = async (lat: number, lng: number, dateObj: Date, source: LocationData['source']) => {
    setIsLoadingEnv(true);
    setStatusMsg('気象・潮汐・地点データを取得中にゃ...');
    try {
      const tideInfo = calculateTideInfo(dateObj, lng);
      setTide(tideInfo);

      const [place, w, m] = await Promise.all([
        reverseGeocode(lat, lng),
        fetchWeatherForPoint(lat, lng, dateObj),
        fetchMarineForPoint(lat, lng, dateObj)
      ]);

      setLocation((prev) => ({
        lat,
        lng,
        placeName: place || prev?.placeName || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        source
      }));
      setWeather(w);
      setMarine(m);
      setStatusMsg(w ? '位置・気象・潮汐データを自動取得したにゃ！' : 'オフラインまたは気象取得不可（潮汐のみ計算済み）');
    } finally {
      setIsLoadingEnv(false);
    }
  };

  const requestCurrentGps = (dateObj: Date) => {
    if (!navigator.geolocation) {
      setStatusMsg('このブラウザはGPS非対応です。地図から手動指定できます。');
      return;
    }
    setIsLoadingEnv(true);
    setStatusMsg('現在地のGPSを取得中にゃ...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 1000000) / 1000000;
        const lng = Math.round(pos.coords.longitude * 1000000) / 1000000;
        fetchEnvironmentData(lat, lng, dateObj, 'gps');
      },
      () => {
        setIsLoadingEnv(false);
        setStatusMsg('GPS取得が拒否またはタイムアウトしました。地図から手動で場所を選べます。');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setStatusMsg('写真を読み込み＆EXIF解析中にゃ...');
    try {
      const processed = await processPhotoFile(file);
      setPhotoDataUrl(processed.photoDataUrl);
      setThumbnailDataUrl(processed.thumbnailDataUrl);

      const targetDate = processed.exifDate || new Date();
      setCaughtAt(targetDate.toISOString());
      setTide(calculateTideInfo(targetDate, processed.exifLng ?? 139.7));

      if (processed.exifLat !== null && processed.exifLng !== null) {
        await fetchEnvironmentData(processed.exifLat, processed.exifLng, targetDate, 'exif');
      } else {
        requestCurrentGps(targetDate);
      }
    } catch {
      setStatusMsg('写真の読み込みに失敗しました。別の画像をお試しください。');
    }
  };

  const handleAiAnalyze = async () => {
    const apiKey = getStoredGeminiKey();
    if (!apiKey) {
      setStatusMsg('設定タブでGemini APIキーを登録するとAI魚種判定が使えるにゃ！');
      return;
    }
    if (!photoDataUrl) return;
    setIsAnalyzingAi(true);
    setStatusMsg('Gemini AIが魚種を判定中にゃ...');
    try {
      const result = await analyzeCatchPhotoWithGemini(photoDataUrl, apiKey);
      if (result.species) setSpecies(result.species);
      setWaterType(result.waterType);
      if (result.estimatedLengthCm && !lengthCm) {
        setLengthCm(String(result.estimatedLengthCm));
      }
      if (result.comment && !memo) {
        setMemo(result.comment);
      }
      setStatusMsg(`AI判定完了！${result.species ? `「${result.species}」` : ''}を反映したにゃ✨`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'AI判定に失敗しました');
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const handleDateTimeChange = (val: string) => {
    if (!val) return;
    const d = new Date(val);
    if (isNaN(d.getTime())) return;
    setCaughtAt(d.toISOString());
    setTide(calculateTideInfo(d, location?.lng ?? 139.7));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoDataUrl) {
      setStatusMsg('まずは釣果写真を撮影または選択してにゃ！');
      return;
    }
    setIsSaving(true);
    try {
      const record: CatchRecord = {
        id: initialRecord?.id || crypto.randomUUID(),
        createdAt: initialRecord?.createdAt || new Date().toISOString(),
        caughtAt,
        waterType,
        species: species.trim() || '不明な魚',
        lengthCm: lengthCm ? Number(lengthCm) : null,
        weightG: weightG ? Number(weightG) : null,
        lureOrRig: lureOrRig.trim(),
        memo: memo.trim(),
        photoDataUrl,
        thumbnailDataUrl: thumbnailDataUrl || photoDataUrl,
        location,
        weather,
        marine,
        tide
      };
      await onSave(record);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className="capture-form" onSubmit={handleSubmit}>
      <div className="section-header">
        <h2>{initialRecord ? '釣果を編集' : '新しい釣果を記録'}</h2>
        <button type="button" className="icon-btn" onClick={onCancel} aria-label="閉じる">
          <X size={20} />
        </button>
      </div>

      {/* Photo capture area */}
      <div className="photo-box">
        {photoDataUrl ? (
          <div className="photo-preview-wrap">
            <img src={photoDataUrl} alt="釣果プレビュー" className="photo-preview" />
            <div className="photo-overlay-actions">
              <label className="chip-btn">
                <Camera size={15} /> 撮り直す
                <input type="file" accept="image/*" capture="environment" hidden onChange={handleFileChange} />
              </label>
              <button
                type="button"
                className="chip-btn chip-ai"
                onClick={handleAiAnalyze}
                disabled={isAnalyzingAi}
              >
                <Sparkles size={15} /> {isAnalyzingAi ? 'AI解析中...' : 'AI魚種判定'}
              </button>
            </div>
          </div>
        ) : (
          <div className="photo-empty">
            <p className="photo-empty-title">釣果写真を撮ると位置・天気・潮汐を自動記録！</p>
            <div className="photo-btn-row">
              <label className="primary-btn">
                <Camera size={20} /> カメラで撮影
                <input type="file" accept="image/*" capture="environment" hidden onChange={handleFileChange} />
              </label>
              <label className="secondary-btn">
                <ImageIcon size={20} /> 写真を選ぶ
                <input type="file" accept="image/*" hidden onChange={handleFileChange} />
              </label>
            </div>
          </div>
        )}
      </div>

      {statusMsg && <div className="status-banner">{statusMsg}</div>}

      {/* Water type toggle */}
      <div className="water-toggle">
        <button
          type="button"
          className={`water-toggle-btn ${waterType === 'salt' ? 'active-salt' : ''}`}
          onClick={() => setWaterType('salt')}
        >
          <Waves size={18} /> 海釣り
        </button>
        <button
          type="button"
          className={`water-toggle-btn ${waterType === 'fresh' ? 'active-fresh' : ''}`}
          onClick={() => setWaterType('fresh')}
        >
          <Trees size={18} /> 淡水釣り
        </button>
      </div>

      {/* Basic catch fields */}
      <div className="form-card">
        <div className="field">
          <label>魚種</label>
          <input
            type="text"
            value={species}
            onChange={(e) => setSpecies(e.target.value)}
            placeholder="例: シーバス、アジ、ブラックバス、ニジマス"
          />
        </div>

        <div className="field-row">
          <div className="field">
            <label>サイズ (cm)</label>
            <input
              type="number"
              step="0.5"
              inputMode="decimal"
              value={lengthCm}
              onChange={(e) => setLengthCm(e.target.value)}
              placeholder="例: 42"
            />
          </div>
          <div className="field">
            <label>重さ (g)</label>
            <input
              type="number"
              inputMode="numeric"
              value={weightG}
              onChange={(e) => setWeightG(e.target.value)}
              placeholder="例: 850"
            />
          </div>
        </div>

        <div className="field">
          <label>ヒットルアー・仕掛け</label>
          <input
            type="text"
            value={lureOrRig}
            onChange={(e) => setLureOrRig(e.target.value)}
            placeholder="例: メタルジグ 20g アカキン / ジグヘッド 1.5g"
          />
        </div>

        <div className="field">
          <label>釣れた日時</label>
          <input
            type="datetime-local"
            value={toDatetimeLocalValue(caughtAt)}
            onChange={(e) => handleDateTimeChange(e.target.value)}
          />
        </div>
      </div>

      {/* Location & Weather Auto-Captured Card */}
      <div className="form-card">
        <div className="card-title-row">
          <h3><MapPin size={16} /> 場所・気象・潮汐データ</h3>
          <div className="mini-actions">
            <button
              type="button"
              className="mini-btn"
              onClick={() => requestCurrentGps(new Date(caughtAt))}
              disabled={isLoadingEnv}
            >
              <Crosshair size={14} /> 現在地
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => setShowMapPicker((v) => !v)}
            >
              <MapPin size={14} /> {showMapPicker ? '地図を閉じる' : '地図で指定'}
            </button>
            {location && (
              <button
                type="button"
                className="mini-btn"
                onClick={() => fetchEnvironmentData(location.lat, location.lng, new Date(caughtAt), location.source)}
                disabled={isLoadingEnv}
              >
                <RefreshCw size={14} className={isLoadingEnv ? 'spin' : ''} /> 再取得
              </button>
            )}
          </div>
        </div>

        {showMapPicker && (
          <div className="picker-map-box">
            <p className="hint-text">地図をタップして釣れたポイントを指定できます</p>
            <CatchMap
              pickerMode
              pickerLat={location?.lat}
              pickerLng={location?.lng}
              onPickLocation={(lat, lng) => fetchEnvironmentData(lat, lng, new Date(caughtAt), 'manual')}
              height="220px"
            />
          </div>
        )}

        <div className="field">
          <label>ポイント名 {location && <span className="coord-tag">({location.lat.toFixed(4)}, {location.lng.toFixed(4)})</span>}</label>
          <input
            type="text"
            value={location?.placeName || ''}
            onChange={(e) =>
              setLocation((prev) =>
                prev
                  ? { ...prev, placeName: e.target.value }
                  : { lat: 35.658, lng: 139.751, placeName: e.target.value, source: 'manual' }
              )
            }
            placeholder="GPSまたは地図から自動入力（手動編集OK）"
          />
        </div>

        {weather && (
          <div className="env-grid">
            <div className="env-item">
              <span className="env-label">天気</span>
              <span className="env-val">{weather.weatherIcon} {weather.weatherLabel}</span>
            </div>
            <div className="env-item">
              <span className="env-label">気温 / 湿度</span>
              <span className="env-val">{weather.temperature ?? '-'}℃ / {weather.humidity ?? '-'}%</span>
            </div>
            <div className="env-item">
              <span className="env-label">風速・風向</span>
              <span className="env-val">{weather.windDirectionLabel} {weather.windSpeed ?? '-'}m/s</span>
            </div>
            <div className="env-item">
              <span className="env-label">気圧 (3h変化)</span>
              <span className="env-val">
                {weather.pressure ?? '-'}hPa
                {weather.pressureTrend !== null && (
                  <small className={weather.pressureTrend < 0 ? 'trend-down' : 'trend-up'}>
                    {' '}({weather.pressureTrend >= 0 ? '+' : ''}{weather.pressureTrend})
                  </small>
                )}
              </span>
            </div>
            {waterType === 'fresh' && (
              <div className="env-item">
                <span className="env-label">降水量</span>
                <span className="env-val">{weather.precipitation ?? 0} mm/h</span>
              </div>
            )}
            {waterType === 'salt' && marine && (
              <>
                <div className="env-item">
                  <span className="env-label">波高 / 周期</span>
                  <span className="env-val">{marine.waveHeight ?? '-'}m / {marine.wavePeriod ?? '-'}s</span>
                </div>
                <div className="env-item">
                  <span className="env-label">海水温</span>
                  <span className="env-val">{marine.seaTemperature ?? '-'}℃</span>
                </div>
              </>
            )}
          </div>
        )}

        {tide && (
          <div style={{ marginTop: 12 }}>
            <TideGraph tide={tide} caughtAtIso={caughtAt} />
          </div>
        )}
      </div>

      {/* Memo */}
      <div className="form-card">
        <div className="field">
          <label>メモ（レンジ・アクション・ベイト・状況など）</label>
          <textarea
            rows={3}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="例: 上げ始めの潮目でボトムからただ巻き。ベイトのイワシが接岸していた。"
          />
        </div>
      </div>

      <button type="submit" className="submit-btn" disabled={isSaving}>
        <Check size={20} /> {isSaving ? '保存中にゃ...' : initialRecord ? '変更を保存' : '釣果を保存する'}
      </button>
    </form>
  );
};
