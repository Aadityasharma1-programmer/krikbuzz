'use client';

import { useParams } from 'next/navigation';
import { MatchCentreView } from '@/components/MatchCentreView';

export default function MatchDetailPage() {
  const params = useParams<{ id: string }>();
  return <MatchCentreView matchId={params?.id || 'demo'} />;
}
