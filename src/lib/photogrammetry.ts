import type {
  BatterySummary,
  CameraResolution,
  CameraSpecs,
  ComputedMissionPlan,
  LatLng,
  MissionConfig,
  MissionWaypoint,
  OrthoPresetId,
  PhotoFootprint,
  PhotogrammetryMetrics,
  SubMission,
} from '../types/mission';

// Official Potensic Atom 2 Camera Profile
// 1/2" Sony CMOS (6.4 x 4.8 mm, 4:3), Diagonal FOV 79.4 deg (~26mm eq.)
const SENSOR_WIDTH_MM = 6.4;
const SENSOR_HEIGHT_MM = 4.8;
const SENSOR_DIAGONAL_MM = Math.hypot(SENSOR_WIDTH_MM, SENSOR_HEIGHT_MM); // 8.0 mm
const DIAGONAL_FOV_DEG = 79.4;
const FOCAL_LENGTH_MM =
  SENSOR_DIAGONAL_MM / (2 * Math.tan(((DIAGONAL_FOV_DEG / 2) * Math.PI) / 180)); // ~4.8174 mm

export const ATOM2_MAX_MAPPING_SPEED_MS = 8.0; // Safe mapping speed for crisp orthophoto on Atom 2
export const ATOM2_MIN_SPEED_MS = 1.0;
const CLIMB_RATE_MS = 3.0;
const DESCENT_RATE_MS = 2.5;
const TRANSIT_SPEED_MS = 7.0;
const TURN_OVERHEAD_SEC = 2.5;
const SUBMISSION_SWITCH_OVERHEAD_SEC = 15; // Brief pause to load next <=30 WP sub-mission in Potensic Eve

export interface OrthoPreset {
  id: Exclude<OrthoPresetId, 'custom'>;
  name: string;
  description: string;
  altitudeM: number;
  frontOverlapPct: number;
  sideOverlapPct: number;
  marginM: number;
}

export const ORTHO_PRESETS: OrthoPreset[] = [
  {
    id: 'open',
    name: 'Lahan Terbuka',
    description: 'Sawah, jalan, lahan datar — hemat baterai',
    altitudeM: 80,
    frontOverlapPct: 75,
    sideOverlapPct: 70,
    marginM: 15,
  },
  {
    id: 'building',
    name: 'Bangunan',
    description: 'Permukiman & konstruksi — cegah distorsi atap',
    altitudeM: 60,
    frontOverlapPct: 80,
    sideOverlapPct: 75,
    marginM: 20,
  },
  {
    id: 'vegetation',
    name: 'Vegetasi',
    description: 'Kebun & pepohonan rapat — tie-point lebih aman',
    altitudeM: 100,
    frontOverlapPct: 85,
    sideOverlapPct: 80,
    marginM: 25,
  },
];

export const DEFAULT_MISSION_CONFIG: MissionConfig = {
  missionName: 'Misi Orthophoto',
  preset: 'building',
  captureMode: 'interval',
  resolution: '12MP',
  altitudeM: 60,
  frontOverlapPct: 80,
  sideOverlapPct: 75,
  marginM: 20,
  photoIntervalSec: 2,
  manualSpeedMs: 4.5,
  autoAngle: true,
  flightAngleDeg: 0,
  batteryMinutes: 20,
  comboBatteryCount: 3,
  maxWaypointsPerMission: 30,
  finishAction: 'BACK',
  customTileUrl: '',
};

export function getAtom2CameraSpecs(resolution: CameraResolution): CameraSpecs {
  const is48 = resolution === '48MP';
  return {
    sensorWidthMm: SENSOR_WIDTH_MM,
    sensorHeightMm: SENSOR_HEIGHT_MM,
    diagonalFovDeg: DIAGONAL_FOV_DEG,
    focalLengthMm: FOCAL_LENGTH_MM,
    equivFocalLengthMm: 26,
    imageWidthPx: is48 ? 8000 : 4000,
    imageHeightPx: is48 ? 6000 : 3000,
  };
}

