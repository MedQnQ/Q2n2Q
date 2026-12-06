import { SingleQuestionView } from '@/components/portal/MiscViews';

export default async function QuestionDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SingleQuestionView qId={decodeURIComponent(id)} />;
}
