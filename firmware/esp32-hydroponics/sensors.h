// sensors.h — HC-SR04 + Capacitive Soil Moisture v2.0. No heap in hot path.
#pragma once
#include <Arduino.h>
#include <algorithm>
#include "config.h"

struct SensorReadings {
  float waterDistanceCm; // NaN if echo timeout / invalid
  float soilMoisturePct; // 0..100
  bool waterValid;       // echo received
};

inline float clampf(float v, float lo, float hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

// Single HC-SR04 ping in cm; returns NaN on echo timeout (never hangs; bounded pulseIn).
inline float readDistanceOnceCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  unsigned long durationUs = pulseIn(PIN_ECHO, HIGH, ECHO_TIMEOUT_US);
  if (durationUs == 0) return NAN; // timeout; no infinite wait

  float cm = (float)durationUs / 58.0f;
  if (!isfinite(cm) || cm < 0.0f) return NAN;
  return cm;
}

// Median-filtered distance (robust to outliers); NaN if no valid sample.
inline float readWaterDistanceCm() {
  float samples[SENSOR_SAMPLES];
  int n = 0;
  for (int i = 0; i < SENSOR_SAMPLES; i++) {
    float v = readDistanceOnceCm();
    if (isfinite(v)) samples[n++] = v;
    delay(5);
  }
  if (n == 0) return NAN;
  std::sort(samples, samples + n);
  return samples[n / 2];
}

// Capacitive soil moisture -> 0..100%. Raw higher = drier (ADC1; sensor NOT on ADC2).
inline float readSoilMoisturePct() {
  long raw = analogRead(PIN_SOIL);
  float span = (float)(SOIL_AIR_VALUE - SOIL_WATER_VALUE);
  if (span == 0.0f) return 0.0f;
  float pct = ((float)(SOIL_AIR_VALUE - raw) / span) * 100.0f;
  return clampf(pct, 0.0f, 100.0f);
}

inline SensorReadings readSensors() {
  SensorReadings r;
  r.waterDistanceCm = readWaterDistanceCm();
  r.waterValid = isfinite(r.waterDistanceCm);
  r.soilMoisturePct = readSoilMoisturePct();
  return r;
}

// `<5` blind spot/full safe; not an error. WaterLevelPct matches server D3.
inline float waterLevelPct(float distanceCm) {
  if (!isfinite(distanceCm)) return 0.0f;
  float span = TANK_EMPTY_CM - TANK_FULL_CM;
  if (span <= 0.0f) return 0.0f;
  return clampf(((TANK_EMPTY_CM - distanceCm) / span) * 100.0f, 0.0f, 100.0f);
}

// Critical = valid reading AND distance > 25. `<5` valid blind spot/full safe; `>25` pump OFF.
inline bool tankCritical(const SensorReadings &r) {
  return r.waterValid && isfinite(r.waterDistanceCm) && r.waterDistanceCm > TANK_CRITICAL_CM;
}

// Pump UNSAFE to run: critical `>25` OR invalid/no echo (unknown != safe). `<5` valid full safe.
// (backend hanya kirim `waterDistanceCm` valid; hardware lokal tetap safe-closed.)
inline bool pumpUnsafe(const SensorReadings &r) {
  if (!r.waterValid || !isfinite(r.waterDistanceCm)) return true; // no reliable water reading -> OFF
  return r.waterDistanceCm > TANK_CRITICAL_CM;
}

inline void sensorsBegin() {
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_SOIL, INPUT);
  // ADC1; do not enable WiFi ADC2 on this pin.
}
