import { Stack } from 'expo-router/stack';

import { OnboardingProvider, useOnboarding } from '@/features/onboarding/onboarding-context';
import { AuthProvider } from '../lib/auth';

export default function RootLayout() {
  return (
    <AuthProvider>
      <OnboardingProvider>
        <RootStack />
      </OnboardingProvider>
    </AuthProvider>
  );
}

function RootStack() {
  const { completed } = useOnboarding();

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={!completed}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={completed}>
        <Stack.Screen name="profile" />
      </Stack.Protected>
    </Stack>
  );
}
