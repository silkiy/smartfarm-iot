import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatSerialLine, formatTelemetryLog } from "../src/lib/telemetry-log";

const soilOnlyView = {
  soilMoisturePct: 29.123,
  mode: "AUTO" as const,
  pumpState: "OFF" as const,
  servoState: "TERTUTUP" as const,
  soilOnly: true,
  waterDistanceCm: null,
  waterLevelPct: null,
};

describe("human-readable telemetry logs", () => {
  it("formats soil-only logs in plain Indonesian; no connection-specific difference", () => {
    expect(formatTelemetryLog(soilOnlyView)).toBe("Kelembapan media kering (29%) · mode AUTO · pompa OFF · sensor soil-only");
  });

  it("formats USB @JSON into human text while keeping the same `@JSON` contract", () => {
    const line = '@JSON {"soilOnly":true,"soilMoisturePct":29.12,"mode":"AUTO"}';
    expect(formatSerialLine(line)).toBe("Kelembapan media kering (29%) · mode AUTO · pompa OFF · sensor soil-only");
  });

  it("explains SENSOR_ERR instead of showing fake moisture", () => {
    expect(formatSerialLine("SENSOR_ERR avg=291 min=278 max=320 spread=42 reason=NOT_CALIBRATED"))
      .toBe("Sensor belum siap: avg=291 min=278 max=320 spread=42 reason=NOT_CALIBRATED");
  });
});

describe("uniform WiFi/USB firmware `@JSON`", () => {
  const usb = readFileSync(new URL("../firmware/esp32-soil-test/esp32-soil-test.ino", import.meta.url), "utf8");
  const wifi = readFileSync(new URL("../firmware/esp32-soil-cloud/esp32-soil-cloud.ino", import.meta.url), "utf8");

  it("USB prints exactly `@JSON soilOnly soilMoisturePct mode=AUTO`, no connection-specific extras", () => {
    expect(usb).toContain("@JSON {\\\"soilOnly\\\":true,\\\"soilMoisturePct\\\":");
    expect(usb).toContain("\\\"mode\\\":\\\"AUTO\\\"}");
    expect(usb).not.toContain("\\\"valid\\\":true}");
    expect(usb).not.toContain("\\\"raw\\\":");
    expect(usb).not.toContain("\\\"spread\\\":");
  });

  it("WiFi prints the same `@JSON` payload used for POST", () => {
    expect(wifi).toContain("Serial.println(\"@JSON \" + json);");
    expect(wifi).toContain("http.POST(json);");
    expect(wifi).toContain("{\\\"soilOnly\\\":true,\\\"soilMoisturePct\\\":");
  });
});
