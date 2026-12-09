import type { Metadata } from "next";
import { whiteRoomFonts } from "@/styles/brand-fonts";
import { StreamPlayer } from "./stream-player";

export const metadata: Metadata = {
  title: "Live from my glasses",
  description: "A live view from Alexander’s glasses when he’s sharing.",
  alternates: { canonical: "/live" },
  openGraph: { title: "Live from my glasses", url: "/live", description: "A live view from Alexander’s glasses when he’s sharing." },
  robots: { index: false, follow: false, noarchive: true },
};

export default function StreamPage() {
  return <div className={`${whiteRoomFonts} brand-theme`}><StreamPlayer /></div>;
}
