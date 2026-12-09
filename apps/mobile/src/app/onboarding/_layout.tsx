import { Stack } from 'expo-router/stack';

export default function OnboardingStack() {
  return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
}
