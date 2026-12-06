import { ExamLandingView } from '@/components/portal/ExamsView';

export default async function ExamLandingPage({
  params
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  return <ExamLandingView examKey={decodeURIComponent(key)} />;
}
