// esp32-soil-test.ino — SOIL-ONLY USB SERIAL, NO WIFI.
// ESP32 USB Serial -> website:
//   - browser Web Serial: `/dashboard/usb-soil` (`USB tanpa WiFi` menu)
//   - atau `node scripts/usb-soil-bridge.mjs`
// No WiFi on ESP32. No pump/servo. No secrets on ESP32.
// Website app + MongoDB + login + device `sensorMode=soil-only` + device key still required.
// `POST /api/iot/telemetry` receives `{soilOnly:true,soilMoisturePct,mode:"AUTO"}` + device key.
// No water data, no water fail-safe, no pump. `soil-only`: pump forced OFF server-side; `MEDIA_DRY<30`.
// `@JSON` only when sensor valid + calibrated.
// `SENSOR_ERR` + no `@JSON` when raw invalid or calibration missing. No fake `soilMoisturePct`.

#include <Arduino.h>

static const int PIN_SOIL = 34;  // GPIO34 ADC1_CH6 input-only; AO sensor -> GPIO34, NOT DO.
static const int SAMPLES = 50;
static const int SAMPLE_DELAY_MS = 10;
static const int RAW_MAX = 4095;
static const int RAW_MIN_VALID = 1;       // 0 = suspicious short/floating; no `raw=0` forwarding.
static const int RAW_MAX_VALID = 4094;    // 4095 = suspicious short/saturated; no `raw=4095` forwarding.
static const int RAW_MAX_SPREAD = 150;    // reject unstable window; current stable test ~16-34.
static const int MEDIA_DRY_PCT = 30;      // backend MEDIA_DRY<30; not a pump command.

// KALIBRASI WAJIB. NO DEFAULT DUMMY VALUES.
// 1. `SOIL_CALIBRATED=false`; read stable `avg` when dry/air; set `SOIL_AIR_VALUE` raw.
// 2. read stable `avg` when sensor safely wet/submerged; set `SOIL_WATER_VALUE` raw.
// 3. require `SOIL_AIR_VALUE != SOIL_WATER_VALUE`; set `SOIL_CALIBRATED=true`; recompile + flash.
// Capacitive soil sensor v2.0: dry/air raw high, wet raw low. Verify on your sensor; no water data.
static const bool SOIL_CALIBRATED = false;
static const int SOIL_AIR_VALUE = 291;     // raw dry stable; verify condition.
static const int SOIL_WATER_VALUE = -1;   // raw wet unknown; no fake `0`, no guessed `350`.
static const char *const SENSOR_ERR = "SENSOR_ERR";

struct RawStats {
  int avg;
  int min;
  int max;
  int spread;
};

static float clampf(float v, float lo, float hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

static bool calibrationValid() {
  return SOIL_CALIBRATED &&
         SOIL_AIR_VALUE >= 0 && SOIL_AIR_VALUE <= RAW_MAX &&
         SOIL_WATER_VALUE >= 0 && SOIL_WATER_VALUE <= RAW_MAX &&
         SOIL_AIR_VALUE != SOIL_WATER_VALUE;
}

static RawStats readRawStats() {
  int minVal = RAW_MAX;
  int maxVal = 0;
  uint32_t total = 0;

  // Buang pembacaan awal.
  (void)analogRead(PIN_SOIL);
  delay(SAMPLE_DELAY_MS);

  for (int i = 0; i < SAMPLES; i++) {
    int value = analogRead(PIN_SOIL);
    total += (uint32_t)value;
    if (value < minVal) minVal = value;
    if (value > maxVal) maxVal = value;
    delay(SAMPLE_DELAY_MS);
  }

  RawStats stats;
  stats.avg = (int)(total / (uint32_t)SAMPLES);
  stats.min = minVal;
  stats.max = maxVal;
  stats.spread = maxVal - minVal;
  return stats;
}

static bool rawStatsValid(const RawStats &stats) {
  return stats.min >= RAW_MIN_VALID &&
         stats.max <= RAW_MAX_VALID &&
         stats.avg >= RAW_MIN_VALID &&
         stats.avg <= RAW_MAX_VALID &&
         stats.spread <= RAW_MAX_SPREAD;
}

static float rawToSoilMoisturePct(int raw) {
  float span = (float)(SOIL_AIR_VALUE - SOIL_WATER_VALUE);
  if (span == 0.0f) return 0.0f;  // caller checks `calibrationValid()`; no invalid forwarding.
  float pct = ((float)(SOIL_AIR_VALUE - raw) / span) * 100.0f;
  return clampf(pct, 0.0f, 100.0f);
}

static void printSensorErr(const RawStats &stats, const char *reason) {
  Serial.printf(
    "%s avg=%d min=%d max=%d spread=%d reason=%s\n",
    SENSOR_ERR, stats.avg, stats.min, stats.max, stats.spread, reason
  );
}

static void printSoilOnlyJson(float soilPct) {
  // Minimal JSON; no ArduinoJson. Same `@JSON` payload as WiFi `esp32-soil-cloud`.
  Serial.print("@JSON {\"soilOnly\":true,\"soilMoisturePct\":");
  Serial.print(soilPct, 2);
  Serial.print(",\"mode\":\"AUTO\"}");
  Serial.println();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_SOIL, INPUT);
  analogReadResolution(12);
  analogSetPinAttenuation(PIN_SOIL, ADC_11db);

  delay(1000);
  Serial.println("=== SOIL-ONLY USB SERIAL; no WiFi; no pump; @JSON when valid+calibrated ===");
  Serial.println("AO sensor -> GPIO34 (not DO); GND sensor shared; VCC sensor per datasheet; output AO <= 3.3V.");
  Serial.println("Close Arduino Serial Monitor; baud=115200; close other COM users; use Web Serial /dashboard/usb-soil or usb-soil-bridge.mjs.");
  if (!calibrationValid()) {
    Serial.println("SENSOR_ERR NOT_CALIBRATED set SOIL_AIR_VALUE/SOIL_WATER_VALUE + SOIL_CALIBRATED=true");
  }
  (void)MEDIA_DRY_PCT;
}

void loop() {
  RawStats stats = readRawStats();

  if (!rawStatsValid(stats)) {
    printSensorErr(stats, "RAW_INVALID");
    delay(500);
    return;
  }

  if (!calibrationValid()) {
    printSensorErr(stats, "NOT_CALIBRATED");
    delay(500);
    return;
  }

  float soilPct = rawToSoilMoisturePct(stats.avg);
  printSoilOnlyJson(soilPct);
  delay(500);
}
