import type { Metadata } from "next";
import { UsbSoilSerial } from "@/components/devices/UsbSoilSerial";

export const metadata: Metadata = { title: "USB tanpa WiFi" };

export default function UsbSoilDashboardPage() {
  return <UsbSoilSerial />;
}
