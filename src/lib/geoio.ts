import type { ComputedMissionPlan, LatLng, MissionConfig } from '../types/mission';

function cleanRing(coords: LatLng[]): LatLng[] {
  const valid = coords.filter(
    (c) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180
  );
  if (valid.length >= 2) {
    const first = valid[0];
    const last = valid[valid.length - 1];
    if (Math.abs(first.lat - last.lat) < 1e-8 && Math.abs(first.lng - last.lng) < 1e-8) {
      valid.pop();
    }
  }
  return valid;
}

function parseKmlCoordinates(raw: string): LatLng[] {
  const tokens = raw.trim().split(/\s+/);
  const points: LatLng[] = [];
  for (const tok of tokens) {
    const parts = tok.split(',');
    if (parts.length >= 2) {
      const lng = Number(parts[0]);
      const lat = Number(parts[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        points.push({ lat, lng });
      }
    }
  }
  return cleanRing(points);
}

function parseKml(content: string): LatLng[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(content, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('File KML tidak valid atau rusak.');
  }

  // Prefer Polygon -> outerBoundaryIs -> LinearRing -> coordinates
  const coordNodes = Array.from(doc.getElementsByTagName('coordinates'));
  for (const node of coordNodes) {
    const pts = parseKmlCoordinates(node.textContent ?? '');
    if (pts.length >= 3) {
      return pts;
    }
  }
  throw new Error('Tidak ditemukan poligon (minimal 3 titik) di dalam file KML.');
}

function extractRingFromGeoJsonGeometry(geom: unknown): LatLng[] | null {
  if (!geom || typeof geom !== 'object') return null;
  const g = geom as { type?: string; coordinates?: unknown; geometries?: unknown[] };

  if (g.type === 'Polygon' && Array.isArray(g.coordinates) && Array.isArray(g.coordinates[0])) {
    const ring = (g.coordinates[0] as unknown[])
      .filter((p): p is number[] => Array.isArray(p) && p.length >= 2)
      .map((p) => ({ lng: Number(p[0]), lat: Number(p[1]) }));
    const cleaned = cleanRing(ring);
    return cleaned.length >= 3 ? cleaned : null;
  }

  if (
    g.type === 'MultiPolygon' &&
    Array.isArray(g.coordinates) &&
    Array.isArray(g.coordinates[0]) &&
    Array.isArray((g.coordinates[0] as unknown[])[0])
  ) {
    const firstPoly = (g.coordinates[0] as unknown[])[0] as unknown[];
    const ring = firstPoly
      .filter((p): p is number[] => Array.isArray(p) && p.length >= 2)
      .map((p) => ({ lng: Number(p[0]), lat: Number(p[1]) }));
    const cleaned = cleanRing(ring);
    return cleaned.length >= 3 ? cleaned : null;
  }

  if (g.type === 'GeometryCollection' && Array.isArray(g.geometries)) {
    for (const child of g.geometries) {
      const found = extractRingFromGeoJsonGeometry(child);
      if (found) return found;
    }
  }

  return null;
}

function parseGeoJson(content: string): LatLng[] {
  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error('File GeoJSON tidak valid (format JSON rusak).');
  }

  if (!data || typeof data !== 'object') {
    throw new Error('Struktur GeoJSON tidak dikenali.');
  }

  const obj = data as {
    type?: string;
    geometry?: unknown;
    features?: { geometry?: unknown }[];
  };

  if (obj.type === 'FeatureCollection' && Array.isArray(obj.features)) {
    for (const f of obj.features) {
      const ring = extractRingFromGeoJsonGeometry(f?.geometry);
      if (ring) return ring;
    }
  } else if (obj.type === 'Feature') {
    const ring = extractRingFromGeoJsonGeometry(obj.geometry);
    if (ring) return ring;
  } else {
    const ring = extractRingFromGeoJsonGeometry(obj);
    if (ring) return ring;
  }

  throw new Error('Tidak ditemukan geometri Polygon di dalam file GeoJSON.');
}

export function parseAoiFile(filename: string, content: string): LatLng[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.kml') || content.trim().startsWith('<')) {
    return parseKml(content);
  }
  return parseGeoJson(content);
}

