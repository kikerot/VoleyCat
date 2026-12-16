"use client";

import { useParams } from "next/navigation";
import { TeamDetail } from "@/components/team/team-detail";

export default function TeamDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <TeamDetail teamId={id} />;
}
