// config.example.h — salin menjadi `config.h`. `config.h` di-gitignore; JANGAN commit WiFi pw / DEVICE_API_KEY / CA.
#pragma once

// WiFi **2.4 GHz** (ESP32 tidak 5GHz)
#define WIFI_SSID "ganti-ssid-wifi-2.4GHz"
#define WIFI_PASSWORD "ganti-password-wifi"

// Backend HTTPS
#define API_BASE_URL "https://smartfarm-iot-c2hk.vercel.app"
#define DEVICE_API_KEY "ganti-dengan-x-api-key-perangkat"   // x-api-key dari POST /api/devices (SEKALI) / reset-key

// root CA PEM server API. JANGAN `setInsecure`. (GANTI dengan CA kamu.)
#define API_ROOT_CA R"PEM(
-----BEGIN CERTIFICATE-----
GANTI-DENGAN-ROOT-CA-PEM-SERVER-API-KAMU
-----END CERTIFICATE-----
)PEM"