export function computePhotogrammetryMetrics(
  config: MissionConfig
): PhotogrammetryMetrics {
  const cam = getAtom2CameraSpecs(config.resolution);
  const footprintWidthM = (config.altitudeM * cam.sensorWidthMm) / cam.focalLengthMm;
  const footprintHeightM = (config.altitudeM * cam.sensorHeightMm) / cam.focalLengthMm;
  const gsdCmPerPx = (footprintWidthM * 100) / cam.imageWidthPx;

  const lineSpacingM = Math.max(
    1,
    footprintWidthM * (1 - config.sideOverlapPct / 100)
  );
  const photoSpacingM = Math.max(
    1,
    footprintHeightM * (1 - config.frontOverlapPct / 100)
  );

  const rawIntervalSpeed = photoSpacingM / Math.max(1, config.photoIntervalSec);
  const maxSafeIntervalSpeedMs = Math.min(ATOM2_MAX_MAPPING_SPEED_MS, rawIntervalSpeed);

  let effectiveSpeedMs: number;
  let speedWarning: string | null = null;

  if (config.captureMode === 'interval') {
    if (rawIntervalSpeed > ATOM2_MAX_MAPPING_SPEED_MS) {
      effectiveSpeedMs = ATOM2_MAX_MAPPING_SPEED_MS;
      speedWarning = `Kecepatan dibatasi ${ATOM2_MAX_MAPPING_SPEED_MS.toFixed(1)} m/s agar foto tetap tajam (overlap depan otomatis lebih rapat dari target).`;
    } else if (rawIntervalSpeed < ATOM2_MIN_SPEED_MS) {
      effectiveSpeedMs = ATOM2_MIN_SPEED_MS;
      speedWarning = `Jarak foto terlalu rapat untuk interval ${config.photoIntervalSec}d — naikkan tinggi terbang atau turunkan front overlap.`;
    } else {
      effectiveSpeedMs = Math.round(rawIntervalSpeed * 10) / 10;
    }
  } else {
    effectiveSpeedMs = Math.min(
      ATOM2_MAX_MAPPING_SPEED_MS,
      Math.max(ATOM2_MIN_SPEED_MS, config.manualSpeedMs)
    );
  }

  return {
    footprintWidthM,
    footprintHeightM,
    gsdCmPerPx,
    lineSpacingM,
    photoSpacingM,
    effectiveSpeedMs,
    maxSafeIntervalSpeedMs,
    speedWarning,
  };
}

// Local tangent plane (ENU) projection centered at reference point
interface Point2D {
  x: number; // East (m)
  y: number; // North (m)
}

interface LocalProjection {
  origin: LatLng;
  mPerDegLat: number;
  mPerDegLng: number;
}

function createProjection(points: LatLng[]): LocalProjection {
  const lat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const lng = points.reduce((s, p) => s + p.lng, 0) / points.length;
  const phi = (lat * Math.PI) / 180;
  const mPerDegLat =
    111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
  const mPerDegLng =
    111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi);
  return { origin: { lat, lng }, mPerDegLat, mPerDegLng };
}

function toLocal(proj: LocalProjection, p: LatLng): Point2D {
  return {
    x: (p.lng - proj.origin.lng) * proj.mPerDegLng,
    y: (p.lat - proj.origin.lat) * proj.mPerDegLat,
  };
}

function toLatLng(proj: LocalProjection, pt: Point2D): LatLng {
  return {
    lat: proj.origin.lat + pt.y / proj.mPerDegLat,
    lng: proj.origin.lng + pt.x / proj.mPerDegLng,
  };
}

function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function distanceMeters(a: LatLng, b: LatLng): number {
  const proj = createProjection([a, b]);
  return dist2D(toLocal(proj, a), toLocal(proj, b));
}

