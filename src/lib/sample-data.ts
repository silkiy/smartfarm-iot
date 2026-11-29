/**
 * Sample telemetry for screens whose backend endpoints do not exist yet
 * (Tasks 15–20). Every page that renders this data shows a visible
 * "Data contoh" notice. Values are fixed (no random noise) so server and
 * client renders stay deterministic.
 */

export const SAMPLE_NOTICE =
  "Data contoh — telemetri belum terhubung ke perangkat.";

export type SampleZone = "SAFE" | "WARNING" | "CRITICAL";

export const sampleTelemetry = {
  tankCm: 11.4,
  tankPercent: 74,
  tankZone: "SAFE" as SampleZone,
  moisturePercent: 68,
  pumpState: "ON" as "ON" | "OFF",
  pumpDetail: "Sirkulasi otomatis · siklus 5 menit",
  servoState: "TERTUTUP" as "TERBUKA" | "TERTUTUP",
  servoDetail: "Terakhir aktif 02:15:00 (3 detik)",
  mode: "AUTO" as "AUTO" | "MANUAL",
  updatedAt: "2026-11-29 08:42:10 WIB",
};

export const sampleWaterSeries = [11.8, 11.2, 10.9, 11.5, 12.1, 11.7, 11.1, 11.4];
export const sampleMoistureSeries = [62, 66, 64, 69, 71, 67, 65, 68];

export const sampleXLabels = ["00:00", "02:30", "05:00", "Sekarang"];

export type HistoryRange = "1h" | "24h" | "7d";

export const historySeries: Record<
  HistoryRange,
  { label: string; water: number[]; moisture: number[]; xLabels: string[] }
> = {
  "1h": {
    label: "1 jam terakhir",
    water: [10.2, 10.6, 10.4, 10.9, 11.2, 11.0, 11.3, 11.4],
    moisture: [64, 65, 67, 66, 68, 69, 67, 68],
    xLabels: ["-60m", "-40m", "-20m", "Sekarang"],
  },
  "24h": {
    label: "24 jam terakhir",
    water: [9.8, 10.4, 11.1, 10.6, 11.8, 12.2, 11.6, 11.4],
    moisture: [66, 68, 64, 70, 72, 69, 67, 68],
    xLabels: ["-24j", "-16j", "-8j", "Sekarang"],
  },
  "7d": {
    label: "7 hari terakhir",
    water: [12.4, 12.1, 11.8, 11.2, 10.9, 11.3, 11.0, 11.4],
    moisture: [70, 69, 67, 65, 63, 66, 67, 68],
    xLabels: ["-7 hari", "-5 hari", "-2 hari", "Sekarang"],
  },
};

export type SampleAlertType =
  | "TANK_CRITICAL"
  | "TANK_LOW"
  | "MEDIA_DRY"
  | "DEVICE_OFFLINE";

export type SampleAlert = {
  id: string;
  type: SampleAlertType;
  severity: "CRITICAL" | "WARNING";
  message: string;
  recommendation: string;
  deviceId: string;
  timestamp: string;
  resolved: boolean;
};

export const sampleAlerts: SampleAlert[] = [
  {
    id: "alert-1",
    type: "TANK_CRITICAL",
    severity: "CRITICAL",
    message: "Jarak permukaan air melewati batas kritis 25 cm.",
    recommendation: "Isi ulang tandon air dan nutrisi, lalu periksa pompa.",
    deviceId: "ESP32-NFT-03",
    timestamp: "2026-11-29 08:41:48 WIB",
    resolved: false,
  },
  {
    id: "alert-2",
    type: "TANK_LOW",
    severity: "WARNING",
    message: "Level air tandon mulai menurun.",
    recommendation: "Periksa pasokan air dan nutrisi.",
    deviceId: "ESP32-NFT-02",
    timestamp: "2026-11-29 08:38:12 WIB",
    resolved: false,
  },
  {
    id: "alert-3",
    type: "MEDIA_DRY",
    severity: "WARNING",
    message: "Kelembapan media tanam di bawah ambang 30%.",
    recommendation: "Periksa sirkulasi air pada saluran NFT.",
    deviceId: "ESP32-NFT-02",
    timestamp: "2026-11-29 08:35:05 WIB",
    resolved: false,
  },
  {
    id: "alert-4",
    type: "DEVICE_OFFLINE",
    severity: "WARNING",
    message: "Perangkat tidak mengirim heartbeat lebih dari 30 detik.",
    recommendation: "Periksa catu daya dan koneksi WiFi ESP32.",
    deviceId: "ESP32-NFT-03",
    timestamp: "2026-11-29 08:30:18 WIB",
    resolved: true,
  },
];

export const samplePumpLog = [
  { label: "Pompa ON (jadwal 5 menit)", time: "08:39:00 WIB" },
  { label: "Pompa OFF (istirahat 10 menit)", time: "08:29:00 WIB" },
  { label: "Pompa ON (media kering, 2 menit)", time: "07:52:14 WIB" },
];

export const sampleServoLog = [
  { label: "Dosis otomatis (3 detik)", time: "07:15:00 WIB" },
  { label: "Dosis manual (3 detik)", time: "Kemarin 18:40" },
  { label: "Dosis otomatis (3 detik)", time: "Kemarin 09:12" },
];

export const sampleModeLog = [
  { label: "Beralih ke mode AUTO", time: "Kemarin 18:45" },
  { label: "Beralih ke mode MANUAL", time: "Kemarin 18:38" },
  { label: "Inisialisasi mode AUTO", time: "2026-11-20" },
];

export const sampleAdminStats = {
  users: 14,
  devices: 28,
  online: 25,
  offline: 3,
  alerts: 4,
};

export const sampleAdminDevices = [
  { name: "NFT Rack A — Kangkung", deviceId: "ESP32-NFT-01", owner: "Rafi Pratama", online: true, lastSeen: "12 detik lalu" },
  { name: "Bandung Farm Unit 4", deviceId: "ESP32-BDG-04", owner: "Siti Nurhaliza", online: true, lastSeen: "8 detik lalu" },
  { name: "Greenhouse C — East", deviceId: "ESP32-NFT-03", owner: "Rafi Pratama", online: false, lastSeen: "4 menit lalu" },
];

export const sampleAdminUsers = [
  { name: "Rafi Pratama", email: "rafi@hydrogreen.id", role: "ADMIN" as const, createdAt: "2026-09-14" },
  { name: "Siti Nurhaliza", email: "siti@bandungagro.id", role: "USER" as const, createdAt: "2026-10-02" },
  { name: "Budi Santoso", email: "budi@kangkunglab.id", role: "USER" as const, createdAt: "2026-11-08" },
];
