import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PatternMockup — Wallpaper Room Visualizer",
  description:
    "Upload a photo of your room and see how wallpaper patterns look on your walls with realistic perspective and lighting.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
