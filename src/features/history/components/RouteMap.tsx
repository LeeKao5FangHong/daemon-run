import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';

import { AlertIcon } from '@/components/icons/AlertIcon';
import { useErrorSfx } from '@/hooks/useErrorSfx';
import { zhTW } from '@/locales/zh-TW';

import type { RoutePoint } from '../types';

type RouteMapProps = {
  route: RoutePoint[];
};

// 簡約淡灰底圖（Esri Light Gray Canvas：只留主要道路與水域，無店家與文字標註），需標示出處；
// 大量使用前要確認授權，或改用自己的圖磚來源
const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Tiles © Esri';
const LINE_COLOR = '#0a3f77';
const END_COLOR = '#ebff76';

// 路線地圖（FR-DTL-06）：深藍路線，起點白圈、終點黃綠圈。只顯示，不能拖動或縮放
export function RouteMap({ route }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useErrorSfx(failed ? zhTW.detail.routeMapFailed : undefined);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || route.length === 0) return undefined;

    const points = route.map(({ lat, lng }) => L.latLng(lat, lng));
    const map = L.map(container, {
      // 出處標示自己畫在外框上（下方），列印裁切地圖時才不會被裁掉
      attributionControl: false,
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
      // 列印時視窗寬度會改變，地圖若跟著重排、淡入新圖磚，印出來會是空的
      trackResize: false,
      fadeAnimation: false,
    });
    // 有圖磚載入成功就視為地圖可用；圖層載完仍一張都沒成功才顯示失敗
    let loaded = 0;
    let errored = 0;
    const tiles = L.tileLayer(TILE_URL, {
      maxNativeZoom: 16,
      maxZoom: 19,
    });
    tiles.on('tileload', () => {
      loaded += 1;
      setFailed(false);
    });
    tiles.on('tileerror', () => {
      errored += 1;
    });
    tiles.on('load', () => {
      if (loaded === 0 && errored > 0) setFailed(true);
    });
    tiles.addTo(map);
    const line = L.polyline(points, { color: LINE_COLOR, weight: 4, lineJoin: 'round' }).addTo(map);
    L.circleMarker(points[0], {
      radius: 6,
      color: LINE_COLOR,
      weight: 2,
      fillColor: '#ffffff',
      fillOpacity: 1,
    }).addTo(map);
    L.circleMarker(points[points.length - 1], {
      radius: 7,
      color: LINE_COLOR,
      weight: 2,
      fillColor: END_COLOR,
      fillOpacity: 1,
    }).addTo(map);
    // 左右多留一些：列印時地圖欄位較窄，兩側會裁掉
    map.fitBounds(line.getBounds(), { padding: [64, 24] });

    // 列印時欄寬和畫面不同，地圖來不及重載圖磚；維持畫面上的寬度並置中裁切
    const keepScreenWidth = () => {
      const width = container.offsetWidth;
      container.style.width = `${width}px`;
      container.style.marginLeft = `calc(50% - ${width / 2}px)`;
    };
    const restoreWidth = () => {
      container.style.width = '';
      container.style.marginLeft = '';
    };
    // 畫面上縮放視窗時仍要重排；列印造成的寬度改變不理會
    const resize = () => {
      if (!window.matchMedia?.('print').matches) map.invalidateSize();
    };
    window.addEventListener('resize', resize);
    window.addEventListener('beforeprint', keepScreenWidth);
    window.addEventListener('afterprint', restoreWidth);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('beforeprint', keepScreenWidth);
      window.removeEventListener('afterprint', restoreWidth);
      map.remove();
    };
  }, [route]);

  return (
    <section
      aria-label={zhTW.detail.routeMap}
      className="relative isolate h-44 w-full overflow-hidden rounded-card border-2 border-primary bg-sky/30"
    >
      <div ref={containerRef} className="size-full" />
      <p className="absolute right-0 bottom-0 z-[900] bg-surface/80 px-1.5 text-micro">
        {ATTRIBUTION}
      </p>
      {failed && (
        <div
          role="alert"
          className="absolute inset-0 z-[1000] flex flex-col items-center justify-center gap-1 bg-surface text-primary"
        >
          <AlertIcon className="size-8" />
          <p className="text-small font-bold">{zhTW.detail.routeMapFailed}</p>
        </div>
      )}
    </section>
  );
}
