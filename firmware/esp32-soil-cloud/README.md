# ESP32 soil-only → website (Option A)

**Only soil moisture.** No pump, no servo, no HC-SR04, no `waterDistanceCm`, **no water fail-safe.** `sensorMode=soil-only`.

**Karena tidak ada sensor level air, tidak ada `>25cm` pengaman pompa; pompa DILARANG.**

## Requires
- **WiFi 2.4 GHz** (tidak ada WiFi → tidak tersambung ke website).
- **HTTPS** `setCACert(API_ROOT_CA)`, **tidak `setInsecure`.**
- ESP32 Arduino bawaan `WiFi`,`WiFiClientSecure`,`HTTPClient`. **Tidak butuh library tambahan.**

## Setup
1. `cp config.example.h config.h`; isi `WIFI_SSID`(2.4),`WIFI_PASSWORD`,`API_BASE_URL`,`DEVICE_API_KEY`,`API_ROOT_CA`. `config.h` **jangan commit.**
2. **Daftar perangkat** `POST /api/devices` (session): `{name, macAddress, sensorMode:"soil-only"}`. Simpan **x-api-key sekali**.
3. **Calibrate** `SOIL_AIR_VALUE`(udara kering)/`SOIL_WATER_VALUE`(terendam air) dari `raw`.
4. Arduino IDE open `esp32-soil-cloud.ino`, compile, upload, **Serial 115200.**

**Kirim** `POST /api/iot/telemetry` + `x-api-key`: `{soilOnly:true,soilMoisturePct,mode:"AUTO"}`. **No `waterDistanceCm`,`pumpState`,`servoState`.** `soilMoisturePct` `0..100`.

**GPIO34** ADC1 input-only. VCC/GND.

**MEDIA_DRY<30.** No `TANK_*`. No pump.

**Tidak di-compile. Tidak print secret.**
