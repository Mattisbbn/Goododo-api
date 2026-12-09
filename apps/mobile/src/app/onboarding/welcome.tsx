import { router } from 'expo-router';

import { OnboardingLayout } from '@/features/onboarding/components/onboarding-layout';

export default function WelcomeScreen() {
  return (
    <OnboardingLayout
      step="/onboarding/welcome"
      title="Mieux dormir, à votre rythme."
      subtitle="Des conseils adaptés à votre quotidien."
      primary={{ label: 'Commencer', onPress: () => router.navigate('/onboarding/profile') }}
    />
  );
}
