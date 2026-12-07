import JSZip from 'jszip';
import type {
  ComputedMissionPlan,
  LatLng,
  MissionConfig,
  PotensicGlobalJson,
  PotensicMissionFileJson,
  SubMission,
} from '../types/mission';
import { exportMissionKml } from './geoio';

export interface PotensicSubMissionExport {
  folderTimestamp: string;
  subMission: SubMission;
  globalJson: PotensicGlobalJson;
  missionJson: PotensicMissionFileJson;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem} dtk`;
  return `${mins} mnt ${rem.toString().padStart(2, '0')} dtk`;
}

export function slugifyFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'atom2-misi';
}

export function buildPotensicExports(
  plan: ComputedMissionPlan,
  config: MissionConfig,
  baseTimestampMs = Date.now()
): PotensicSubMissionExport[] {
  const speed = Number(plan.metrics.effectiveSpeedMs.toFixed(1));

  return plan.subMissions.map((sub, idx) => {
    // Space timestamps by 10 seconds so each mission folder sorts cleanly in Potensic Eve
    const ts = String(baseTimestampMs + idx * 10000);

    const globalJson: PotensicGlobalJson = {
      finishAction: config.finishAction,
      globalHeight: config.altitudeM,
      globalHeightType: 0,
      isOrder: true,
      lostAction: 'RETURN',
      speed,
    };

    const missionJson: PotensicMissionFileJson = {
      poiList: [],
      waypoints: sub.waypoints.map((wp) => ({
        action: wp.action,
        gimbalPitch: wp.gimbalPitchDeg, // -90 nadir
        gimbalType: 'DEFINE',
        height: wp.altitudeM,
        hoverTime: 0,
        lat: wp.lat,
        lng: wp.lng,
        poiHeight: 0,
        poiLat: 0.0,
        poiLng: 0.0,
        poiType: 0,
        speed,
        speedType: 'GLOBAL',
        yaw: wp.yawDeg,
        yawType: 'TO_WAYPOINT',
        zoomRatio: 1.0,
        zoomType: 'HAND',
      })),
    };

    return {
      folderTimestamp: ts,
      subMission: sub,
      globalJson,
      missionJson,
    };
  });
}

function buildReadmeText(
  exportsList: PotensicSubMissionExport[],
  plan: ComputedMissionPlan,
  config: MissionConfig
): string {
  const lines: string[] = [
    '============================================================',
    'ORTHOGRID PLANNER — PAKET MISI ORTHOPHOTO (JSON KOMUNITAS)',
    `Nama Misi   : ${config.missionName}`,
    '============================================================',
    '',
    'DISCLAIMER:',
    '- Dihasilkan oleh OrthoGrid Planner (proyek open-source independen, Apache-2.0).',
    '- Tidak berafiliasi dengan atau didukung oleh Potensic maupun pabrikan drone lain.',
    '- Format JSON komunitas ini bersifat EKSPERIMENTAL. Selalu periksa pratinjau rute',
    '  sebelum terbang dan patuhi regulasi setempat (PM 37/2020, maks 120 m AGL, VLOS).',
    '',
    'RINGKASAN PARAMETER FOTOGRAMETRI:',
    `- Luas Area           : ${plan.areaHa.toFixed(2)} ha (${Math.round(plan.areaSqM).toLocaleString('id-ID')} m2)`,
    `- Tinggi Terbang      : ${config.altitudeM} m (relatif titik Takeoff, Gimbal -90° Nadir)`,
    `- Profil Kamera       : 1/2" 4:3 FOV 79.4° (${config.resolution})`,
    `- Estimasi GSD        : ${plan.metrics.gsdCmPerPx.toFixed(2)} cm/piksel`,
    `- Overlap Depan/Samp. : ${config.frontOverlapPct}% / ${config.sideOverlapPct}%`,
    `- Jarak Jalur / Foto  : ${plan.metrics.lineSpacingM.toFixed(1)} m / ${plan.metrics.photoSpacingM.toFixed(1)} m`,
    `- Mode Pengambilan    : ${config.captureMode === 'interval' ? `Mode Interval (Timer ${config.photoIntervalSec} detik)` : 'Mode Titik Foto (action PHOTO per waypoint)'}`,
    `- Kecepatan Misi      : ${plan.metrics.effectiveSpeedMs.toFixed(1)} m/s`,
    `- Total Baterai       : ${plan.batteries.length} baterai (Target Combo = ${config.comboBatteryCount} baterai)`,
    `- Total Estimasi Foto : ~${plan.totalPhotos} foto`,
    `- Total Waktu Terbang : ${formatDuration(plan.totalDurationSec)}`,
    '',
    'DAFTAR FOLDER SUB-MISI:',
  ];

  exportsList.forEach((item, idx) => {
    lines.push(
      `  ${idx + 1}. Folder "${item.folderTimestamp}/" -> ${item.subMission.label} (${item.subMission.waypoints.length} WP, ~${item.subMission.estimatedPhotos} foto, ${Math.round(item.subMission.flightDistanceM)} m)`
    );
  });

  lines.push(
    '',
    'CATATAN INTEROPERABILITAS (FORMAT KOMUNITAS ANDROID):',
    '1. Ekstrak folder bernomor timestamp di dalam direktori Waypoint/ dari arsip ZIP ini.',
    '2. Untuk pengujian kompatibilitas dengan aplikasi waypoint komunitas (mis. Atom 2),',
    '   salin folder timestamp tersebut ke direktori penyimpanan Waypoint perangkat Anda.',
    '3. Selalu pratinjau file preview-google-earth.kml di Google Earth dan cek ulang',
    '   rute, ketinggian RTH, serta rintangan di sekitar area sebelum penerbangan.',
    ''
  );

  if (config.captureMode === 'interval') {
    lines.push(
      'CATATAN MODE INTERVAL:',
      `- Set kamera ke -90° (nadir), mode foto Timed Shot / Interval ${config.photoIntervalSec} detik (${config.resolution}, 4:3),`,
      '  dan aktifkan pemotretan saat mencapai Waypoint 1.',
      ''
    );
  } else {
    lines.push(
      'CATATAN MODE TITIK FOTO:',
      '- Setiap waypoint membawa action: "PHOTO", gimbalPitch: -90°, dan hoverTime: 0.',
      ''
    );
  }

  return lines.join('\r\n');
}

