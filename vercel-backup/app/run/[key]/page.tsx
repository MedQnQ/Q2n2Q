import { ExamRunView } from '@/components/portal/ExamsView';

export default async function ExamRunPage({
  params
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  return <ExamRunView examKey={decodeURIComponent(key)} />;
}
