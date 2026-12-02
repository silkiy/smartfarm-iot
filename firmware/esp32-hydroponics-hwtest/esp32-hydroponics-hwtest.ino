// esp32-hydroponics-hwtest.ino — TEST ALAT SAJA. **NO WiFi, NO backend, NO config.h, NO x-api-key.**
// Cek sensor + relay pompa + servo + **fail-safe lokal** via Serial. Pompa OFF default.
// Hanya butuh library **ESP32Servo**. (Tidak butuh ArduinoJson / WiFi.)
//
// Pin (sama seperti firmware utama):
//   HC-SR04 TRIG GPIO5 | ECHO GPIO18 (ECHO 5V -> resistor divider/level shifter ke ESP32!)
//   Soil v2.0 AO GPIO34 (ADC1, input-only) | Relay pompa GPIO26 | Servo SG90 GPIO25
//
// KALIBRASI SOIL: lihat output `raw`. Set SOIL_AIR_VALUE saat sensor di udara kering,
//   SOIL_WATER_VALUE saat sensor terendam air. (Default 3200/1500 contoh; SESUAIKAN!)
//
// SERIAL COMMANDS (ketik di Serial Monitor 115200):
//   p = toggle pompa (HANYA kalau aman; **gagal jika >25cm / sensor invalid**; pompa daya terpisah!)
//   s = servo dose 3s (90 -> 0 + cooldown 60s)
//   r = reset pompa OFF + servo tertutup
//   h = bantuan
//
// SAFETY: `>25cm` OR sensor invalid -> pompa OFF <5s. `<5cm` valid tandon penuh aman. **Pompa tidak otomatis ON.**
#include <Arduino.h>
#include <ESP32Servo.h>

// ---- pin ----
static const int PIN_TRIG = 5;
static const int PIN_ECHO = 18;
static const int PIN_SOIL = 34;
static const int PIN_RELAY = 26;
static const int PIN_SERVO = 25;

// ---- config ----
static const bool RELAY_ACTIVE_LOW = true;   // sesuaikan modul relay
static const int SERVO_CLOSED_DEG = 0;
static const int SERVO_OPEN_DEG = 90;
static const unsigned long SERVO_DURATION_MS = 3000;
static const unsigned long SERVO_COOLDOWN_MS = 60000;

static const int SOIL_AIR_VALUE = 3200;      // raw udara kering -> SESUAIKAN
static const int SOIL_WATER_VALUE = 1500;    // raw terendam air -> SESUAIKAN

static const float TANK_FULL_CM = 5.0f;
static const float TANK_EMPTY_CM = 15.0f;
static const float TANK_CRITICAL_CM = 25.0f;

static const int SENSOR_SAMPLES = 5;
static const unsigned long ECHO_TIMEOUT_US = 25000UL;

Servo servo;

bool pumpOn = false;
bool servoOpen = false;
unsigned long servoCloseAtMs = 0;
unsigned long servoCooldownUntilMs = 0;

float clampf(float v, float lo, float hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

void relayWritePump(bool on) {
  // runtime if (NOT #if): RELAY_ACTIVE_LOW is a const bool here, not a preprocessor macro.
  if (RELAY_ACTIVE_LOW) digitalWrite(PIN_RELAY, on ? LOW : HIGH);
  else digitalWrite(PIN_RELAY, on ? HIGH : LOW);
}

void servoWrite(bool open) {
  servo.write(open ? SERVO_OPEN_DEG : SERVO_CLOSED_DEG);
}

float readDistanceOnceCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  unsigned long durationUs = pulseIn(PIN_ECHO, HIGH, ECHO_TIMEOUT_US);
  if (durationUs == 0) return NAN;
  float cm = (float)durationUs / 58.0f;
  if (!isfinite(cm) || cm < 0.0f) return NAN;
  return cm;
}

float readWaterDistanceCm(bool &valid) {
  float samples[SENSOR_SAMPLES];
  int n = 0;
  for (int i = 0; i < SENSOR_SAMPLES; i++) {
    float v = readDistanceOnceCm();
    if (isfinite(v)) samples[n++] = v;
    delay(5);
  }
  if (n == 0) { valid = false; return NAN; }
  // simple sort
  for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) if (samples[j] < samples[i]) { float t = samples[i]; samples[i] = samples[j]; samples[j] = t; }
  valid = true;
  return samples[n / 2];
}

