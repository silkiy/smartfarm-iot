// config.example.h — salin menjadi `config.h` dan isi nilai kamu sendiri.
// `config.h` di-gitignore; JANGAN commit WiFi password / DEVICE_API_KEY / root CA rahasia.
#pragma once

// ---- WiFi (WAJIB 2.4 GHz untuk ESP32; bukan 5 GHz) ----
#define WIFI_SSID "ganti-ssid-wifi-2.4GHz"
#define WIFI_PASSWORD "ganti-password-wifi"

// ---- Backend API (app kamu; HTTPS) ----
#define API_BASE_URL "https://smartfarm-iot-c2hk.vercel.app"
// x-api-key ESP32 dari `POST /api/devices` (ditampilkan SEKALI) / reset-key. Bukan AUTH_SECRET admin.
#define DEVICE_API_KEY "ganti-dengan-x-api-key-perangkat"

// ---- TLS ----
// Pastikan verifikasi sertifikat. Isi root CA (PEM) server API. JANGAN pakai `setInsecure()` di produksi.
#define API_ROOT_CA R"PEM(
-----BEGIN CERTIFICATE-----
GANTI-DENGAN-ROOT-CA-PEM-SERVER-API-KAMU
-----END CERTIFICATE-----
)PEM"

// ---- Pin (ESP32 38-pin) ----
#define PIN_TRIG 5     // HC-SR04 TRIG
#define PIN_ECHO 18    // HC-SR04 ECHO
#define PIN_SOIL 34    // Capacitive Soil Moisture v2.0 (ADC1_CH6)
#define PIN_RELAY 26   // Relay HL-51 -> pompa air
#define PIN_SERVO 25   // Servo SG90 -> katup nutrisi

// Relay active-low umum. Sesuaikan modul kamu.
#define RELAY_ACTIVE_LOW true

// Servo
#define SERVO_CLOSED_DEG 0
#define SERVO_OPEN_DEG 90

// Kalibrasi kelembapan tanah (ADC raw). Ukur udara kering vs air, sesuaikan!
#define SOIL_AIR_VALUE 3200   // raw saat sensor di udara (kering)
#define SOIL_WATER_VALUE 1500 // raw saat sensor terendam air

// ---- Waktu (ms) ----
#define TELEMETRY_INTERVAL_MS 12000UL  // 10–15 s
#define CONTROL_POLL_MS 4000UL         // <= 5 s
#define SERVO_DURATION_MS 3000UL       // 3 s
#define SERVO_COOLDOWN_MS 60000UL      // 60 s
#define PUMP_AUTO_ON_MS 300000UL       // AUTO 5 menit ON
#define PUMP_AUTO_OFF_MS 600000UL      // AUTO 10 menit OFF
#define PUMP_BACKUP_MS 120000UL        // backup hidrasi 2 menit saat soil<30 & air<=25
#define FAILSAFE_MAX_MS 5000UL         // fail-safe < 5 detik

// ---- Ambang (cm / %) ----
#define TANK_FULL_CM 5.0f
#define TANK_EMPTY_CM 15.0f
#define TANK_LOW_CM 20.0f
#define TANK_CRITICAL_CM 25.0f         // > 25 cm -> pompa OFF (fail-safe)
#define SERVO_ZONE_LOW_CM 20.0f        // zona servo (>20..25)
#define MEDIA_DRY_PCT 30.0f

// ---- Sensor filtering ----
#define SENSOR_SAMPLES 5
#define ECHO_TIMEOUT_US 25000UL        // timeout echo HC-SR04; tidak menggantung
