import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { CatchRecord } from '../types';

interface TsuriLogDB extends DBSchema {
  catches: {
    key: string;
    value: CatchRecord;
    indexes: { 'by-caughtAt': string };
  };
}

const DB_NAME = 'tsuri-log-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<TsuriLogDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<TsuriLogDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore('catches', { keyPath: 'id' });
        store.createIndex('by-caughtAt', 'caughtAt');
      }
    });
  }
  return dbPromise;
}

export async function getAllCatches(): Promise<CatchRecord[]> {
  const db = await getDB();
  const records = await db.getAll('catches');
  return records.sort((a, b) => new Date(b.caughtAt).getTime() - new Date(a.caughtAt).getTime());
}

export async function saveCatch(record: CatchRecord): Promise<void> {
  const db = await getDB();
  await db.put('catches', record);
}

export async function deleteCatch(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('catches', id);
}

export async function importCatches(records: CatchRecord[]): Promise<number> {
  const db = await getDB();
  const tx = db.transaction('catches', 'readwrite');
  let count = 0;
  for (const r of records) {
    if (r && r.id && r.caughtAt) {
      await tx.store.put(r);
      count++;
    }
  }
  await tx.done;
  return count;
}

export function exportCatchesToJson(records: CatchRecord[]): void {
  const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), records }, null, 2)], {
    type: 'application/json'
  });
  downloadBlob(blob, `tsurilog-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportCatchesToCsv(records: CatchRecord[]): void {
  const headers = [
    '釣果日時', 'ジャンル', '魚種', 'サイズ(cm)', '重さ(g)', 'ルアー/仕掛け',
    'ポイント名', '緯度', '経度', '天気', '気温(℃)', '湿度(%)', '降水量(mm)',
    '風速(m/s)', '風向', '気圧(hPa)', '気圧変化(3h)', '潮名', '潮状態', '月齢',
    '波高(m)', '海水温(℃)', 'メモ'
  ];

  const escapeCsv = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = records.map((r) => [
    new Date(r.caughtAt).toLocaleString('ja-JP'),
    r.waterType === 'salt' ? '海釣り' : '淡水釣り',
    r.species,
    r.lengthCm ?? '',
    r.weightG ?? '',
    r.lureOrRig,
    r.location?.placeName ?? '',
    r.location?.lat ?? '',
    r.location?.lng ?? '',
    r.weather?.weatherLabel ?? '',
    r.weather?.temperature ?? '',
    r.weather?.humidity ?? '',
    r.weather?.precipitation ?? '',
    r.weather?.windSpeed ?? '',
    r.weather?.windDirectionLabel ?? '',
    r.weather?.pressure ?? '',
    r.weather?.pressureTrend ?? '',
    r.tide?.tideName ?? '',
    r.tide?.tideState ?? '',
    r.tide?.moonAge ?? '',
    r.marine?.waveHeight ?? '',
    r.marine?.seaTemperature ?? '',
    r.memo
  ].map(escapeCsv).join(','));

  const bom = '\uFEFF';
  const blob = new Blob([bom + [headers.join(','), ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8'
  });
  downloadBlob(blob, `tsurilog-${new Date().toISOString().slice(0, 10)}.csv`);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function estimateStorageMB(): Promise<string> {
  if (navigator.storage && navigator.storage.estimate) {
    const est = await navigator.storage.estimate();
    if (est.usage !== undefined) {
      return (est.usage / (1024 * 1024)).toFixed(2);
    }
  }
  return '-';
}
