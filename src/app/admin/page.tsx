import type { Metadata } from "next";
import { AdminPanel } from "@/components/admin/admin-panel";

export const metadata: Metadata = {
  title: "Administración de altas · VoleyCat",
  description: "Aprueba o rechaza las cuentas que solicitan acceso a la plataforma.",
};

export default function AdminPage() {
  return <AdminPanel />;
}
