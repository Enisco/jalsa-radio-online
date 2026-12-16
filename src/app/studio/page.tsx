import type { Metadata } from "next";
import StudioControl from "../../components/studio-control";

export const metadata: Metadata = {
  title: "Studio control | Jalsa Radio",
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return <StudioControl />;
}
