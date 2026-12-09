import '../../global.css';

import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router/stack';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Action, Copy, Screen, layout } from '@/features/design/components';
import { useDesign } from '@/features/design/theme';
import { OnboardingProvider, useOnboarding } from '@/features/onboarding/onboarding-context';

const fonts = {
  HindBold: require('../../assets/fonts/Hind-Bold.ttf'),
  InterRegular: Inter_400Regular,
  InterSemiBold: Inter_600SemiBold,
  InterBold: Inter_700Bold,
};

export default function RootLayout() {
  return <OnboardingProvider><RootStack /></OnboardingProvider>;
}

function RootStack() {
  const { completed, ready, loadError, retry } = useOnboarding();
  const { colors } = useDesign();
  const [fontsLoaded, fontError] = useFonts(fonts);

  return <View style={layout.grow}>
    <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="auth" />
      <Stack.Protected guard={!completed}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={!ready || completed}>
        <Stack.Screen name="journal" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="data-settings" />
        <Stack.Screen name="rate-night" />
        <Stack.Screen name="sleep-acoustics" />
        <Stack.Screen name="sleep-history" />
        <Stack.Screen name="sleep-history/[id]" />
      </Stack.Protected>
    </Stack>
    {(!ready || (!fontsLoaded && !fontError)) && <View style={StyleSheet.absoluteFill}>
      <Screen contentStyle={layout.center} footer={loadError ? <Action label="Réessayer" onPress={retry} /> : undefined}>
        {loadError
          ? <Copy accessibilityRole="alert">Impossible de lire tes données locales.</Copy>
          : <ActivityIndicator accessibilityLabel="Chargement" color={colors.accent} />}
      </Screen>
    </View>}
  </View>;
}
