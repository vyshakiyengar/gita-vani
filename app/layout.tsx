import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gita Vani (ಗೀತಾ ವಾಣಿ) - Interactive Bhagavad Gita for Grandmother",
  description: "A simple, voice-enabled Kannada companion grounded in the wisdom of the Bhagavad Gita, designed with highly accessible interfaces for grandmothers.",
  applicationName: "Gita Vani",
  keywords: ["Bhagavad Gita", "Kannada Voice Agent", "Krishna Voice", "Spiritual AI", "Elderly Friendly App"],
  authors: [{ name: "Antigravity AI" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="kn">
      <body>
        {children}
      </body>
    </html>
  );
}
