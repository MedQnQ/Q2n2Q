import { SearchPageView } from '@/components/portal/MiscViews';

export default async function SearchPage({
  params
}: {
  params: Promise<{ query?: string[] }>;
}) {
  const resolved = await params;
  const q = resolved.query && resolved.query.length > 0
    ? decodeURIComponent(resolved.query.join('/'))
    : '';
  return <SearchPageView initialQuery={q} />;
}
