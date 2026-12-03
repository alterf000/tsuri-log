import React from 'react';
import { X, Edit3, Trash2, MapPin, Calendar, Fish, Waves, Trees, Compass } from 'lucide-react';
import { CatchRecord } from '../types';
import { TideGraph } from './TideGraph';
import { CatchMap } from './CatchMap';

interface CatchDetailModalProps {
  record: CatchRecord;
  onClose: () => void;
  onEdit: (record: CatchRecord) => void;
  onDelete: (id: string) => void;
}

export const CatchDetailModal: React.FC<CatchDetailModalProps> = ({
  record,
  onClose,
  onEdit,
  onDelete
}) => {
  const handleDelete = () => {
    if (window.confirm(`「${record.species}」の釣果記録を削除してもいいかにゃ？`)) {
      onDelete(record.id);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <span className={`water-pill ${record.waterType}`}>
              {record.waterType === 'salt' ? <><Waves size={13} /> 海釣り</> : <><Trees size={13} /> 淡水釣り</>}
            </span>
            <h2>{record.species}</h2>
          </div>
          <div className="modal-actions">
            <button type="button" className="icon-btn" onClick={() => onEdit(record)} aria-label="編集">
              <Edit3 size={18} />
            </button>
            <button type="button" className="icon-btn danger" onClick={handleDelete} aria-label="削除">
              <Trash2 size={18} />
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="閉じる">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          <img src={record.photoDataUrl} alt={record.species} className="detail-photo" />

          <div className="detail-stats-bar">
            <div className="stat-chip">
              <Fish size={15} />
              <strong>{record.lengthCm ? `${record.lengthCm} cm` : '-'}</strong>
              {record.weightG ? <span> / {record.weightG}g</span> : null}
            </div>
            <div className="stat-chip">
              <Calendar size={15} />
              <span>{new Date(record.caughtAt).toLocaleString('ja-JP', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>

          {record.lureOrRig && (
            <div className="detail-line">
              <span className="detail-key">ルアー・仕掛け</span>
              <span className="detail-val">{record.lureOrRig}</span>
            </div>
          )}

          {record.location && (
            <div className="detail-line">
              <span className="detail-key"><MapPin size={14} /> ポイント</span>
              <span className="detail-val">
                {record.location.placeName}
                <small className="coord-inline"> ({record.location.lat.toFixed(4)}, {record.location.lng.toFixed(4)})</small>
              </span>
            </div>
          )}

          {record.weather && (
            <div className="detail-section">
              <h3><Compass size={15} /> 気象・コンディション</h3>
              <div className="env-grid">
                <div className="env-item">
                  <span className="env-label">天気</span>
                  <span className="env-val">{record.weather.weatherIcon} {record.weather.weatherLabel}</span>
                </div>
                <div className="env-item">
                  <span className="env-label">気温 / 湿度</span>
                  <span className="env-val">{record.weather.temperature ?? '-'}℃ / {record.weather.humidity ?? '-'}%</span>
                </div>
                <div className="env-item">
                  <span className="env-label">風向・風速</span>
                  <span className="env-val">{record.weather.windDirectionLabel} {record.weather.windSpeed ?? '-'}m/s</span>
                </div>
                <div className="env-item">
                  <span className="env-label">気圧 (3h変化)</span>
                  <span className="env-val">
                    {record.weather.pressure ?? '-'}hPa
                    {record.weather.pressureTrend !== null && (
                      <small className={record.weather.pressureTrend < 0 ? 'trend-down' : 'trend-up'}>
                        {' '}({record.weather.pressureTrend >= 0 ? '+' : ''}{record.weather.pressureTrend})
                      </small>
                    )}
                  </span>
                </div>
                <div className="env-item">
                  <span className="env-label">降水量</span>
                  <span className="env-val">{record.weather.precipitation ?? 0} mm/h</span>
                </div>
                {record.marine && (
                  <>
                    <div className="env-item">
                      <span className="env-label">波高 / 周期</span>
                      <span className="env-val">{record.marine.waveHeight ?? '-'}m / {record.marine.wavePeriod ?? '-'}s</span>
                    </div>
                    <div className="env-item">
                      <span className="env-label">海水温</span>
                      <span className="env-val">{record.marine.seaTemperature ?? '-'}℃</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {record.tide && (
            <div className="detail-section">
              <TideGraph tide={record.tide} caughtAtIso={record.caughtAt} />
            </div>
          )}

          {record.memo && (
            <div className="detail-section">
              <h3>メモ</h3>
              <p className="detail-memo">{record.memo}</p>
            </div>
          )}

          {record.location && (
            <div className="detail-section">
              <h3>釣果マップ</h3>
              <CatchMap records={[record]} height="200px" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
