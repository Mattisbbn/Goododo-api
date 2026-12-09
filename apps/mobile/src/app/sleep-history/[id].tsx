import { useLocalSearchParams } from 'expo-router';

import { AcousticScreen } from '@/features/sleep-acoustics/acoustic-screen';

export default function SleepNightRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AcousticScreen sessionId={id} />;
}
