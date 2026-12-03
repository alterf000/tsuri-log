import React, { useEffect, useState } from 'react';
import { Download, Upload, FileSpreadsheet, Sparkles, Database, Smartphone, CheckCircle2 } from 'lucide-react';
import { CatchRecord } from '../types';
import { estimateStorageMB, exportCatchesToCsv, exportCatchesToJson, importCatches } from '../lib/db';
import {
  GEMINI_MODEL_OPTIONS,
  getStoredGeminiKey,
  getStoredGeminiModel,
  setStoredGeminiKey,
  setStoredGeminiModel
} from '../lib/ai';
import { calculateTideInfo } from '../lib/tide';

interface SettingsViewProps {
  records: CatchRecord[];
  onReload: () => Promise<void>;
}

function createSampleSvgPhoto(title: string, bg1: string, bg2: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="540" viewBox="0 0 800 540">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="800" height="540" fill="url(#g)"/>
    <path d="M220 270 C300 175 470 165 600 265 C470 365 300 355 220 270 Z" fill="rgba(255,255,255,0.88)"/>
    <path d="M235 270 L145 190 L165 270 L145 350 Z" fill="rgba(255,255,255,0.72)"/>
    <circle cx="515" cy="248" r="14" fill="#0f172a"/>
    <text x="400" y="455" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="36" font-weight="bold">${title}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ records, onReload }) => {
  const [geminiKey, setGeminiKey] = useState(getStoredGeminiKey());
  const [geminiModel, setGeminiModel] = useState(getStoredGeminiModel());
  const [storageMb, setStorageMb] = useState('-');
  const [toast, setToast] = useState('');

  useEffect(() => {
    estimateStorageMB().then(setStorageMb);
  }, [records.length]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleSaveKey = () => {
    setStoredGeminiKey(geminiKey);
    setStoredGeminiModel(geminiModel);
    showToast(
      geminiKey.trim()
        ? `AI設定を保存したにゃ！（モデル: ${geminiModel}）`
        : 'APIキーを削除したにゃ'
    );
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.records;
      if (!Array.isArray(list)) throw new Error('Invalid format');
      const count = await importCatches(list);
      await onReload();
      showToast(`${count}件の釣果データをインポートしたにゃ！`);
    } catch {
      showToast('JSONファイルの読み込みに失敗しました');
    }
    e.target.value = '';
  };

  const handleAddSampleData = async () => {
    const now = new Date();
    const d1 = new Date(now.getTime() - 1000 * 60 * 60 * 18);
    const d2 = new Date(now.getTime() - 1000 * 60 * 60 * 52);

    const p1 = createSampleSvgPhoto('シーバス 62cm (サンプル)', '#0284c7', '#0f172a');
    const p2 = createSampleSvgPhoto('ブラックバス 44cm (サンプル)', '#059669', '#064e3b');

    const samples: CatchRecord[] = [
      {
        id: 'sample-salt-1',
        createdAt: d1.toISOString(),
        caughtAt: d1.toISOString(),
        waterType: 'salt',
        species: 'シーバス',
        lengthCm: 62,
        weightG: 2100,
        lureOrRig: 'シンキングペンシル 95mm チャートバック',
        memo: '上げ潮の効き始めに明暗の境目でヒット！ベイトはイナッコ。',
        photoDataUrl: p1,
        thumbnailDataUrl: p1,
        location: { lat: 35.6275, lng: 139.7765, placeName: '東京都 港区 お台場海浜公園周辺', source: 'gps' },
        weather: {
          weatherCode: 1,
          weatherLabel: '晴れ',
          weatherIcon: '🌤️',
          temperature: 14.2,
          humidity: 64,
          precipitation: 0,
          windSpeed: 3.4,
          windDirection: 190,
          windDirectionLabel: '南',
          pressure: 1015.4,
          pressureTrend: -1.2,
          fetchedAt: d1.toISOString()
        },
        marine: { waveHeight: 0.45, wavePeriod: 4.8, seaTemperature: 16.5 },
        tide: calculateTideInfo(d1, 139.7765)
      },
      {
        id: 'sample-fresh-1',
        createdAt: d2.toISOString(),
        caughtAt: d2.toISOString(),
        waterType: 'fresh',
        species: 'ブラックバス',
        lengthCm: 44,
        weightG: 1250,
        lureOrRig: 'ネコリグ 4.8インチ グリパン',
        memo: 'ローライト＋気圧下降タイミングでシャローのカバー際から飛び出した！',
        photoDataUrl: p2,
        thumbnailDataUrl: p2,
        location: { lat: 35.5152, lng: 138.7518, placeName: '山梨県 南都留郡 河口湖周辺', source: 'gps' },
        weather: {
          weatherCode: 3,
          weatherLabel: '曇り',
          weatherIcon: '☁️',
          temperature: 11.8,
          humidity: 78,
          precipitation: 0.2,
          windSpeed: 2.1,
          windDirection: 270,
          windDirectionLabel: '西',
          pressure: 1009.8,
          pressureTrend: -2.4,
          fetchedAt: d2.toISOString()
        },
        marine: null,
        tide: calculateTideInfo(d2, 138.7518)
      }
    ];

    await importCatches(samples);
    await onReload();
    showToast('海釣り・淡水釣りのサンプルデータを2件追加したにゃ！');
  };

  return (
    <div className="settings-view">
      <h2>設定・データ管理</h2>

      {toast && (
        <div className="toast-banner">
          <CheckCircle2 size={16} /> {toast}
        </div>
      )}

      <div className="form-card">
        <h3><Database size={16} /> 端末内ストレージ＆バックアップ</h3>
        <p className="hint-text">
          現在の記録数: <strong>{records.length}件</strong> / 使用容量: <strong>約 {storageMb} MB</strong><br />
          すべてのデータと写真はお使いの端末内（IndexedDB）に保存されます。機種変更やキャッシュ消去に備えて定期的なJSONバックアップがおすすめです。
        </p>
        <div className="settings-btn-stack">
          <button type="button" className="secondary-btn" onClick={() => exportCatchesToJson(records)}>
            <Download size={18} /> JSONバックアップを書き出す（写真含む）
          </button>
          <label className="secondary-btn">
            <Upload size={18} /> JSONバックアップから復元する
            <input type="file" accept="application/json" hidden onChange={handleImportJson} />
          </label>
          <button type="button" className="secondary-btn" onClick={() => exportCatchesToCsv(records)}>
            <FileSpreadsheet size={18} /> CSVで書き出す（Excel / スプレッドシート用）
          </button>
          <button type="button" className="ghost-btn" onClick={handleAddSampleData}>
            お試し用サンプル釣果（海・淡水）を追加する
          </button>
        </div>
      </div>

      <div className="form-card">
        <h3><Sparkles size={16} /> AI自動魚種判定（Gemini API・任意）</h3>
        <p className="hint-text">
          Google AI Studio で取得した Gemini APIキーを設定すると、撮った写真から「魚種・海/淡水・推定サイズ・一言メモ」を自動で入力できます。<br />
          ※ キーはこの端末のブラウザ内（localStorage）にのみ保存されます。未設定でも他の全機能はそのまま使えます。
        </p>
        <div className="field">
          <label>Gemini API Key</label>
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIza..."
          />
        </div>
        <div className="field">
          <label>使用モデル</label>
          <select value={geminiModel} onChange={(e) => setGeminiModel(e.target.value)}>
            {GEMINI_MODEL_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="primary-btn" onClick={handleSaveKey}>
          AI設定を保存
        </button>
      </div>

      <div className="form-card">
        <h3><Smartphone size={16} /> スマホのホーム画面に追加（PWA）</h3>
        <p className="hint-text">
          <strong>iPhone (Safari)</strong>: 下部の「共有」ボタン →「ホーム画面に追加」<br />
          <strong>Android (Chrome)</strong>: 右上メニュー →「アプリをインストール」または「ホーム画面に追加」<br />
          追加すると通常のアプリと同じアイコンから全画面で素早く起動できます。
        </p>
      </div>
    </div>
  );
};
