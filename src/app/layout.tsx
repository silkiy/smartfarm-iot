import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Source_Code_Pro } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const sourceCodePro = Source_Code_Pro({
  variable: "--font-code",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Smartfarm IoT",
    template: "%s — Smartfarm IoT",
  },
  description:
    "Monitoring dan otomasi hidroponik NFT kangkung: level air tandon, kelembapan media tanam, pompa, dan dispenser nutrisi.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="id"
      className={`${inter.variable} ${plusJakarta.variable} ${sourceCodePro.variable} h-full`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-on-background antialiased">
        {children}
      </body>
    </html>
  );
}
