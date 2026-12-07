import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Check,
  Compass,
  Grid,
  Home,
  Layers,
  Pentagon,
  Search,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { ComputedMissionPlan, LatLng } from '../types/mission';

export type MapToolMode = 'edit' | 'draw' | 'home';
type BaseLayerId = 'hybrid' | 'satellite' | 'osm' | 'custom';

export const BATTERY_COLORS = [
  '#38bdf8', // Baterai 1 - Sky
  '#10b981', // Baterai 2 - Emerald
  '#f59e0b', // Baterai 3 - Amber
  '#f43f5e', // Baterai 4+ - Rose
];

export function getBatteryColor(batteryIndex: number): string {
  return BATTERY_COLORS[Math.min(batteryIndex - 1, BATTERY_COLORS.length - 1)] ?? '#38bdf8';
}

interface MapViewProps {
  polygon: LatLng[];
  homePoint: LatLng | null;
  plan: ComputedMissionPlan | null;
  selectedSubMissionId: string | null;
  toolMode: MapToolMode;
  showFootprints: boolean;
  customTileUrl: string;
  fitTrigger: number;
  onToolModeChange: (mode: MapToolMode) => void;
  onPolygonChange: (points: LatLng[]) => void;
  onHomePointChange: (pt: LatLng | null) => void;
  onToggleFootprints: () => void;
  onImportFile: (file: File) => void;
  onReset: () => void;
}

