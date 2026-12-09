import type { Metadata } from "next";
import { StreamPlayer } from "./stream-player";

export const metadata: Metadata = {
  title: "Glasses stream",
  description: "A live view from Alexander’s glasses when he’s sharing.",
  alternates: { canonical: "/stream" },
  robots: { index: false, follow: false, noarchive: true },
};

export default function StreamPage() {
  return <StreamPlayer />;
}
