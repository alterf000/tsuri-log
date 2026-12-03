import React from 'react';
import { TideInfo } from '../types';

interface TideGraphProps {
  tide: TideInfo;
  caughtAtIso: string;
}

export const TideGraph: React.FC<TideGraphProps> = ({ tide, caughtAtIso }) => {
  const width = 320;
  const height = 104;
  const padX = 14;
  const padY = 16;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2 - 14;

  const date = new Date(caughtAtIso);
  const currentHour = date.getHours() + date.getMinutes() / 60;

  const toX = (h: number) => padX + (h / 24) * innerW;
  const toY = (lvl: number) => padY + ((100 - lvl) / 100) * innerH;

  const pathPoints = tide.points.map((p) => `${toX(p.hour).toFixed(1)},${toY(p.level).toFixed(1)}`);
  const linePath = `M ${pathPoints.join(' L ')}`;
  const areaPath = `${linePath} L ${toX(24).toFixed(1)},${(padY + innerH).toFixed(1)} L ${toX(0).toFixed(1)},${(padY + innerH).toFixed(1)} Z`;

  // Interpolate current tide level
  const nearest = tide.points.reduce((best, p) =>
    Math.abs(p.hour - currentHour) < Math.abs(best.hour - currentHour) ? p : best
  );
  const cx = toX(currentHour);
  const cy = toY(nearest.level);

  return (
    <div className="tide-graph-card">
      <div className="tide-graph-header">
        <span className="tide-badge">
          {tide.moonEmoji} {tide.tideName}（月齢 {tide.moonAge}）
        </span>
        <span className="tide-state-pill">{tide.tideState}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="tide-svg" role="img" aria-label="タイドグラフ">
        <defs>
          <linearGradient id="tideFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {/* Grid lines */}
        {[0, 6, 12, 18, 24].map((h) => (
          <g key={h}>
            <line
              x1={toX(h)}
              y1={padY}
              x2={toX(h)}
              y2={padY + innerH}
              stroke="rgba(148,163,184,0.18)"
              strokeDasharray="3,3"
            />
            <text
              x={toX(h)}
              y={height - 2}
              textAnchor="middle"
              fontSize="10"
              fill="#94a3b8"
            >
              {h}時
            </text>
          </g>
        ))}
        {/* Area & curve */}
        <path d={areaPath} fill="url(#tideFill)" />
        <path d={linePath} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
        {/* Current time vertical marker */}
        <line
          x1={cx}
          y1={padY - 4}
          x2={cx}
          y2={padY + innerH}
          stroke="#f59e0b"
          strokeWidth="1.5"
          strokeDasharray="3,2"
        />
        <circle cx={cx} cy={cy} r="5" fill="#f59e0b" stroke="#0f172a" strokeWidth="2" />
      </svg>
      <div className="tide-note">※ 月齢・経度からの簡易推算タイドグラフ（オフライン対応）</div>
    </div>
  );
};
