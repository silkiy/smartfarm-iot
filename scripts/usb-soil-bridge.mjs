/**
 * usb-soil-bridge.mjs — NO Python. ESP32 USB Serial (no WiFi) -> website `soilOnly`.
 * Requires `npm install serialport`. PC has internet; ESP32 does NOT need WiFi. No pump.
 *
 * PowerShell:
 *   $env:DEVICE_API_KEY="<x-api-key>"; $env:API_BASE_URL="https://smartfarm-iot-c2hk.vercel.app"; $env:COM_PORT="COM5"
 *   npm install serialport
 *   node scripts/usb-soil-bridge.mjs
 *
 * `DEVICE_API_KEY` not printed. `POST /api/iot/telemetry {soilOnly,soilMoisturePct,mode}` + `x-api-key`.
 */
import { SerialPort } from "serialport";
import { ReadlineParser } from "@serialport/parser-readline";

const COM_PORT = process.env.COM_PORT ?? "COM5";
const BAUD = Number(process.env.BAUD ?? 115200);
const API_BASE_URL = (process.env.API_BASE_URL ?? "https://smartfarm-iot-c2hk.vercel.app").replace(/\/+$/, "");
const DEVICE_API_KEY = process.env.DEVICE_API_KEY ?? "";
const INTERVAL_MS = Number(process.env.INTERVAL_MS ?? 12000);

if (!DEVICE_API_KEY) {
  console.error("DEVICE_API_KEY env kosong. Jangan print secret.");
  process.exit(1);
}

async function postSoilOnly(soilPct) {
  const res = await fetch(`${API_BASE_URL}/api/iot/telemetry`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": DEVICE_API_KEY },
    body: JSON.stringify({ soilOnly: true, soilMoisturePct: soilPct, mode: "AUTO" }),
  });
  return res.ok;
}

const port = new SerialPort({ path: COM_PORT, baudRate: BAUD });
const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

let lastSend = 0;
console.log(`listening ${COM_PORT} @${BAUD}; forwarding soilOnly (no WiFi on ESP32, no Python)`);

parser.on("data", async (line) => {
  const text = String(line).trim();
  if (!text.startsWith("@JSON ")) return;
  let payload;
  try {
    payload = JSON.parse(text.slice("@JSON ".length));
  } catch {
    return;
  }
  if (payload.soilOnly !== true) return;
  const soilPct = typeof payload.soilMoisturePct === "number" ? Math.max(0, Math.min(100, payload.soilMoisturePct)) : null;
  if (soilPct === null) return;

  const now = Date.now();
  if (now - lastSend < INTERVAL_MS) return;
  lastSend = now;
  const ok = await postSoilOnly(soilPct).catch(() => false);
  console.log(`soil pct=${Math.round(soilPct)} -> ${ok ? "2xx" : "fail"}`); // no key
});

port.on("error", (err) => console.error("serial error", err.message));