export function MapView({
  polygon,
  homePoint,
  plan,
  selectedSubMissionId,
  toolMode,
  showFootprints,
  customTileUrl,
  fitTrigger,
  onToolModeChange,
  onPolygonChange,
  onHomePointChange,
  onToggleFootprints,
  onImportFile,
  onReset,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const aoiLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);
  const missionLayerRef = useRef<L.LayerGroup | null>(null);
  const footprintLayerRef = useRef<L.LayerGroup | null>(null);
  const homeLayerRef = useRef<L.LayerGroup | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [baseLayer, setBaseLayer] = useState<BaseLayerId>('hybrid');
  const [draftPoints, setDraftPoints] = useState<LatLng[]>([]);
  const [hoverPoint, setHoverPoint] = useState<LatLng | null>(null);
  const [coordInput, setCoordInput] = useState('');
  const [coordError, setCoordError] = useState<string | null>(null);

  // Keep refs to latest callbacks/state for Leaflet event listeners
  const toolModeRef = useRef(toolMode);
  toolModeRef.current = toolMode;
  const draftPointsRef = useRef(draftPoints);
  draftPointsRef.current = draftPoints;
  const onPolygonChangeRef = useRef(onPolygonChange);
  onPolygonChangeRef.current = onPolygonChange;
  const onHomePointChangeRef = useRef(onHomePointChange);
  onHomePointChangeRef.current = onHomePointChange;
  const onToolModeChangeRef = useRef(onToolModeChange);
  onToolModeChangeRef.current = onToolModeChange;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-7.7956, 110.3695], // Yogyakarta default
      zoom: 16,
      zoomControl: false,
      doubleClickZoom: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(map);

    baseLayerGroupRef.current = L.layerGroup().addTo(map);
    footprintLayerRef.current = L.layerGroup().addTo(map);
    aoiLayerRef.current = L.layerGroup().addTo(map);
    missionLayerRef.current = L.layerGroup().addTo(map);
    homeLayerRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const pt: LatLng = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (toolModeRef.current === 'draw') {
        const current = draftPointsRef.current;
        // Close polygon if clicking close to the first point when >= 3 points
        if (current.length >= 3) {
          const firstPx = map.latLngToContainerPoint([current[0].lat, current[0].lng]);
          const clickPx = map.latLngToContainerPoint([pt.lat, pt.lng]);
          if (firstPx.distanceTo(clickPx) < 18) {
            onPolygonChangeRef.current(current);
            setDraftPoints([]);
            setHoverPoint(null);
            onToolModeChangeRef.current('edit');
            return;
          }
        }
        setDraftPoints((prev) => [...prev, pt]);
      } else if (toolModeRef.current === 'home') {
        onHomePointChangeRef.current(pt);
        onToolModeChangeRef.current('edit');
      }
    });

    map.on('dblclick', () => {
      if (toolModeRef.current === 'draw' && draftPointsRef.current.length >= 3) {
        onPolygonChangeRef.current(draftPointsRef.current);
        setDraftPoints([]);
        setHoverPoint(null);
        onToolModeChangeRef.current('edit');
      }
    });

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      if (toolModeRef.current === 'draw') {
        setHoverPoint({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Keyboard shortcuts during drawing (Escape cancel, Enter finish, Backspace undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (toolMode !== 'draw') return;
      if (e.key === 'Escape') {
        setDraftPoints([]);
        setHoverPoint(null);
        onToolModeChange('edit');
      } else if (e.key === 'Enter' && draftPoints.length >= 3) {
        onPolygonChange(draftPoints);
        setDraftPoints([]);
        setHoverPoint(null);
        onToolModeChange('edit');
      } else if ((e.key === 'Backspace' || (e.ctrlKey && e.key === 'z')) && draftPoints.length > 0) {
        if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
        e.preventDefault();
        setDraftPoints((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toolMode, draftPoints, onPolygonChange, onToolModeChange]);

  // Clear draft when leaving draw mode
  useEffect(() => {
    if (toolMode !== 'draw') {
      setDraftPoints([]);
      setHoverPoint(null);
    }
    if (mapRef.current) {
      mapRef.current.getContainer().style.cursor =
        toolMode === 'draw' || toolMode === 'home' ? 'crosshair' : '';
    }
  }, [toolMode]);

  // Switch base tile layer (with full official Esri/OSM attribution + optional custom XYZ URL)
  useEffect(() => {
    const group = baseLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const trimmedCustom = customTileUrl.trim();
    if (trimmedCustom && baseLayer === 'custom') {
      L.tileLayer(trimmedCustom, {
        maxZoom: 20,
        attribution: 'Custom XYZ Tile Provider',
      }).addTo(group);
      return;
    }

    if (baseLayer === 'osm') {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 20,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
      }).addTo(group);
    } else {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 20,
          maxNativeZoom: 19,
          attribution:
            'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
        }
      ).addTo(group);

      if (baseLayer === 'hybrid') {
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          {
            maxZoom: 20,
            maxNativeZoom: 19,
            opacity: 0.85,
          }
        ).addTo(group);
      }
    }
  }, [baseLayer, customTileUrl]);

  // Auto-switch to custom layer when user enters a valid custom XYZ template
  useEffect(() => {
    if (customTileUrl.trim().includes('{z}') && customTileUrl.trim().includes('{x}')) {
      setBaseLayer('custom');
    } else if (!customTileUrl.trim() && baseLayer === 'custom') {
      setBaseLayer('hybrid');
    }
  }, [customTileUrl, baseLayer]);

  // Render live draft polygon while drawing
  useEffect(() => {
    const group = draftLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (toolMode !== 'draw' || draftPoints.length === 0) return;

    const latlngs = draftPoints.map((p) => [p.lat, p.lng] as [number, number]);
    if (latlngs.length >= 2) {
      L.polyline(latlngs, {
        color: '#38bdf8',
        weight: 2.5,
      }).addTo(group);
    }
    if (hoverPoint) {
      const last = draftPoints[draftPoints.length - 1];
      L.polyline(
        [
          [last.lat, last.lng],
          [hoverPoint.lat, hoverPoint.lng],
        ],
        {
          color: '#38bdf8',
          weight: 2,
          dashArray: '6 6',
        }
      ).addTo(group);

      if (draftPoints.length >= 2) {
        L.polygon([...latlngs, [hoverPoint.lat, hoverPoint.lng]], {
          color: 'transparent',
          fillColor: '#38bdf8',
          fillOpacity: 0.14,
          interactive: false,
        }).addTo(group);
      }
    }

    draftPoints.forEach((pt, idx) => {
      L.circleMarker([pt.lat, pt.lng], {
        radius: idx === 0 && draftPoints.length >= 3 ? 7 : 5,
        color: '#ffffff',
        weight: 2,
        fillColor: idx === 0 ? '#10b981' : '#38bdf8',
        fillOpacity: 1,
        interactive: false,
      }).addTo(group);
    });
  }, [draftPoints, hoverPoint, toolMode]);

  // Render editable AOI polygon
  useEffect(() => {
    const group = aoiLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (polygon.length < 3) return;

    const coords = polygon.map((p) => [p.lat, p.lng] as [number, number]);
    L.polygon(coords, {
      color: '#38bdf8',
      weight: 2,
      fillColor: '#38bdf8',
      fillOpacity: 0.12,
      interactive: false,
    }).addTo(group);

    if (toolMode === 'edit') {
      // Draggable vertices
      polygon.forEach((pt, idx) => {
        const icon = L.divIcon({
          className: '',
          html: '<div class="atom-vertex-handle"></div>',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
        const marker = L.marker([pt.lat, pt.lng], {
          icon,
          draggable: true,
        }).addTo(group);

        marker.bindTooltip(
          polygon.length > 3
            ? `Titik ${idx + 1} · Geser untuk ubah, klik kanan hapus`
            : `Titik ${idx + 1} · Geser untuk ubah`,
          { direction: 'top', offset: [0, -8] }
        );

        marker.on('dragend', () => {
          const next = marker.getLatLng();
          const updated = polygon.map((p, i) =>
            i === idx ? { lat: next.lat, lng: next.lng } : p
          );
          onPolygonChange(updated);
        });

        marker.on('contextmenu', () => {
          if (polygon.length > 3) {
            onPolygonChange(polygon.filter((_, i) => i !== idx));
          }
        });
      });

      // Clickable midpoints to insert vertex
      polygon.forEach((pt, idx) => {
        const nextPt = polygon[(idx + 1) % polygon.length];
        const mid: LatLng = {
          lat: (pt.lat + nextPt.lat) / 2,
          lng: (pt.lng + nextPt.lng) / 2,
        };
        const icon = L.divIcon({
          className: '',
          html: '<div class="atom-midpoint-handle"></div>',
          iconSize: [10, 10],
          iconAnchor: [5, 5],
        });
        const midMarker = L.marker([mid.lat, mid.lng], { icon }).addTo(group);
        midMarker.bindTooltip('Klik untuk tambah sudut baru', {
          direction: 'top',
          offset: [0, -6],
        });
        midMarker.on('click', () => {
          const updated = [
            ...polygon.slice(0, idx + 1),
            mid,
            ...polygon.slice(idx + 1),
          ];
          onPolygonChange(updated);
        });
      });
    }
  }, [polygon, toolMode, onPolygonChange]);

  // Render Home marker
  useEffect(() => {
    const group = homeLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!homePoint) return;

    const icon = L.divIcon({
      className: '',
      html: '<div class="atom-home-marker">H</div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([homePoint.lat, homePoint.lng], {
      icon,
      draggable: toolMode === 'edit',
    }).addTo(group);

    marker.bindTooltip('Titik Home / Takeoff (geser untuk pindah)', {
      direction: 'top',
      offset: [0, -14],
    });

    marker.on('dragend', () => {
      const next = marker.getLatLng();
      onHomePointChange({ lat: next.lat, lng: next.lng });
    });
  }, [homePoint, toolMode, onHomePointChange]);

  // Render flight paths, transit lines & waypoints
  useEffect(() => {
    const group = missionLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!plan) return;

    // Dashed transit lines from Home Point to battery start/end
    if (homePoint) {
      plan.batteries.forEach((bat) => {
        const firstSub = bat.subMissions[0];
        const lastSub = bat.subMissions[bat.subMissions.length - 1];
        if (!firstSub || !lastSub) return;
        const startWp = firstSub.waypoints[0];
        const endWp = lastSub.waypoints[lastSub.waypoints.length - 1];
        const color = getBatteryColor(bat.batteryIndex);
        const isDimmed =
          selectedSubMissionId !== null &&
          !bat.subMissions.some((m) => m.id === selectedSubMissionId);

        L.polyline(
          [
            [homePoint.lat, homePoint.lng],
            [startWp.lat, startWp.lng],
          ],
          {
            color,
            weight: 1.5,
            dashArray: '5 6',
            opacity: isDimmed ? 0.25 : 0.7,
            interactive: false,
          }
        ).addTo(group);

        L.polyline(
          [
            [endWp.lat, endWp.lng],
            [homePoint.lat, homePoint.lng],
          ],
          {
            color,
            weight: 1.5,
            dashArray: '3 6',
            opacity: isDimmed ? 0.2 : 0.55,
            interactive: false,
          }
        ).addTo(group);
      });
    }

    plan.subMissions.forEach((sub) => {
      const color = getBatteryColor(sub.batteryIndex);
      const isSelected = selectedSubMissionId === sub.id;
      const isDimmed = selectedSubMissionId !== null && !isSelected;

      const coords = sub.waypoints.map((w) => [w.lat, w.lng] as [number, number]);
      L.polyline(coords, {
        color,
        weight: isSelected ? 4 : 2.5,
        opacity: isDimmed ? 0.25 : 0.95,
      })
        .bindTooltip(
          `${sub.label} · ${sub.waypoints.length} WP · ~${sub.estimatedPhotos} foto`,
          { sticky: true }
        )
        .addTo(group);

      // Render waypoint dots (decimate if dense photo_point mode unless selected)
      const step =
        sub.waypoints.length > 25 && !isSelected
          ? Math.ceil(sub.waypoints.length / 15)
          : 1;

      sub.waypoints.forEach((wp, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === sub.waypoints.length - 1;
        if (!isFirst && !isLast && idx % step !== 0) return;

        if (isFirst) {
          const startIcon = L.divIcon({
            className: '',
            html: `<div class="atom-wp-badge" style="background:${color}">B${sub.batteryIndex}·1</div>`,
            iconSize: [34, 18],
            iconAnchor: [17, 9],
          });
          L.marker([wp.lat, wp.lng], {
            icon: startIcon,
            opacity: isDimmed ? 0.35 : 1,
          })
            .bindTooltip(`Start ${sub.label} (WP 1, T: ${wp.altitudeM} m)`)
            .addTo(group);
        } else {
          L.circleMarker([wp.lat, wp.lng], {
            radius: isLast ? 4.5 : 3,
            color: '#0f172a',
            weight: 1.2,
            fillColor: isLast ? '#ffffff' : color,
            fillOpacity: isDimmed ? 0.25 : 0.95,
          })
            .bindTooltip(
              `${sub.label} · WP ${wp.index}${wp.action === 'PHOTO' ? ' (PHOTO)' : ''}`
            )
            .addTo(group);
        }
      });
    });
  }, [plan, homePoint, selectedSubMissionId]);

  // Render optional camera ground footprints
  useEffect(() => {
    const group = footprintLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showFootprints || !plan) return;

    plan.photoFootprints.forEach((fp) => {
      const color = getBatteryColor(fp.batteryIndex);
      L.polygon(
        fp.corners.map((c) => [c.lat, c.lng] as [number, number]),
        {
          color,
          weight: 1,
          opacity: 0.45,
          fillColor: color,
          fillOpacity: 0.08,
          interactive: false,
        }
      ).addTo(group);
    });
  }, [showFootprints, plan]);

  // Fit bounds when importing KML/GeoJSON
  useEffect(() => {
    if (fitTrigger === 0 || !mapRef.current || polygon.length < 3) return;
    const bounds = L.latLngBounds(
      polygon.map((p) => [p.lat, p.lng] as [number, number])
    );
    mapRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 18 });
  }, [fitTrigger, polygon]);

  const handleFinishDraft = () => {
    if (draftPoints.length >= 3) {
      onPolygonChange(draftPoints);
      setDraftPoints([]);
      setHoverPoint(null);
      onToolModeChange('edit');
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation || !mapRef.current) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapRef.current?.setView(
          [pos.coords.latitude, pos.coords.longitude],
          17,
          { animate: true }
        );
      },
      () => {
        setCoordError('Gagal membaca GPS browser.');
        setTimeout(() => setCoordError(null), 2500);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleJumpCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const match = coordInput
      .trim()
      .match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
    if (!match) {
      setCoordError('Format: lat, lng (contoh: -7.7956, 110.3695)');
      return;
    }
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setCoordError('Koordinat di luar jangkauan.');
      return;
    }
    setCoordError(null);
    mapRef.current?.setView([lat, lng], 17, { animate: true });
  };

  const cycleBaseLayer = () => {
    const hasCustom = customTileUrl.trim().includes('{z}');
    setBaseLayer((prev) => {
      if (prev === 'hybrid') return 'satellite';
      if (prev === 'satellite') return 'osm';
      if (prev === 'osm' && hasCustom) return 'custom';
      return 'hybrid';
    });
  };

  const baseLayerLabel =
    baseLayer === 'custom'
      ? 'Kustom XYZ'
      : baseLayer === 'hybrid'
        ? 'Hybrid'
        : baseLayer === 'satellite'
          ? 'Satelit'
          : 'Peta OSM';

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top Floating Map Toolbar */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-[500] flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/90 bg-slate-900/90 p-1.5 shadow-xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              if (toolMode === 'draw') {
                onToolModeChange('edit');
              } else {
                setDraftPoints([]);
                onToolModeChange('draw');
              }
            }}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              toolMode === 'draw'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Pentagon className="h-3.5 w-3.5" />
            <span>{toolMode === 'draw' ? 'Sedang Gambar...' : 'Gambar Area'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToolModeChange(toolMode === 'home' ? 'edit' : 'home')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              toolMode === 'home'
                ? 'bg-amber-400 text-slate-950 shadow-sm'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
            title="Klik di peta untuk menentukan titik Takeoff / Home"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Titik Home</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
            title="Impor poligon batas area dari file KML atau GeoJSON"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Impor KML/GeoJSON</span>
            <span className="sm:hidden">Impor</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".kml,.geojson,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportFile(f);
              e.target.value = '';
            }}
          />

          <div className="mx-0.5 h-5 w-px bg-slate-700" />

          <button
            type="button"
            onClick={onToggleFootprints}
            disabled={!plan}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
              showFootprints && plan
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
            title="Tampilkan kotak cakupan foto untuk verifikasi overlap"
          >
            <Grid className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Footprint</span>
          </button>

          <button
            type="button"
            onClick={cycleBaseLayer}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
            title="Ganti layer peta"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{baseLayerLabel}</span>
          </button>

          <button
            type="button"
            onClick={handleLocateMe}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
            title="Ke lokasi GPS saat ini"
          >
            <Compass className="h-3.5 w-3.5" />
          </button>

          {(polygon.length > 0 || homePoint) && (
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-950/60"
              title="Hapus area & mulai ulang"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Quick Coordinate Jump Box */}
        <form
          onSubmit={handleJumpCoords}
          className="pointer-events-auto hidden items-center gap-1 rounded-xl border border-slate-700/90 bg-slate-900/90 px-2.5 py-1.5 shadow-xl backdrop-blur-md lg:flex"
        >
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={coordInput}
            onChange={(e) => {
              setCoordInput(e.target.value);
              if (coordError) setCoordError(null);
            }}
            placeholder="Loncat koordinat: -7.795, 110.369"
            className="w-52 bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
          />
        </form>
      </div>

      {/* Contextual Drawing / Home Placement Helper Banner */}
      {toolMode === 'draw' && (
        <div className="pointer-events-auto absolute bottom-8 left-1/2 z-[500] flex -translate-x-1/2 items-center gap-2 rounded-full border border-sky-500/50 bg-slate-900/95 px-4 py-2 text-xs text-slate-100 shadow-2xl backdrop-blur-md">
          <span>
            {draftPoints.length < 3
              ? `Klik di peta untuk menaruh titik batas area (${draftPoints.length}/3 minimal)`
              : `${draftPoints.length} titik — klik titik hijau pertama atau tekan Selesai`}
          </span>
          {draftPoints.length > 0 && (
            <button
              type="button"
              onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
              className="flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
            >
              <Undo2 className="h-3 w-3" />
              Undo
            </button>
          )}
          {draftPoints.length >= 3 && (
            <button
              type="button"
              onClick={handleFinishDraft}
              className="flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1 font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Check className="h-3.5 w-3.5" />
              Selesai
            </button>
          )}
        </div>
      )}

      {toolMode === 'home' && (
        <div className="pointer-events-none absolute bottom-8 left-1/2 z-[500] -translate-x-1/2 rounded-full border border-amber-400/50 bg-slate-900/95 px-4 py-2 text-xs text-amber-200 shadow-2xl backdrop-blur-md">
          Klik di peta untuk menetapkan lokasi Takeoff / Home Point
        </div>
      )}

      {polygon.length === 0 && toolMode === 'edit' && (
        <div className="pointer-events-none absolute bottom-8 left-1/2 z-[500] -translate-x-1/2 rounded-full border border-slate-700 bg-slate-900/90 px-4 py-2 text-xs text-slate-300 shadow-xl backdrop-blur-md">
          Klik <strong className="text-sky-400">Gambar Area</strong> atau{' '}
          <strong className="text-sky-400">Impor KML/GeoJSON</strong> untuk mulai membuat grid orthophoto
        </div>
      )}

      {coordError && (
        <div className="pointer-events-none absolute top-16 right-3 z-[500] rounded-lg border border-rose-500/40 bg-rose-950/90 px-3 py-1.5 text-xs text-rose-200 shadow-lg">
          {coordError}
        </div>
      )}
    </div>
  );
}
