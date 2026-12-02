// esp32-soil-cloud.ino — SOIL-ONLY + WEBSITE. Only soil moisture -> `POST /api/iot/telemetry`.
// **No pump, no servo, no HC-SR04, no waterDistanceCm, no water fail-safe.** Backend `sensorMode=soil-only`.
// Butuh **WiFi 2.4 GHz**. **HTTPS + setCACert** (tidak `setInsecure`). `x-api-key`. No ArduinoJson (JSON manual).
//
// Setup:
//   1. Copy `config.example.h` -> `config.h`; isi WIFI_SSID/WIFI_PASSWORD (**2.4GHz**), API_BASE_URL, DEVICE_API_KEY, API_ROOT_CA.
//   2. Daftar perangkat `POST /api/devices` session: {name, macAddress, sensorMode:"soil-only"}.
//      Simpan **x-api-key SEKALI** -> DEVICE_API_KEY. `deviceId`.
//   3. `sensorMode=soil-only` di DB; backend force pump OFF + no TANK_*.
//   4. Arduino IDE: ESP32 board; **tidak butuh library tambahan** (WiFi/WiFiClientSecure/HTTPClient bawaan ESP32).
//   5. `config.h` **jangan di-commit.**
//
// Kirim `{soilOnly:true, soilMoisturePct, mode:"AUTO"}` + `x-api-key`. **Tidak kirim `waterDistanceCm`,`pumpState`,`servoState`.**
// `GPIO34` ADC1 input-only. `SOIL_AIR_VALUE`/`SOIL_WATER_VALUE` kalibrasi (default contoh!). `MEDIA_DRY<30`.
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include "config.h"

// ---- pin ----
static const int PIN_SOIL = 34;

// ---- kalibrasi (SESUAIKAN dari raw!) ----
static int SOIL_AIR_VALUE = 3200;
static int SOIL_WATER_VALUE = 1500;
static const float MEDIA_DRY_PCT = 30.0f;

// ---- waktu ----
static const unsigned long TELEMETRY_INTERVAL_MS = 12000UL; // 10–15 s

WiFiClientSecure tls;

float clampf(float v, float lo, float hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

float readSoilMoisturePct(int &rawOut) {
  long raw = analogRead(PIN_SOIL);
  rawOut = (int)raw;
  float span = (float)(SOIL_AIR_VALUE - SOIL_WATER_VALUE);
  if (span == 0.0f) return 0.0f;
  float pct = ((float)(SOIL_AIR_VALUE - raw) / span) * 100.0f;
  return clampf(pct, 0.0f, 100.0f);
}

bool wifiConnected() { return WiFi.status() == WL_CONNECTED; }

void wifiBegin() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD); // WiFi 2.4 GHz; ESP32 tidak 5GHz
  WiFi.setAutoReconnect(true);
}

void wifiEnsure(unsigned long timeoutMs = 15000UL) {
  if (wifiConnected()) return;
  unsigned long start = millis();
  while (!wifiConnected() && millis() - start < timeoutMs) delay(200);
}

// minimal JSON; no ArduinoJson
String buildSoilOnlyJson(float soilPct) {
  return String("{\"soilOnly\":true,\"soilMoisturePct\":") + String(soilPct, 2) + String(",\"mode\":\"AUTO\"}");
}

bool sendSoilOnlyTelemetry(float soilPct) {
  if (!wifiConnected()) return false;
  String url = String(API_BASE_URL) + "/api/iot/telemetry";
  String json = buildSoilOnlyJson(soilPct);
  Serial.println("@JSON " + json); // same `@JSON` payload as no-WiFi USB `esp32-soil-test`
  HTTPClient http;
  if (!http.begin(tls, url)) return false;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", DEVICE_API_KEY); // header; tidak di-log; tidak di-print
  http.setTimeout(8000);
  int code = http.POST(json);
  http.end();
  return code >= 200 && code < 300;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_SOIL, INPUT);

  // TLS verify; `setInsecure()` NOT used. `config.h` API_ROOT_CA PEM.
  tls.setCACert(API_ROOT_CA);

  wifiBegin();
  wifiEnsure();

  Serial.println("SOIL-ONLY CLOUD. no pump/servo. WiFi 2.4 + HTTPS + x-api-key.");
}

void loop() {
  static unsigned long lastSendMs = 0;

  int raw = 0;
  float soilPct = readSoilMoisturePct(raw);

  // Serial debug ONLY sensor; NEVER print WIFI_PASSWORD/DEVICE_API_KEY/API_ROOT_CA.
  Serial.printf("soil raw=%d pct=%.0f%% %s wifi=%d\n", raw, soilPct, soilPct < MEDIA_DRY_PCT ? "MEDIA_DRY(<30)" : "ok", wifiConnected() ? 1 : 0);

  if (wifiConnected()) {
    unsigned long now = millis();
    if (now - lastSendMs >= TELEMETRY_INTERVAL_MS) {
      lastSendMs = now;
      bool ok = sendSoilOnlyTelemetry(soilPct);
      Serial.printf("POST /api/iot/telemetry soilOnly -> %s\n", ok ? "2xx" : "fail");
    }
  } else {
    wifiEnsure(2000);
  }

  delay(500);
}
