import { ListView } from '@/components/portal/ListView';

export default async function FilteredListPage({
  params
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  return <ListView listKey={decodeURIComponent(key)} />;
}