function computePolygonAreaSqM(pts: Point2D[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    sum += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(sum) / 2;
}

// Rotate point by theta radians around origin
// Flight lines run parallel to rotated X axis; scanlines are spaced along rotated Y axis
function rotate(pt: Point2D, rad: number): Point2D {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: pt.x * c - pt.y * s,
    y: pt.x * s + pt.y * c,
  };
}

// Compute bearing (0 = North, 90 = East, clockwise) from a to b in ENU
function bearingDeg(a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return (deg + 360) % 360;
}

interface FlightSegment {
  start: Point2D;
  end: Point2D;
  lineIndex: number;
}

function buildGridSegments(
  polyLocal: Point2D[],
  angleDeg: number,
  lineSpacingM: number,
  marginM: number
): FlightSegment[] {
  // angleDeg is flight line bearing clockwise from North (0 = N-S, 90 = E-W)
  // Direction vector along flight line in ENU: (sin(a), cos(a))
  // We want to rotate ENU so flight direction aligns with +X:
  // If we rotate by (angleDeg - 90) degrees counter-clockwise? Let's derive cleanly:
  // For angleDeg = 90 (East), flight dir = (1, 0), rotation = 0.
  // For angleDeg = 0 (North), flight dir = (0, 1), rotate by -90 deg -> (1, 0).
  const rotRad = ((angleDeg - 90) * Math.PI) / 180;
  const rotated = polyLocal.map((p) => rotate(p, rotRad));

  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of rotated) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  // Expand cross-track bounds slightly by marginM (capped so small margins still add edge coverage)
  const crossMinY = minY - marginM * 0.5;
  const crossMaxY = maxY + marginM * 0.5;
  const spanY = crossMaxY - crossMinY;
  const count = Math.max(1, Math.ceil(spanY / lineSpacingM));
  const centeredStartY =
    (crossMinY + crossMaxY) / 2 - ((count - 1) * lineSpacingM) / 2;

  const rawLines: { y: number; xMin: number; xMax: number }[] = [];

  for (let i = 0; i < count; i++) {
    const y = centeredStartY + i * lineSpacingM;
    // Clamp probe Y into polygon interior slightly if outside due to cross-track margin
    const probeY = Math.min(maxY - 0.01, Math.max(minY + 0.01, y));
    const intersections: number[] = [];

    for (let e = 0; e < rotated.length; e++) {
      const p1 = rotated[e];
      const p2 = rotated[(e + 1) % rotated.length];
      if ((p1.y <= probeY && p2.y > probeY) || (p2.y <= probeY && p1.y > probeY)) {
        const t = (probeY - p1.y) / (p2.y - p1.y);
        intersections.push(p1.x + t * (p2.x - p1.x));
      }
    }

    if (intersections.length >= 2) {
      intersections.sort((a, b) => a - b);
      // Merge outer envelope per line for continuous orthophoto coverage
      const xMin = intersections[0] - marginM;
      const xMax = intersections[intersections.length - 1] + marginM;
      rawLines.push({ y, xMin, xMax });
    }
  }

  // Rotate back to ENU and alternate direction (boustrophedon / lawnmower)
  const segments: FlightSegment[] = [];
  rawLines.forEach((line, idx) => {
    const forward = idx % 2 === 0;
    const pStartRot = { x: forward ? line.xMin : line.xMax, y: line.y };
    const pEndRot = { x: forward ? line.xMax : line.xMin, y: line.y };
    segments.push({
      start: rotate(pStartRot, -rotRad),
      end: rotate(pEndRot, -rotRad),
      lineIndex: idx,
    });
  });

  return segments;
}

