// automation.h — pump + servo state machine. Local fail-safe runs independent of network.
#pragma once
#include <Arduino.h>
#include <ESP32Servo.h>
#include "config.h"
#include "sensors.h"

enum Mode { MODE_AUTO, MODE_MANUAL };
enum PumpState { PUMP_OFF, PUMP_ON };
enum ServoState { SERVO_TERTUTUP, SERVO_TERBUKA };

struct Automation {
  Mode mode = MODE_AUTO;
  PumpState pump = PUMP_OFF;
  ServoState servo = SERVO_TERTUTUP;

  // server desired (non-IoT web -> /api/iot/control; hardware reads, does not override fail-safe)
  bool desiredPump = false;
  bool triggerServoDose = false;

  // AUTO timing
  unsigned long pumpPhaseStartMs = 0;
  bool autoPumpOnPhase = true;
  unsigned long backupUntilMs = 0;

  // servo
  unsigned long servoCloseAtMs = 0;   // 0 = not opening
  unsigned long servoCooldownUntilMs = 0;
};

inline Servo g_servo;

inline void relayWritePump(bool on) {
  // HL-51 relay active-low common. Never invert semantics; PUMP_ON means pump power relay engaged.
  // runtime `if` (NOT `#if`): `RELAY_ACTIVE_LOW` is a `#define`; avoid preprocessor bool pitfalls.
  if (RELAY_ACTIVE_LOW) digitalWrite(PIN_RELAY, on ? LOW : HIGH);
  else digitalWrite(PIN_RELAY, on ? HIGH : LOW);
}

inline void servoWrite(ServoState s) {
  g_servo.write(s == SERVO_TERBUKA ? SERVO_OPEN_DEG : SERVO_CLOSED_DEG);
}

inline void automationBegin(Automation &a) {
  pinMode(PIN_RELAY, OUTPUT);
  relayWritePump(false); // safe OFF at boot
  g_servo.attach(PIN_SERVO);
  servoWrite(SERVO_TERTUTUP);
  a.pump = PUMP_OFF;
  a.servo = SERVO_TERTUTUP;
  a.pumpPhaseStartMs = millis();
}

// FAIL-SAFE <5s: emergency pump OFF if `>TANK_CRITICAL_CM` OR no reliable water reading. Runs every loop, all modes, ignores network.
inline void applyFailSafe(Automation &a, const SensorReadings &s, unsigned long now) {
  (void)now;
  if (pumpUnsafe(s)) {
    if (a.pump != PUMP_OFF) {
      a.pump = PUMP_OFF;
      relayWritePump(false);
    }
  }
}

// Servo dose: open 90° 3s -> close 0° + 60s cooldown. `requestDose` requests once.
inline void requestServoDose(Automation &a, unsigned long now) {
  if (a.servoCloseAtMs != 0) return;             // already opening
  if (now < a.servoCooldownUntilMs) return;      // cooldown 60s
  a.servo = SERVO_TERBUKA;
  servoWrite(SERVO_TERBUKA);
  a.servoCloseAtMs = now + SERVO_DURATION_MS;
}

inline void updateServo(Automation &a, unsigned long now) {
  if (a.servoCloseAtMs != 0 && now >= a.servoCloseAtMs) {
    a.servo = SERVO_TERTUTUP;
    servoWrite(SERVO_TERTUTUP);
    a.servoCloseAtMs = 0;
    a.servoCooldownUntilMs = now + SERVO_COOLDOWN_MS;
  }
}

// AUTO pump: cycle 5m ON / 10m OFF; backup hydration 2m if soil<30 & water<=25; pump always OFF if critical.
inline void updateAutoPump(Automation &a, const SensorReadings &s, unsigned long now) {
  // pump can never run when unsafe (critical `>25` OR no reliable reading); also re-applied by applyFailSafe
  if (pumpUnsafe(s)) {
    a.pump = PUMP_OFF;
    relayWritePump(false);
    return;
  }

  bool backup = s.soilMoisturePct < MEDIA_DRY_PCT &&
                s.waterValid && isfinite(s.waterDistanceCm) && s.waterDistanceCm <= TANK_CRITICAL_CM &&
                now >= a.backupUntilMs;
  if (backup) {
    a.pump = PUMP_ON;
    relayWritePump(true);
    a.backupUntilMs = now + PUMP_BACKUP_MS;
    // don't disturb scheduled phase timing; rely on backup window
    return;
  }
  if (now < a.backupUntilMs) return; // inside backup window

  // scheduled 5m/10m
  unsigned long phaseLen = a.autoPumpOnPhase ? PUMP_AUTO_ON_MS : PUMP_AUTO_OFF_MS;
  if (now - a.pumpPhaseStartMs >= phaseLen) {
    a.autoPumpOnPhase = !a.autoPumpOnPhase;
    a.pumpPhaseStartMs = now;
  }
  bool want = a.autoPumpOnPhase;
  a.pump = want ? PUMP_ON : PUMP_OFF;
  relayWritePump(want);
}

// MANUAL: follow server `desiredPumpState`, but fail-safe forces OFF if critical.
inline void updateManualPump(Automation &a, const SensorReadings &s) {
  bool want = a.desiredPump;
  if (pumpUnsafe(s)) want = false;             // server also forces OFF; local guard too
  a.pump = want ? PUMP_ON : PUMP_OFF;
  relayWritePump(want);
}

// Servo in AUTO triggers in zone >20..25; manual trigger from server; cooldown always.
inline void updateServoAuto(Automation &a, const SensorReadings &s, unsigned long now) {
  // manual one-shot trigger from server
  if (a.triggerServoDose) {
    requestServoDose(a, now);
    a.triggerServoDose = false;
  }
  if (a.mode == MODE_AUTO && !pumpUnsafe(s) && s.waterValid &&
      s.waterDistanceCm > SERVO_ZONE_LOW_CM && s.waterDistanceCm <= TANK_CRITICAL_CM) {
    requestServoDose(a, now); // cooldown prevents spam
  }
  updateServo(a, now);
}

inline const char *modeStr(Mode m) { return m == MODE_MANUAL ? "MANUAL" : "AUTO"; }
inline const char *pumpStr(PumpState p) { return p == PUMP_ON ? "ON" : "OFF"; }
inline const char *servoStr(ServoState s) { return s == SERVO_TERBUKA ? "TERBUKA" : "TERTUTUP"; }
