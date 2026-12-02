#!/usr/bin/env python3
"""
usb_soil_bridge.py — ESP32 USB Serial (NO WiFi on ESP32) -> website `soilOnly`.

ESP32 prints `@JSON {"soilOnly":true,"soilMoisturePct":..,"mode":"AUTO"}` on Serial.
This PC script reads COM + forwards `POST /api/iot/telemetry` + `x-api-key`.
PC must have internet; ESP32 does NOT need WiFi. NO pump. `sensorMode=soil-only`.
`x-api-key` from env `DEVICE_API_KEY` (NOT printed). API_BASE_URL https.

Setup:
  pip install pyserial
  # register device: POST /api/devices {sensorMode:"soil-only",...} -> x-api-key once
  # env (do not commit):
  #   PowerShell: $env:DEVICE_API_KEY="..."; $env:API_BASE_URL="https://smartfarm-iot-c2hk.vercel.app"; $env:COM_PORT="COM5"
  python scripts/usb_soil_bridge.py

Only soil. No `waterDistanceCm`. No pump/servo.
"""
import json
import os
import sys
import time
import urllib.request

COM_PORT = os.environ.get("COM_PORT", "COM5")
BAUD = int(os.environ.get("BAUD", "115200"))
API_BASE_URL = os.environ.get("API_BASE_URL", "https://smartfarm-iot-c2hk.vercel.app").rstrip("/")
DEVICE_API_KEY = os.environ.get("DEVICE_API_KEY", "")
INTERVAL_S = float(os.environ.get("INTERVAL_S", "12"))  # 10-15s


def post_soil_only(soil_pct: float) -> bool:
    body = json.dumps({"soilOnly": True, "soilMoisturePct": soil_pct, "mode": "AUTO"}).encode("utf-8")
    req = urllib.request.Request(
        API_BASE_URL + "/api/iot/telemetry",
        data=body,
        method="POST",
        headers={"Content-Type": "application/json", "x-api-key": DEVICE_API_KEY},
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            return 200 <= resp.status < 300
    except Exception:
        return False


def main() -> None:
    if not DEVICE_API_KEY:
        print("DEVICE_API_KEY env kosong. Jangan print secret.", file=sys.stderr)
        sys.exit(1)

    try:
        import serial  # type: ignore
    except ImportError:
        print("pip install pyserial", file=sys.stderr)
        sys.exit(1)

    last_send = 0.0
    with serial.Serial(COM_PORT, BAUD, timeout=1) as ser:
        print(f"listening {COM_PORT} @{BAUD}; forwarding soilOnly (no WiFi on ESP32)")
        while True:
            line = ser.readline().decode("utf-8", "ignore").strip()
            if not line.startswith("@JSON "):
                continue
            try:
                payload = json.loads(line[len("@JSON "):])
            except json.JSONDecodeError:
                continue
            if payload.get("soilOnly") is not True:
                continue
            soil_pct = payload.get("soilMoisturePct")
            if not isinstance(soil_pct, (int, float)):
                continue
            soil_pct = max(0.0, min(100.0, float(soil_pct)))

            now = time.time()
            if now - last_send < INTERVAL_S:
                continue
            last_send = now
            ok = post_soil_only(soil_pct)
            # Never print DEVICE_API_KEY. Print status only.
            print(f"soil pct={soil_pct:.0f} -> {'2xx' if ok else 'fail'}")


if __name__ == "__main__":
    main()
