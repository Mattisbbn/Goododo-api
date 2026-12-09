import { HomeScreen } from '@/features/journal/home-screen';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import WelcomeScreen from '@/features/onboarding/welcome-screen';

export default function HomeRoute() {
  const { completed, ready } = useOnboarding();
  if (!ready) return null;
  return completed ? <HomeScreen /> : <WelcomeScreen />;
}
