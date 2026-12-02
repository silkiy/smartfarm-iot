# ESP32 hydroponics firmware (scaffold)

**Belum di-compile/di-upload di environment ini.** Saya **tidak** punya Arduino/PlatformIO/ESP32 fisik. Verifikasi kamu di hardware. **Tidak** menyentuh backend non-IoT; hanya memakai `/api/iot/*` yang **sudah ada**.

## Hardware (sesuai `tasks/plan.md`, ESP32 38-pin)

| Komponen | Pin |
|---|---|
| HC-SR04 TRIG | **GPIO 5** |
| HC-SR04 ECHO | **GPIO 18** |
| Capacitive Soil Moisture v2.0 | **GPIO 34** (ADC1_CH6; bukan ADC2) |
| Relay HL-51 → pompa | **GPIO 26** (`RELAY_ACTIVE_LOW` sesuaikan) |
| Servo SG90 → katup | **GPIO 25** |

- **WiFi 2.4 GHz** (ESP32 tidak support 5 GHz).
- **Daya**: servo SG90 stabil 5V + ground bersama; pompa relay daya terpisah; hindari brownout.
- **Kalibrasi kelembapan**: ukur `SOIL_AIR_VALUE` (udara kering) & `SOIL_WATER_VALUE` (terendam air) di `config.h`.
- **Relay**: `RELAY_ACTIVE_LOW` sesuai modul.

## Backend yang dipakai (sudah ada di repo; tidak diubah)

- `POST /api/iot/telemetry` — header `x-api-key`, JSON `{waterDistanceCm,soilMoisturePct,pumpState,servoState,mode}`.
  - `waterDistanceCm>=0`, `soilMoisturePct 0..100`, `pumpState ON|OFF`, `servoState TERBUKA|TERTUTUP`, `mode AUTO|MANUAL`.
  - Server `ownerId`/`recordedAt`/`waterLevelPct`/`deviceId`; `waterLevelPct=clamp((15-d)/(15-5)*100,0,100)`.
- `GET /api/iot/control` — `x-api-key`, `{ok,data:{mode,desiredPumpState,triggerServoDose}}`, `no-store`.

## `x-api-key`

1. Login; **tambah perangkat** `POST /api/devices` (`name`,`macAddress`, optional `deviceId`).
2. Respons `apiKey` **sekali**; simpan di `config.h` `DEVICE_API_KEY`. Backend hanya simpan `apiKeyHash`.
3. Reset `POST /api/devices/[deviceId]/reset-key`. **Jangan commit `config.h`.**

`DEVICE_API_KEY` bukan `AUTH_SECRET` admin.

## Setup Arduino IDE

1. Pasang ESP32 board.
2. Library Manager: **ArduinoJson**, **ESP32Servo**.
3. `cp config.example.h config.h`, isi `WIFI_SSID`,`WIFI_PASSWORD`,`API_BASE_URL`,`DEVICE_API_KEY`,`API_ROOT_CA`, sesuaikan pin/kalibrasi/waktu.
4. Buka `esp32-hydroponics.ino`, compile + upload.

## Setup PlatformIO

```bash
cp config.example.h config.h   # isi nilai kamu; tidak di-commit
pio run -e esp32dev
pio run -e esp32dev -t upload
```

## **Keamanan TLS** (penting)
- `WiFiClientSecure` + **`setCACert(API_ROOT_CA)`** verifikasi server. **`setInsecure()` TIDAK dipakai.** Isi root CA PEM server API (mis. untuk domain kamu).
- **`API_BASE_URL` HTTPS.**
- `x-api-key` hanya header; **tidak di-log**; `config.h` di-gitignore.
- Local **fail-safe tidak bergantung network**.

## **Fail-safe (matching backend + plan)**
- `> TANK_CRITICAL_CM (25)` → relay **OFF** **<5s**, semua mode; dijalankan tiap `loop`, **independen network**.
- `< TANK_FULL_CM (5)` tandon penuh/blind spot **aman, tidak error**; safe `5–15`; `TANK_LOW>20`, `TANK_CRITICAL>25`.
- **Sensor tidak valid / echo timeout / tidak ada pembacaan air → pompa OFF** (unknown ≠ safe). Echo timeout HC-SR04 **tidak menggantung** (`pulseIn` bounded).
- **Tidak mengirim `waterDistanceCm=0` palsu** saat sensor invalid; telemetry **dilewati**.
- Kehilangan WiFi/jaringan **tidak** menghentikan fail-safe lokal; kontrol server tidak bisa memaksa pompa ON saat kritis (server juga `409` + `desiredPumpState=false`).

## **AUTO vs MANUAL**
- `AUTO`: siklus pompa **5m ON / 10m OFF**; backup hidrasi **2m** bila soil `<30` & air `<=25`; servo zona `>20..25`; cooldown.
- `MANUAL`: pompa ikut `desiredPumpState` dari `/api/iot/control`; kritis tetap OFF.
- Servo **90° 3s → 0° + cooldown 60s**; `triggerServoDose`.

## **Tidak termasuk**
- Compile/upload/flash sungguhan; verifikasi hardware fisik.
- `DEVICE_OFFLINE` cron Task 19 + `CRON_SECRET`.
- Perubahan backend/IoT `/api/iot/*`.

## File
`config.example.h`, `sensors.h`, `automation.h`, `network.h`, `esp32-hydroponics.ino`, `platformio.ini`, `.gitignore`. `config.h` lokal, **tidak di-commit**.
