import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const firmware = readFileSync(new URL("../firmware/esp32-soil-test/esp32-soil-test.ino", import.meta.url), "utf8");
const appShell = readFileSync(new URL("../src/components/layout/AppShell.tsx", import.meta.url), "utf8");

describe("USB soil-only firmware", () => {
  it("is no-WiFi, no-pump, no-secret USB serial", () => {
    expect(firmware).toContain("Serial.begin(115200);");
    expect(firmware).toContain("pinMode(PIN_SOIL, INPUT);");
    expect(firmware).toContain("analogReadResolution(12);");
    expect(firmware).toContain("ADC_11db");
    expect(firmware).not.toContain("WiFi.h");
    expect(firmware).not.toContain("WiFiClient");
    expect(firmware).not.toContain("HTTPClient");
    expect(firmware).not.toContain("setInsecure");
    expect(firmware).not.toContain("DEVICE_API_KEY");
    expect(firmware).not.toContain("x-api-key");
    expect(firmware).not.toContain("digitalWrite");
    expect(firmware).not.toContain("PIN_RELAY");
    expect(firmware).not.toContain("PIN_SERVO");
  });

  it("emits valid @JSON soilOnly only; no water or actuator fields; no fabricated calibration", () => {
    expect(firmware).toContain("@JSON ");
    expect(firmware).toContain("soilOnly");
    expect(firmware).toContain("soilMoisturePct");
    expect(firmware).toContain("mode");
    expect(firmware).toContain("AUTO");
    expect(firmware).toContain("SENSOR_ERR");
    expect(firmware).toContain("SOIL_CALIBRATED=false");
    expect(firmware).not.toContain("waterDistanceCm");
    expect(firmware).not.toContain("waterLevelPct");
    expect(firmware).not.toContain("TANK_");
    expect(firmware).not.toContain("pumpState");
    expect(firmware).not.toContain("servoState");
    expect(firmware).not.toContain("SOIL_AIR_VALUE=3200");
    expect(firmware).not.toContain("SOIL_WATER_VALUE=1500");
  });

  it("adds a no-WiFi USB menu item", () => {
    expect(appShell).toContain('href: "/dashboard/usb-soil"');
    expect(appShell).toContain("USB tanpa WiFi");
    expect(appShell).toContain('"/dashboard/usb-soil": "Koneksi USB"');
  });
});
