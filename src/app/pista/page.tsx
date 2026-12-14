import type { Metadata } from "next";
import { GuestMatch } from "@/components/guest/guest-match";

export const metadata: Metadata = {
  title: "Pista rápida · VoleyCat",
  description:
    "Prueba la pista de VoleyCat sin cuenta: marcador, rotaciones, cambios y estadísticas, con exportación a Excel.",
};

export default function GuestPistaPage() {
  return <GuestMatch />;
}
