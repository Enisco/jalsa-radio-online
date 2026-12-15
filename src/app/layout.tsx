import type { Metadata, Viewport } from "next";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import "../App.css";
import "../index.css";

export const metadata: Metadata = {
  title: "Jalsa Nigeria Radio | Live Broadcasting",
  description:
    "Bringing the Jalsa Nigeria experience to you LIVE, anywhere you are in the world",
  icons: { icon: { url: "/logo.png", type: "image/png" } },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div id="root">{children}</div>
      </body>
    </html>
  );
}
