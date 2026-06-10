import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chronicle AI — Autonomous Incident Commander",
  description: "Chronicle AI uses agentic Splunk intelligence to investigate incidents, surface root causes, and auto-generate post-mortems — in minutes, not hours.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
