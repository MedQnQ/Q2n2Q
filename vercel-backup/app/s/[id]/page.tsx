import { ListView } from '@/components/portal/ListView';

export default async function SessionDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ListView listKey={`session-${decodeURIComponent(id)}`} />;
}
