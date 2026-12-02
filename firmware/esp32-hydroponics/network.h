// network.h — WiFi 2.4 + HTTPS client. Network failure NEVER stops local fail-safe.
#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include "config.h"
#include "sensors.h"
#include "automation.h"

inline WiFiClientSecure g_tls;

inline bool wifiConnected() { return WiFi.status() == WL_CONNECTED; }

inline void wifiBegin() {
  WiFi.mode(WIFI_STA);
  // WiFi 2.4 GHz SSID; ESP32 does NOT support 5 GHz.
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  WiFi.setAutoReconnect(true);
}

inline void wifiEnsure(unsigned long timeoutMs = 15000UL) {
  if (wifiConnected()) return;
  unsigned long start = millis();
  while (!wifiConnected() && millis() - start < timeoutMs) {
    delay(200);
  }
}

inline void tlsBegin() {
  // Verify server certificate. `setInsecure()` intentionally NOT used (no silent MITM).
  g_tls.setCACert(API_ROOT_CA);
}

// Build telemetry JSON matching `POST /api/iot/telemetry` (`telemetrySchema`).
inline String buildTelemetryJson(const SensorReadings &s, const Automation &a) {
  JsonDocument doc;
  // Only fields backend accepts; server sets ownerId/recordedAt/waterLevelPct/deviceId.
  doc["waterDistanceCm"] = s.waterDistanceCm;
  doc["soilMoisturePct"] = s.soilMoisturePct;
  doc["pumpState"] = pumpStr(a.pump);
  doc["servoState"] = servoStr(a.servo);
  doc["mode"] = modeStr(a.mode);
  String out;
  serializeJson(doc, out);
  return out;
}

// POST telemetry every 10–15s. Failure returns false; caller must NOT depend on it for fail-safe.
inline bool sendTelemetry(const SensorReadings &s, const Automation &a) {
  if (!wifiConnected()) return false;
  // Never send bogus water data (e.g. `0` on echo timeout -> looks 'tank full'!). Unknown != safe; skip.
  if (!s.waterValid || !isfinite(s.waterDistanceCm) || s.waterDistanceCm < 0.0f) return false;

  String url = String(API_BASE_URL) + "/api/iot/telemetry";
  HTTPClient http;
  if (!http.begin(g_tls, url)) return false;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", DEVICE_API_KEY);
  http.setTimeout(8000);

  int code = http.POST(buildTelemetryJson(s, a));
  http.end();
  return code >= 200 && code < 300;
}

// GET control every <=5s. Returns true if parsed; updates `a`. Network failure returns false (fail-safe unaffected).
inline bool pollControl(Automation &a) {
  if (!wifiConnected()) return false;

  String url = String(API_BASE_URL) + "/api/iot/control";
  HTTPClient http;
  if (!http.begin(g_tls, url)) return false;
  http.addHeader("x-api-key", DEVICE_API_KEY);
  http.setTimeout(8000);

  int code = http.GET();
  if (code < 200 || code >= 300) {
    http.end();
    return false;
  }
  String body = http.getString();
  http.end();

  JsonDocument doc;
  if (deserializeJson(doc, body)) return false; // parse error

  // `{ ok:true, data:{ mode, desiredPumpState, triggerServoDose } }`
  JsonVariantConst data = doc["ok"] ? doc["data"] : doc.as<JsonVariantConst>();
  const char *mode = data["mode"] | "AUTO";
  a.mode = (String(mode) == "MANUAL") ? MODE_MANUAL : MODE_AUTO;
  a.desiredPump = data["desiredPumpState"] | false;
  if (data["triggerServoDose"] | false) a.triggerServoDose = true;

  return true;
}