float readSoilMoisturePct(int &rawOut) {
  long raw = analogRead(PIN_SOIL);
  rawOut = (int)raw;
  float span = (float)(SOIL_AIR_VALUE - SOIL_WATER_VALUE);
  if (span == 0.0f) return 0.0f;
  float pct = ((float)(SOIL_AIR_VALUE - raw) / span) * 100.0f;
  return clampf(pct, 0.0f, 100.0f);
}

float waterLevelPct(float distanceCm, bool valid) {
  if (!valid || !isfinite(distanceCm)) return 0.0f;
  float span = TANK_EMPTY_CM - TANK_FULL_CM;
  if (span <= 0.0f) return 0.0f;
  return clampf(((TANK_EMPTY_CM - distanceCm) / span) * 100.0f, 0.0f, 100.0f);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_SOIL, INPUT);            // ADC1; bukan ADC2
  pinMode(PIN_RELAY, OUTPUT);
  relayWritePump(false);               // pompa OFF di boot
  servo.attach(PIN_SERVO);
  servoWrite(false);
  pumpOn = false;
  servoOpen = false;
  Serial.println("HW TEST (no WiFi). Commands: p=pump s=servo r=reset h=help. Pump OFF. Pompa daya terpisah!");
}

void applyFailSafe(bool waterValid, float waterDistanceCm) {
  bool unsafe = !waterValid || !isfinite(waterDistanceCm) || waterDistanceCm > TANK_CRITICAL_CM;
  if (unsafe && pumpOn) { pumpOn = false; relayWritePump(false); }
  if (unsafe) relayWritePump(false);   // force OFF
}

void handleSerial(bool waterValid, float waterDistanceCm) {
  while (Serial.available()) {
    char c = (char)Serial.read();
    if (c == 'h') Serial.println("commands: p pump, s servo, r reset, h help");
    if (c == 'r') { pumpOn = false; relayWritePump(false); servoOpen = false; servoWrite(false); servoCloseAtMs=0; Serial.println("reset"); }
    if (c == 'p') {
      bool unsafe = !waterValid || !isfinite(waterDistanceCm) || waterDistanceCm > TANK_CRITICAL_CM;
      if (!pumpOn && unsafe) { Serial.println("PUMP DENIED: >25cm or sensor invalid"); }
      else { pumpOn = !pumpOn; relayWritePump(pumpOn); Serial.printf("pump %s\n", pumpOn ? "ON" : "OFF"); }
    }
    if (c == 's') {
      unsigned long now = millis();
      if (!servoOpen && now >= servoCooldownUntilMs) {
        servoOpen = true; servoWrite(true); servoCloseAtMs = now + SERVO_DURATION_MS; Serial.println("servo open 3s");
      }
    }
  }
}

void loop() {
  unsigned long now = millis();

  bool waterValid = false;
  float waterDistanceCm = readWaterDistanceCm(waterValid);
  int soilRaw = 0;
  float soilPct = readSoilMoisturePct(soilRaw);

  // servo auto close
  if (servoOpen && servoCloseAtMs != 0 && now >= servoCloseAtMs) {
    servoOpen = false; servoWrite(false); servoCloseAtMs = 0; servoCooldownUntilMs = now + SERVO_COOLDOWN_MS;
  }

  // FAIL-SAFE always; user pump toggle still cannot beat safety.
  applyFailSafe(waterValid, waterDistanceCm);
  handleSerial(waterValid, waterDistanceCm);
  applyFailSafe(waterValid, waterDistanceCm); // re-apply after serial input

  Serial.printf("d=%.1fcm valid=%d pct=%.0f%% soil=%.0f%% raw=%d pump=%s servo=%s\n",
                waterDistanceCm, waterValid ? 1 : 0, waterLevelPct(waterDistanceCm, waterValid),
                soilPct, soilRaw, pumpOn ? "ON" : "OFF", servoOpen ? "TERBUKA" : "TERTUTUP");

  delay(300);
}