function findOptimalAngleDeg(
  polyLocal: Point2D[],
  lineSpacingM: number,
  marginM: number
): number {
  const candidates = new Set<number>();
  // Include all polygon edge bearings
  for (let i = 0; i < polyLocal.length; i++) {
    const b = bearingDeg(polyLocal[i], polyLocal[(i + 1) % polyLocal.length]);
    candidates.add(Math.round(b % 180));
  }
  // Plus every 5 degrees
  for (let a = 0; a < 180; a += 5) {
    candidates.add(a);
  }

  let bestAngle = 0;
  let bestScore = Infinity;

  for (const angle of candidates) {
    const segs = buildGridSegments(polyLocal, angle, lineSpacingM, marginM);
    if (segs.length === 0) continue;
    let totalDist = 0;
    for (let i = 0; i < segs.length; i++) {
      totalDist += dist2D(segs[i].start, segs[i].end);
      if (i > 0) {
        totalDist += dist2D(segs[i - 1].end, segs[i].start);
      }
    }
    // Score minimizes turns heavily (fewer waypoints + less turn time) and total distance
    const score = segs.length * 40 + totalDist;
    if (score < bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }

  return bestAngle;
}

interface RawNode {
  pt: Point2D;
  action: 'NONE' | 'PHOTO';
  lineIndex: number;
  yawDeg: number;
}

function generatePhotoFootprint(
  proj: LocalProjection,
  center: Point2D,
  yawDeg: number,
  footprintWidthM: number,
  footprintHeightM: number,
  batteryIndex: number
): PhotoFootprint {
  // Forward unit vector along yawDeg (0 = North, 90 = East)
  const rad = (yawDeg * Math.PI) / 180;
  const fx = Math.sin(rad);
  const fy = Math.cos(rad);
  // Right unit vector perpendicular to flight direction
  const rx = Math.cos(rad);
  const ry = -Math.sin(rad);

  const hw = footprintWidthM / 2;
  const hh = footprintHeightM / 2;

  const c1: Point2D = { x: center.x - rx * hw + fx * hh, y: center.y - ry * hw + fy * hh };
  const c2: Point2D = { x: center.x + rx * hw + fx * hh, y: center.y + ry * hw + fy * hh };
  const c3: Point2D = { x: center.x + rx * hw - fx * hh, y: center.y + ry * hw - fy * hh };
  const c4: Point2D = { x: center.x - rx * hw - fx * hh, y: center.y - ry * hw - fy * hh };

  return {
    center: toLatLng(proj, center),
    corners: [
      toLatLng(proj, c1),
      toLatLng(proj, c2),
      toLatLng(proj, c3),
      toLatLng(proj, c4),
    ],
    batteryIndex,
  };
}

export function computeMissionPlan(
  polygon: LatLng[],
  homePoint: LatLng | null,
  config: MissionConfig
): ComputedMissionPlan | null {
  if (polygon.length < 3) return null;

  const proj = createProjection(polygon);
  const polyLocal = polygon.map((p) => toLocal(proj, p));
  const areaSqM = computePolygonAreaSqM(polyLocal);
  if (areaSqM < 10) return null;

  const metrics = computePhotogrammetryMetrics(config);
  const resolvedAngleDeg = config.autoAngle
    ? findOptimalAngleDeg(polyLocal, metrics.lineSpacingM, config.marginM)
    : ((config.flightAngleDeg % 180) + 180) % 180;

  let segments = buildGridSegments(
    polyLocal,
    resolvedAngleDeg,
    metrics.lineSpacingM,
    config.marginM
  );
  if (segments.length === 0) return null;

  // If homePoint is set, orient start of grid closest to Home for minimum transit
  const homeLocal = homePoint ? toLocal(proj, homePoint) : segments[0].start;
  const distFirst = dist2D(homeLocal, segments[0].start);
  const distLast = dist2D(homeLocal, segments[segments.length - 1].end);
  if (distLast < distFirst) {
    segments = segments
      .slice()
      .reverse()
      .map((s, idx) => ({ start: s.end, end: s.start, lineIndex: idx }));
  }

  // Build sequential nodes based on capture mode
  const rawNodes: RawNode[] = [];
  const rawPhotoCenters: { pt: Point2D; yawDeg: number; nodeIndex: number }[] = [];

  for (const seg of segments) {
    const segLen = dist2D(seg.start, seg.end);
    const yaw = Math.round(bearingDeg(seg.start, seg.end) * 10) / 10;

    if (config.captureMode === 'interval') {
      const startIdx = rawNodes.length;
      rawNodes.push({ pt: seg.start, action: 'NONE', lineIndex: seg.lineIndex, yawDeg: yaw });
      rawNodes.push({ pt: seg.end, action: 'NONE', lineIndex: seg.lineIndex, yawDeg: yaw });

      // Generate photo preview centers spaced by photoSpacingM along the segment
      const steps = Math.max(1, Math.floor(segLen / metrics.photoSpacingM));
      for (let k = 0; k <= steps; k++) {
        const t = steps === 0 ? 0.5 : k / steps;
        rawPhotoCenters.push({
          pt: {
            x: seg.start.x + (seg.end.x - seg.start.x) * t,
            y: seg.start.y + (seg.end.y - seg.start.y) * t,
          },
          yawDeg: yaw,
          nodeIndex: startIdx,
        });
      }
    } else {
      // Mode Titik Foto: place PHOTO waypoint every photoSpacingM along each line
      const steps = Math.max(1, Math.ceil(segLen / metrics.photoSpacingM));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const pt = {
          x: seg.start.x + (seg.end.x - seg.start.x) * t,
          y: seg.start.y + (seg.end.y - seg.start.y) * t,
        };
        const nodeIdx = rawNodes.length;
        rawNodes.push({
          pt,
          action: 'PHOTO',
          lineIndex: seg.lineIndex,
          yawDeg: yaw,
        });
        rawPhotoCenters.push({ pt, yawDeg: yaw, nodeIndex: nodeIdx });
      }
    }
  }

  // Split into SubMissions & Batteries respecting:
  // 1) maxWaypointsPerMission (default 30 for Potensic Eve)
  // 2) batteryMinutes (default 20 min effective per battery including climb, transit, flight, return, descent)
  const maxWp = Math.max(4, Math.min(99, config.maxWaypointsPerMission));
  const maxBatterySec = Math.max(5, config.batteryMinutes) * 60;
  const climbDescentSec =
    config.altitudeM / CLIMB_RATE_MS + config.altitudeM / DESCENT_RATE_MS;

  const subMissions: SubMission[] = [];
  const batteries: BatterySummary[] = [];
  const nodeToBattery = new Map<number, number>();

  let currentBatteryIndex = 1;
  let batterySubMissions: SubMission[] = [];
  let batteryFlightSec = 0; // grid flight + turns + sub-mission switches so far on current battery
  let batteryStartPt: Point2D | null = null;
  let batteryEndPt: Point2D | null = null;

  let currentChunkIndices: number[] = [];
  let chunkFlightDistM = 0;
  let chunkFlightSec = 0;

  const flushChunk = (startNewBatteryAfter: boolean) => {
    if (currentChunkIndices.length === 0) return;

    const firstNode = rawNodes[currentChunkIndices[0]];
    const lastNode = rawNodes[currentChunkIndices[currentChunkIndices.length - 1]];

    if (!batteryStartPt) batteryStartPt = firstNode.pt;
    batteryEndPt = lastNode.pt;

    const subIdxInBat = batterySubMissions.length + 1;
    const waypoints: MissionWaypoint[] = currentChunkIndices.map((ni, idx) => {
      const n = rawNodes[ni];
      nodeToBattery.set(ni, currentBatteryIndex);
      const ll = toLatLng(proj, n.pt);
      return {
        index: idx + 1,
        lat: Number(ll.lat.toFixed(7)),
        lng: Number(ll.lng.toFixed(7)),
        altitudeM: config.altitudeM,
        gimbalPitchDeg: -90,
        action: n.action,
        yawDeg: n.yawDeg,
        lineIndex: n.lineIndex,
      };
    });

    const estPhotos =
      config.captureMode === 'photo_point'
        ? waypoints.filter((w) => w.action === 'PHOTO').length
        : Math.max(
            1,
            Math.round(chunkFlightDistM / metrics.photoSpacingM) + 1
          );

    const subMission: SubMission = {
      id: `bat-${currentBatteryIndex}-sub-${subIdxInBat}`,
      label: `Baterai ${currentBatteryIndex} · Misi ${subIdxInBat}`,
      batteryIndex: currentBatteryIndex,
      subIndexInBattery: subIdxInBat,
      waypoints,
      flightDistanceM: chunkFlightDistM,
      transitToStartM: dist2D(homeLocal, firstNode.pt),
      transitToHomeM: dist2D(lastNode.pt, homeLocal),
      estimatedDurationSec: chunkFlightSec,
      estimatedPhotos: estPhotos,
    };

    subMissions.push(subMission);
    batterySubMissions.push(subMission);
    batteryFlightSec +=
      chunkFlightSec + (batterySubMissions.length > 1 ? SUBMISSION_SWITCH_OVERHEAD_SEC : 0);

    currentChunkIndices = [];
    chunkFlightDistM = 0;
    chunkFlightSec = 0;

    if (startNewBatteryAfter) {
      finalizeBattery();
    }
  };

  const finalizeBattery = () => {
    if (batterySubMissions.length === 0 || !batteryStartPt || !batteryEndPt) return;
    const transitOutM = dist2D(homeLocal, batteryStartPt);
    const transitBackM = dist2D(batteryEndPt, homeLocal);
    const transitSec = (transitOutM + transitBackM) / TRANSIT_SPEED_MS;
    const totalDurationSec = climbDescentSec + transitSec + batteryFlightSec;
    const totalFlightDistanceM = batterySubMissions.reduce(
      (s, m) => s + m.flightDistanceM,
      0
    );
    const totalWaypoints = batterySubMissions.reduce(
      (s, m) => s + m.waypoints.length,
      0
    );
    const totalPhotos = batterySubMissions.reduce(
      (s, m) => s + m.estimatedPhotos,
      0
    );

    batteries.push({
      batteryIndex: currentBatteryIndex,
      subMissions: batterySubMissions,
      totalWaypoints,
      totalPhotos,
      totalFlightDistanceM,
      totalTransitDistanceM: transitOutM + transitBackM,
      totalDurationSec,
      utilizationPct: Math.min(100, Math.round((totalDurationSec / maxBatterySec) * 100)),
    });

    currentBatteryIndex++;
    batterySubMissions = [];
    batteryFlightSec = 0;
    batteryStartPt = null;
    batteryEndPt = null;
  };

  for (let i = 0; i < rawNodes.length; i++) {
    const node = rawNodes[i];

    if (currentChunkIndices.length === 0) {
      currentChunkIndices.push(i);
      continue;
    }

    const prevIdx = currentChunkIndices[currentChunkIndices.length - 1];
    const prevNode = rawNodes[prevIdx];
    const stepDist = dist2D(prevNode.pt, node.pt);
    const isTurn = prevNode.lineIndex !== node.lineIndex;
    const stepSec =
      stepDist / metrics.effectiveSpeedMs + (isTurn ? TURN_OVERHEAD_SEC : 0);

    const prospectiveWpCount = currentChunkIndices.length + 1;
    const candidateStartPt = batteryStartPt ?? rawNodes[currentChunkIndices[0]].pt;
    const prospectiveBatterySec =
      climbDescentSec +
      (dist2D(homeLocal, candidateStartPt) + dist2D(node.pt, homeLocal)) /
        TRANSIT_SPEED_MS +
      batteryFlightSec +
      chunkFlightSec +
      stepSec +
      (batterySubMissions.length > 0 ? SUBMISSION_SWITCH_OVERHEAD_SEC : 0);

    if (prospectiveBatterySec > maxBatterySec && currentChunkIndices.length >= 2) {
      // Current battery is full -> flush chunk and start new battery.
      // If we split mid-line (same lineIndex), resume from prevIdx so no flight line segment is skipped!
      flushChunk(true);
      if (prevNode.lineIndex === node.lineIndex) {
        currentChunkIndices.push(prevIdx, i);
        chunkFlightDistM += stepDist;
        chunkFlightSec += stepSec;
      } else {
        currentChunkIndices.push(i);
      }
      continue;
    }

    if (prospectiveWpCount > maxWp) {
      // Sub-mission hit Potensic Eve waypoint cap -> flush sub-mission, stay on SAME battery if time allows.
      // If splitting mid-line, carry over prevIdx so the orthophoto strip remains continuous with zero gap!
      flushChunk(false);
      if (prevNode.lineIndex === node.lineIndex) {
        currentChunkIndices.push(prevIdx, i);
        chunkFlightDistM += stepDist;
        chunkFlightSec += stepSec;
      } else {
        currentChunkIndices.push(i);
      }
      continue;
    }

    currentChunkIndices.push(i);
    chunkFlightDistM += stepDist;
    chunkFlightSec += stepSec;
  }

  flushChunk(true);

  // Relabel single-mission batteries cleanly as "Baterai X"
  for (const bat of batteries) {
    if (bat.subMissions.length === 1) {
      bat.subMissions[0].label = `Baterai ${bat.batteryIndex}`;
    } else {
      bat.subMissions.forEach((m, idx) => {
        const suffix = String.fromCharCode(65 + idx); // A, B, C...
        m.label = `Baterai ${bat.batteryIndex} · Bagian ${suffix}`;
      });
    }
  }

  // Build footprint rectangles (cap at 600 for smooth Leaflet rendering on huge areas)
  const stride = Math.max(1, Math.ceil(rawPhotoCenters.length / 600));
  const photoFootprints: PhotoFootprint[] = [];
  for (let i = 0; i < rawPhotoCenters.length; i += stride) {
    const pc = rawPhotoCenters[i];
    const batIdx = nodeToBattery.get(pc.nodeIndex) ?? 1;
    photoFootprints.push(
      generatePhotoFootprint(
        proj,
        pc.pt,
        pc.yawDeg,
        metrics.footprintWidthM,
        metrics.footprintHeightM,
        batIdx
      )
    );
  }

  const totalWaypoints = subMissions.reduce((s, m) => s + m.waypoints.length, 0);
  const totalPhotos = batteries.reduce((s, b) => s + b.totalPhotos, 0);
  const totalDistanceM = batteries.reduce(
    (s, b) => s + b.totalFlightDistanceM + b.totalTransitDistanceM,
    0
  );
  const totalDurationSec = batteries.reduce((s, b) => s + b.totalDurationSec, 0);
  const exceedsComboBatteries = batteries.length > config.comboBatteryCount;

  const warnings: string[] = [];
  if (metrics.speedWarning) warnings.push(metrics.speedWarning);
  if (exceedsComboBatteries) {
    warnings.push(
      `Area ini membutuhkan ${batteries.length} baterai (melebihi ${config.comboBatteryCount} baterai Fly More Combo). Naikkan tinggi terbang atau siapkan pengisian ulang di lapangan.`
    );
  }
  if (config.altitudeM > 120) {
    warnings.push('Ketinggian melebihi batas regulasi umum 120 m AGL.');
  }
  if (config.captureMode === 'photo_point' && subMissions.length > 6) {
    warnings.push(
      `Mode Titik Foto memecah area menjadi ${subMissions.length} sub-misi (≤${maxWp} WP). Pertimbangkan Mode Interval agar jauh lebih ringkas.`
    );
  }

  return {
    areaSqM,
    areaHa: areaSqM / 10000,
    resolvedAngleDeg,
    lineCount: segments.length,
    metrics,
    subMissions,
    batteries,
    photoFootprints,
    totalWaypoints,
    totalPhotos,
    totalDistanceM,
    totalDurationSec,
    exceedsComboBatteries,
    warnings,
  };
}