export function exportMissionGeoJson(
  polygon: LatLng[],
  homePoint: LatLng | null,
  plan: ComputedMissionPlan,
  config: MissionConfig
): string {
  const closedPoly = [...polygon, polygon[0]].map((p) => [p.lng, p.lat]);
  const features: unknown[] = [
    {
      type: 'Feature',
      properties: {
        role: 'aoi',
        name: config.missionName,
        areaHa: Number(plan.areaHa.toFixed(3)),
        altitudeM: config.altitudeM,
        gsdCmPerPx: Number(plan.metrics.gsdCmPerPx.toFixed(2)),
        frontOverlapPct: config.frontOverlapPct,
        sideOverlapPct: config.sideOverlapPct,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [closedPoly],
      },
    },
  ];

  if (homePoint) {
    features.push({
      type: 'Feature',
      properties: { role: 'home', name: 'Titik Home / Takeoff' },
      geometry: {
        type: 'Point',
        coordinates: [homePoint.lng, homePoint.lat],
      },
    });
  }

  for (const sub of plan.subMissions) {
    features.push({
      type: 'Feature',
      properties: {
        role: 'flight_path',
        id: sub.id,
        label: sub.label,
        batteryIndex: sub.batteryIndex,
        waypoints: sub.waypoints.length,
        estimatedPhotos: sub.estimatedPhotos,
        flightDistanceM: Math.round(sub.flightDistanceM),
        altitudeM: config.altitudeM,
      },
      geometry: {
        type: 'LineString',
        coordinates: sub.waypoints.map((w) => [w.lng, w.lat, w.altitudeM]),
      },
    });
  }

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      features,
    },
    null,
    2
  );
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// KML uses AABBGGRR color order
const KML_BATTERY_COLORS = ['fff8bd38', 'ff81b910', 'ff0b9ef5', 'ff5e3ff4'];

export function exportMissionKml(
  polygon: LatLng[],
  homePoint: LatLng | null,
  plan: ComputedMissionPlan,
  config: MissionConfig
): string {
  const closedPoly = [...polygon, polygon[0]]
    .map((p) => `${p.lng.toFixed(7)},${p.lat.toFixed(7)},0`)
    .join(' ');

  const styles = KML_BATTERY_COLORS.map(
    (col, idx) => `
    <Style id="bat${idx + 1}">
      <LineStyle><color>${col}</color><width>3</width></LineStyle>
    </Style>`
  ).join('');

  const missionPlacemarks = plan.subMissions
    .map((sub) => {
      const styleId = `bat${Math.min(sub.batteryIndex, KML_BATTERY_COLORS.length)}`;
      const coords = sub.waypoints
        .map((w) => `${w.lng.toFixed(7)},${w.lat.toFixed(7)},${w.altitudeM}`)
        .join(' ');
      return `
    <Placemark>
      <name>${escapeXml(sub.label)}</name>
      <description>${sub.waypoints.length} waypoint | ~${sub.estimatedPhotos} foto | ${Math.round(sub.flightDistanceM)} m | Tinggi ${config.altitudeM} m</description>
      <styleUrl>#${styleId}</styleUrl>
      <LineString>
        <extrude>0</extrude>
        <tessellate>1</tessellate>
        <altitudeMode>relativeToGround</altitudeMode>
        <coordinates>${coords}</coordinates>
      </LineString>
    </Placemark>`;
    })
    .join('');

  const homePlacemark = homePoint
    ? `
    <Placemark>
      <name>Titik Home / Takeoff</name>
      <Point>
        <coordinates>${homePoint.lng.toFixed(7)},${homePoint.lat.toFixed(7)},0</coordinates>
      </Point>
    </Placemark>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(config.missionName)}</name>
    <description>OrthoGrid Planner | Tinggi ${config.altitudeM}m | GSD ${plan.metrics.gsdCmPerPx.toFixed(2)} cm/px | Overlap ${config.frontOverlapPct}%/${config.sideOverlapPct}%</description>
    <Style id="aoiStyle">
      <LineStyle><color>ff00d4ff</color><width>2</width></LineStyle>
      <PolyStyle><color>3300d4ff</color></PolyStyle>
    </Style>${styles}
    <Placemark>
      <name>Area Pemetaan (AOI)</name>
      <styleUrl>#aoiStyle</styleUrl>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>${closedPoly}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>${homePlacemark}${missionPlacemarks}
  </Document>
</kml>
`;
}

export function exportMissionCsv(
  plan: ComputedMissionPlan,
  config: MissionConfig
): string {
  const header =
    'battery,sub_mission,waypoint_index,latitude,longitude,altitude_m,gimbal_pitch_deg,yaw_deg,speed_ms,action';
  const rows: string[] = [header];
  const speed = plan.metrics.effectiveSpeedMs.toFixed(1);

  for (const sub of plan.subMissions) {
    for (const wp of sub.waypoints) {
      rows.push(
        [
          sub.batteryIndex,
          `"${sub.label.replace(/"/g, '""')}"`,
          wp.index,
          wp.lat.toFixed(7),
          wp.lng.toFixed(7),
          config.altitudeM,
          wp.gimbalPitchDeg,
          wp.yawDeg.toFixed(1),
          speed,
          wp.action,
        ].join(',')
      );
    }
  }

  return rows.join('\r\n') + '\r\n';
}
