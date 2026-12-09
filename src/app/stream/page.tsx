import { permanentRedirect } from "next/navigation";

export default function StreamRedirect() {
  permanentRedirect("/live");
}
