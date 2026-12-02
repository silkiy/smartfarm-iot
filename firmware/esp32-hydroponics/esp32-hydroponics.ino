// esp32-hydroponics.ino — ESP32 NFT kangkung. Sensors + local fail-safe + cloud.
// Backend (non-IoT already built; this firmware is NOT compiled/verified here):
//   POST /api/iot/telemetry (x-api-key)
//   GET  /api/iot/control   (x-api-key) -> { mode, desiredPumpState, triggerServoDose }
//
// SETUP:
//   1. Copy `config.example.h` -> `config.h`, fill WiFi 2.4GHz + DEVICE_API_KEY + API_BASE_URL + API_ROOT_CA.
//   2. Arduino IDE: ESP32 board; libraries `ArduinoJson`, `ESP32Servo`.  OR PlatformIO (see platformio.ini).
//   3. Register device (`POST /api/devices`, session admin/user) -> copy ONE-TIME x-api-key into `config.h`.
//   4. WiFi 2.4 GHz; servo stable 5V + shared ground; relay separate pump supply. See README hardware.
//
// SAFETY: local fail-safe `>25cm` OR no reliable water reading -> relay OFF <5s in ALL modes; independent of network. `<5` valid full safe; `>25` pump OFF; unknown != safe.
#include <Arduino.h>
#include "config.h"
#include "sensors.h"
#include "automation.h"
#include "network.h"

Automation automation;

unsigned long lastTelemetryMs = 0;
unsigned long lastControlMs = 0;

void setup() {
  Serial.begin(115200);
  sensorsBegin();
  automationBegin(automation);

  wifiBegin();
  tlsBegin();
  wifiEnsure();
}

void loop() {
  unsigned long now = millis();

  // 1) Read sensors (bounded; echo timeout doesn't hang).
  SensorReadings s = readSensors();

  // 2) FAIL-SAFE FIRST, every loop, no network dependency. `>25cm` pump OFF <5s; `<5` safe.
  applyFailSafe(automation, s, now);

  // 3) Network (non-blocking-ish; failure ignored). Never gates fail-safe.
  if (wifiConnected()) {
    if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
      lastTelemetryMs = now;
      sendTelemetry(s, automation); // result not required for safety
    }
    if (now - lastControlMs >= CONTROL_POLL_MS) {
      lastControlMs = now;
      pollControl(automation); // server desired; local fail-safe still wins
    }
  } else {
    wifiEnsure(2000);
  }

  // 4) Actuators. Manual only follows server; critical forces OFF regardless.
  if (automation.mode == MODE_MANUAL) {
    updateManualPump(automation, s);
  } else {
    updateAutoPump(automation, s, now);
  }
  updateServoAuto(automation, s, now);

  // 5) Re-apply fail-safe AFTER any update; emergency wins. <5s bound satisfied in-loop.
  applyFailSafe(automation, s, now);

#ifndef DEBUG_SERIAL
#define DEBUG_SERIAL 1
#endif
#if DEBUG_SERIAL
  // Sensor/actuator debug ONLY; NEVER print WIFI_PASSWORD / DEVICE_API_KEY / API_ROOT_CA / MONGODB_URI.
  Serial.printf("d=%.1fcm valid=%d soil=%.0f%% pump=%s servo=%s mode=%s wifi=%d\n",
                s.waterDistanceCm, s.waterValid ? 1 : 0, s.soilMoisturePct,
                pumpStr(automation.pump), servoStr(automation.servo),
                modeStr(automation.mode), wifiConnected() ? 1 : 0);
#endif

  delay(20);
}
