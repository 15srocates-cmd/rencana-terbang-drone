export interface LatLng {
  lat: number;
  lng: number;
}

export type CameraResolution = '12MP' | '48MP';
export type CaptureMode = 'interval' | 'photo_point';
export type FinishAction = 'BACK' | 'HOVER';
export type OrthoPresetId = 'open' | 'building' | 'vegetation' | 'custom';

export interface MissionConfig {
  missionName: string;
  preset: OrthoPresetId;
  captureMode: CaptureMode;
  resolution: CameraResolution;
  altitudeM: number; // 15 - 120 m (relative to takeoff)
  frontOverlapPct: number; // 50 - 90 %
  sideOverlapPct: number; // 50 - 90 %
  marginM: number; // 0 - 50 m overshoot outside AOI polygon
  photoIntervalSec: number; // 2, 3, 5 s (for interval mode)
  manualSpeedMs: number; // used in photo_point mode (2 - 8 m/s)
  autoAngle: boolean;
  flightAngleDeg: number; // 0 - 180 deg
  batteryMinutes: number; // effective safe minutes per battery (default 20)
  comboBatteryCount: number; // default 3 for Atom 2 Fly More Combo
  maxWaypointsPerMission: number; // default 30 for community waypoint limit
  finishAction: FinishAction;
  customTileUrl: string; // Optional user-provided XYZ tile template
}

export interface CameraSpecs {
  sensorWidthMm: number;
  sensorHeightMm: number;
  diagonalFovDeg: number;
  focalLengthMm: number;
  equivFocalLengthMm: number;
  imageWidthPx: number;
  imageHeightPx: number;
}

export interface PhotogrammetryMetrics {
  footprintWidthM: number; // perpendicular to flight line
  footprintHeightM: number; // along flight line
  gsdCmPerPx: number;
  lineSpacingM: number;
  photoSpacingM: number;
  effectiveSpeedMs: number;
  maxSafeIntervalSpeedMs: number;
  speedWarning: string | null;
}

export interface MissionWaypoint {
  index: number;
  lat: number;
  lng: number;
  altitudeM: number;
  gimbalPitchDeg: number; // -90 for nadir
  action: 'NONE' | 'PHOTO';
  yawDeg: number;
  lineIndex: number;
}

export interface PhotoFootprint {
  center: LatLng;
  corners: [LatLng, LatLng, LatLng, LatLng];
  batteryIndex: number;
}

export interface SubMission {
  id: string;
  label: string;
  batteryIndex: number; // 1-based
  subIndexInBattery: number; // 1-based
  waypoints: MissionWaypoint[];
  flightDistanceM: number;
  transitToStartM: number;
  transitToHomeM: number;
  estimatedDurationSec: number; // flight along waypoints only
  estimatedPhotos: number;
}

export interface BatterySummary {
  batteryIndex: number; // 1-based
  subMissions: SubMission[];
  totalWaypoints: number;
  totalPhotos: number;
  totalFlightDistanceM: number;
  totalTransitDistanceM: number;
  totalDurationSec: number; // includes climb + transit + grid + return + descent
  utilizationPct: number;
}

export interface ComputedMissionPlan {
  areaSqM: number;
  areaHa: number;
  resolvedAngleDeg: number;
  lineCount: number;
  metrics: PhotogrammetryMetrics;
  subMissions: SubMission[];
  batteries: BatterySummary[];
  photoFootprints: PhotoFootprint[];
  totalWaypoints: number;
  totalPhotos: number;
  totalDistanceM: number;
  totalDurationSec: number;
  exceedsComboBatteries: boolean;
  warnings: string[];
}

// Potensic Eve (Atom 2) JSON structures
export interface PotensicGlobalJson {
  finishAction: 'BACK' | 'HOVER';
  globalHeight: number;
  globalHeightType: number;
  isOrder: boolean;
  lostAction: 'RETURN';
  speed: number;
}

export interface PotensicWaypointItem {
  action: 'NONE' | 'PHOTO';
  gimbalPitch: number;
  gimbalType: 'DEFINE';
  height: number;
  hoverTime: 0;
  lat: number;
  lng: number;
  poiHeight: number;
  poiLat: number;
  poiLng: number;
  poiType: number;
  speed: number;
  speedType: 'GLOBAL';
  yaw: number;
  yawType: 'TO_WAYPOINT';
  zoomRatio: number;
  zoomType: 'HAND';
}

export interface PotensicMissionFileJson {
  poiList: never[];
  waypoints: PotensicWaypointItem[];
}
