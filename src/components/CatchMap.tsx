import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CatchRecord } from '../types';

type TileStyle = 'osm' | 'gsi_std' | 'gsi_photo';

const TILE_LAYERS: Record<TileStyle, { name: string; url: string; attribution: string }> = {
  gsi_std: {
    name: '地理院地図',
    url: 'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',
    attribution: '&copy; 国土地理院'
  },
  gsi_photo: {
    name: '航空写真',
    url: 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',
    attribution: '&copy; 国土地理院'
  },
  osm: {
    name: 'OSM',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap'
  }
};

function createPinIcon(color: string) {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9]
  });
}

interface CatchMapProps {
  records?: CatchRecord[];
  onSelectRecord?: (record: CatchRecord) => void;
  pickerMode?: boolean;
  pickerLat?: number;
  pickerLng?: number;
  onPickLocation?: (lat: number, lng: number) => void;
  height?: string;
}

export const CatchMap: React.FC<CatchMapProps> = ({
  records = [],
  onSelectRecord,
  pickerMode = false,
  pickerLat,
  pickerLng,
  onPickLocation,
  height = '100%'
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const [tileStyle, setTileStyle] = useState<TileStyle>('gsi_std');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      pickerLat !== undefined && pickerLng !== undefined
        ? [pickerLat, pickerLng]
        : records.find((r) => r.location)
          ? [records.find((r) => r.location)!.location!.lat, records.find((r) => r.location)!.location!.lng]
          : [35.658, 139.751]; // Tokyo Bay default

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: pickerMode ? 14 : 11,
      zoomControl: true
    });

    const layer = L.tileLayer(TILE_LAYERS[tileStyle].url, {
      attribution: TILE_LAYERS[tileStyle].attribution,
      maxZoom: 18
    }).addTo(map);

    const markersGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = layer;
    markersLayerRef.current = markersGroup;

    if (pickerMode && onPickLocation) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickLocation(
          Math.round(e.latlng.lat * 1000000) / 1000000,
          Math.round(e.latlng.lng * 1000000) / 1000000
        );
      });
    }

    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update tile style
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(TILE_LAYERS[tileStyle].url, {
      attribution: TILE_LAYERS[tileStyle].attribution,
      maxZoom: 18
    }).addTo(map);
  }, [tileStyle]);

  // Update markers
  useEffect(() => {
    const map = mapRef.current;
    const group = markersLayerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    if (pickerMode) {
      if (pickerLat !== undefined && pickerLng !== undefined) {
        const marker = L.marker([pickerLat, pickerLng], {
          icon: createPinIcon('#f59e0b')
        });
        marker.addTo(group);
        map.panTo([pickerLat, pickerLng]);
      }
      return;
    }

    const withLoc = records.filter((r) => r.location !== null);
    const bounds: [number, number][] = [];

    withLoc.forEach((rec) => {
      if (!rec.location) return;
      const color = rec.waterType === 'salt' ? '#0ea5e9' : '#10b981';
      const marker = L.marker([rec.location.lat, rec.location.lng], {
        icon: createPinIcon(color)
      });

      const popupEl = document.createElement('div');
      popupEl.className = 'map-popup';
      popupEl.innerHTML = `
        <img src="${rec.thumbnailDataUrl}" alt="${rec.species || '釣果'}" class="map-popup-img" />
        <div class="map-popup-body">
          <strong>${rec.species || '魚種未入力'}${rec.lengthCm ? ` (${rec.lengthCm}cm)` : ''}</strong>
          <div class="map-popup-sub">${new Date(rec.caughtAt).toLocaleDateString('ja-JP')} ${rec.weather ? `${rec.weather.weatherIcon} ${rec.weather.temperature ?? '-'}℃` : ''}</div>
          <button type="button" class="map-popup-btn">詳細を見る</button>
        </div>
      `;
      const btn = popupEl.querySelector('.map-popup-btn');
      if (btn && onSelectRecord) {
        btn.addEventListener('click', () => onSelectRecord(rec));
      }

      marker.bindPopup(popupEl, { maxWidth: 220 });
      marker.addTo(group);
      bounds.push([rec.location.lat, rec.location.lng]);
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    }
  }, [records, pickerMode, pickerLat, pickerLng]);

  return (
    <div className="map-wrapper" style={{ height }}>
      <div ref={containerRef} className="map-canvas" />
      <div className="map-layer-switcher">
        {(Object.keys(TILE_LAYERS) as TileStyle[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`map-layer-btn ${tileStyle === key ? 'active' : ''}`}
            onClick={() => setTileStyle(key)}
          >
            {TILE_LAYERS[key].name}
          </button>
        ))}
      </div>
    </div>
  );
};
