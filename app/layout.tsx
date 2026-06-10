import type { Metadata, Viewport } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import Providers from "./providers";
import "./globals.css";

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const NAME = process.env.NEXT_PUBLIC_ASSISTANT_NAME ?? "SUNNY";

export const metadata: Metadata = {
  title: `${NAME} — Voice Assistant`,
  description: `${NAME}: a voice-first AI assistant for your calendar, email, notes and research.`,
};

export const viewport: Viewport = {
  themeColor: "#0b0603",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`}>
      <body className="font-display text-slate-200 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
