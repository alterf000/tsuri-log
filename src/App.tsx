import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Map as MapIcon,
  List,
  Settings,
  Search,
  Waves,
  Trees,
  Wind,
  Thermometer,
  Gauge,
  MapPin,
  Fish
} from 'lucide-react';
import { CatchRecord, WaterType } from './types';
import { deleteCatch, getAllCatches, saveCatch } from './lib/db';
import { CaptureForm } from './components/CaptureForm';
import { CatchMap } from './components/CatchMap';
import { CatchDetailModal } from './components/CatchDetailModal';
import { SettingsView } from './components/SettingsView';

type Tab = 'list' | 'capture' | 'map' | 'settings';

export function App() {
  const [tab, setTab] = useState<Tab>('list');
  const [records, setRecords] = useState<CatchRecord[]>([]);
  const [filterWater, setFilterWater] = useState<'all' | WaterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<CatchRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<CatchRecord | null>(null);

  const loadRecords = async () => {
    const data = await getAllCatches();
    setRecords(data);
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (filterWater !== 'all' && r.waterType !== filterWater) return false;
      if (!q) return true;
      return (
        r.species.toLowerCase().includes(q) ||
        r.lureOrRig.toLowerCase().includes(q) ||
        r.memo.toLowerCase().includes(q) ||
        (r.location?.placeName || '').toLowerCase().includes(q)
      );
    });
  }, [records, filterWater, searchQuery]);

  const stats = useMemo(() => {
    const maxLen = records.reduce((m, r) => (r.lengthCm && r.lengthCm > m ? r.lengthCm : m), 0);
    const speciesCount = new Set(records.map((r) => r.species).filter(Boolean)).size;
    const saltCount = records.filter((r) => r.waterType === 'salt').length;
    const freshCount = records.filter((r) => r.waterType === 'fresh').length;
    return { total: records.length, maxLen, speciesCount, saltCount, freshCount };
  }, [records]);

  const handleSave = async (record: CatchRecord) => {
    await saveCatch(record);
    await loadRecords();
    setEditingRecord(null);
    setSelectedRecord(record);
    setTab('list');
  };

  const handleDelete = async (id: string) => {
    await deleteCatch(id);
    await loadRecords();
    setSelectedRecord(null);
  };

  const handleEdit = (record: CatchRecord) => {
    setSelectedRecord(null);
    setEditingRecord(record);
    setTab('capture');
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="TsuriLog" className="brand-icon" />
          <div>
            <h1>TsuriLog</h1>
            <span className="brand-sub">釣果・場所・気象・潮汐ログ</span>
          </div>
        </div>
        {tab !== 'capture' && (
          <button
            type="button"
            className="header-add-btn"
            onClick={() => {
              setEditingRecord(null);
              setTab('capture');
            }}
          >
            <Camera size={17} /> 記録する
          </button>
        )}
      </header>

      <main className="app-main">
        {tab === 'list' && (
          <div className="list-view">
            {/* Summary */}
            <div className="summary-grid">
              <div className="summary-card">
                <span className="summary-label">総釣果</span>
                <strong className="summary-val">{stats.total}<small>匹</small></strong>
              </div>
              <div className="summary-card">
                <span className="summary-label">最大サイズ</span>
                <strong className="summary-val">{stats.maxLen || '-'}<small>{stats.maxLen ? 'cm' : ''}</small></strong>
              </div>
              <div className="summary-card">
                <span className="summary-label">魚種</span>
                <strong className="summary-val">{stats.speciesCount}<small>種</small></strong>
              </div>
              <div className="summary-card">
                <span className="summary-label">海 / 淡水</span>
                <strong className="summary-val">{stats.saltCount}<small>/</small>{stats.freshCount}</strong>
              </div>
            </div>

            {/* Filters */}
            <div className="filter-bar">
              <div className="search-box">
                <Search size={16} />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="魚種・ポイント・ルアーで検索..."
                />
              </div>
              <div className="filter-pills">
                <button
                  type="button"
                  className={`filter-pill ${filterWater === 'all' ? 'active' : ''}`}
                  onClick={() => setFilterWater('all')}
                >
                  すべて
                </button>
                <button
                  type="button"
                  className={`filter-pill ${filterWater === 'salt' ? 'active-salt' : ''}`}
                  onClick={() => setFilterWater('salt')}
                >
                  <Waves size={14} /> 海釣り
                </button>
                <button
                  type="button"
                  className={`filter-pill ${filterWater === 'fresh' ? 'active-fresh' : ''}`}
                  onClick={() => setFilterWater('fresh')}
                >
                  <Trees size={14} /> 淡水釣り
                </button>
              </div>
            </div>

            {/* Catch cards */}
            {filteredRecords.length === 0 ? (
              <div className="empty-state">
                <Fish size={44} className="empty-icon" />
                <h3>{records.length === 0 ? 'まだ釣果がありません' : '条件に一致する釣果がありません'}</h3>
                <p>
                  {records.length === 0
                    ? '下の「記録」ボタンから写真を撮ると、場所・天気・風・気圧・潮汐が自動で記録されます！'
                    : '検索条件やフィルターを変更してみてください。'}
                </p>
                {records.length === 0 && (
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      setEditingRecord(null);
                      setTab('capture');
                    }}
                  >
                    <Camera size={18} /> 最初の釣果を記録する
                  </button>
                )}
              </div>
            ) : (
              <div className="catch-list">
                {filteredRecords.map((rec) => (
                  <article
                    key={rec.id}
                    className="catch-card"
                    onClick={() => setSelectedRecord(rec)}
                  >
                    <div className="catch-thumb-wrap">
                      <img src={rec.thumbnailDataUrl} alt={rec.species} className="catch-thumb" loading="lazy" />
                      <span className={`card-water-badge ${rec.waterType}`}>
                        {rec.waterType === 'salt' ? '海' : '淡水'}
                      </span>
                    </div>
                    <div className="catch-info">
                      <div className="catch-top-row">
                        <h3 className="catch-species">{rec.species}</h3>
                        {rec.lengthCm && <span className="catch-size">{rec.lengthCm} cm</span>}
                      </div>
                      <div className="catch-meta-date">
                        {new Date(rec.caughtAt).toLocaleString('ja-JP', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                      {rec.location?.placeName && (
                        <div className="catch-place">
                          <MapPin size={13} /> {rec.location.placeName}
                        </div>
                      )}
                      <div className="catch-env-tags">
                        {rec.weather && (
                          <>
                            <span>{rec.weather.weatherIcon} {rec.weather.temperature ?? '-'}℃</span>
                            <span><Wind size={12} /> {rec.weather.windDirectionLabel}{rec.weather.windSpeed ?? '-'}m/s</span>
                            <span><Gauge size={12} /> {rec.weather.pressure ?? '-'}hPa</span>
                          </>
                        )}
                        {rec.waterType === 'salt' && rec.tide && (
                          <span>{rec.tide.moonEmoji} {rec.tide.tideName}・{rec.tide.tideState}</span>
                        )}
                        {rec.waterType === 'salt' && rec.marine?.seaTemperature !== null && rec.marine?.seaTemperature !== undefined && (
                          <span><Thermometer size={12} /> 水温{rec.marine.seaTemperature}℃</span>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'capture' && (
          <CaptureForm
            initialRecord={editingRecord}
            onSave={handleSave}
            onCancel={() => {
              setEditingRecord(null);
              setTab('list');
            }}
          />
        )}

        {tab === 'map' && (
          <div className="map-view">
            <CatchMap
              records={records}
              onSelectRecord={(rec) => setSelectedRecord(rec)}
              height="calc(100dvh - 134px)"
            />
          </div>
        )}

        {tab === 'settings' && (
          <SettingsView records={records} onReload={loadRecords} />
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="bottom-nav">
        <button
          type="button"
          className={`nav-btn ${tab === 'list' ? 'active' : ''}`}
          onClick={() => setTab('list')}
        >
          <List size={21} />
          <span>記録一覧</span>
        </button>
        <button
          type="button"
          className={`nav-btn nav-capture ${tab === 'capture' ? 'active' : ''}`}
          onClick={() => {
            setEditingRecord(null);
            setTab('capture');
          }}
        >
          <Camera size={22} />
          <span>撮って記録</span>
        </button>
        <button
          type="button"
          className={`nav-btn ${tab === 'map' ? 'active' : ''}`}
          onClick={() => setTab('map')}
        >
          <MapIcon size={21} />
          <span>釣果マップ</span>
        </button>
        <button
          type="button"
          className={`nav-btn ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab('settings')}
        >
          <Settings size={21} />
          <span>設定</span>
        </button>
      </nav>

      {selectedRecord && (
        <CatchDetailModal
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}

export default App;
