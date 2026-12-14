import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Instrument_Sans, Lexend, Red_Hat_Mono } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { AuthProvider } from "@/components/auth/auth-provider";
import { SeedGate } from "@/components/seed-gate";
import { PwaRegistration } from "@/components/pwa-registration";
import "./globals.css";

const lexend = Lexend({
  variable: "--font-lexend",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const redHat = Red_Hat_Mono({
  variable: "--font-redhat",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "VAO Ontinyent Voley · Control de banquillo",
  description:
    "Anotación de partidos de voleibol en directo: pista, rotaciones, cambios, marcador y estadísticas.",
  appleWebApp: { capable: true, title: "VoleyCat" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#5A0852",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${lexend.variable} ${instrument.variable} ${redHat.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <PwaRegistration />
        <AuthProvider>
          <SeedGate>
            <Suspense fallback={null}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </SeedGate>
        </AuthProvider>
      </body>
    </html>
  );
}
