import { FollowUpDetailsClient } from "@/components/admin/follow-ups/FollowUpDetailsClient";

export const instant = false;

export default async function FollowUpDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <FollowUpDetailsClient id={id} />;
}
