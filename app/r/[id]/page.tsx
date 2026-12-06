import { ExamResultView } from '@/components/portal/ExamsView';

export default async function ExamResultPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ExamResultView attemptId={decodeURIComponent(id)} />;
}