export async function createPotensicZipBlob(
  plan: ComputedMissionPlan,
  config: MissionConfig,
  polygon: LatLng[],
  homePoint: LatLng | null
): Promise<{ blob: Blob; filename: string; exportsList: PotensicSubMissionExport[] }> {
  const zip = new JSZip();
  const slug = slugifyFilename(config.missionName);
  const exportsList = buildPotensicExports(plan, config);

  const waypointRoot = zip.folder('Waypoint');
  for (const item of exportsList) {
    const missionFolder = waypointRoot?.folder(item.folderTimestamp);
    missionFolder?.file('global.json', JSON.stringify(item.globalJson, null, 2));
    missionFolder?.file(
      `${item.folderTimestamp}.json`,
      JSON.stringify(item.missionJson, null, 2)
    );
  }

  zip.file('README_CARA_SALIN.txt', buildReadmeText(exportsList, plan, config));
  zip.file(
    'preview-google-earth.kml',
    exportMissionKml(polygon, homePoint, plan, config)
  );
  zip.file(
    'ringkasan-misi.json',
    JSON.stringify(
      {
        missionName: config.missionName,
        generator: 'OrthoGrid Planner (Apache-2.0, unofficial community profile)',
        cameraProfile: '1/2-inch 4:3 FOV 79.4 deg (Atom 2 community profile)',
        config,
        metrics: plan.metrics,
        areaHa: Number(plan.areaHa.toFixed(3)),
        totalWaypoints: plan.totalWaypoints,
        totalPhotos: plan.totalPhotos,
        totalDurationSec: Math.round(plan.totalDurationSec),
        batteries: plan.batteries.map((b) => ({
          battery: b.batteryIndex,
          duration: formatDuration(b.totalDurationSec),
          utilizationPct: b.utilizationPct,
          waypoints: b.totalWaypoints,
          photos: b.totalPhotos,
          folders: exportsList
            .filter((e) => e.subMission.batteryIndex === b.batteryIndex)
            .map((e) => ({
              folder: e.folderTimestamp,
              label: e.subMission.label,
              waypoints: e.subMission.waypoints.length,
            })),
        })),
      },
      null,
      2
    )
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    blob,
    filename: `${slug}-community-waypoint.zip`,
    exportsList,
  };
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
