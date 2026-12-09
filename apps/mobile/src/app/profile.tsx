import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useOnboardingColors } from '@/features/onboarding/components/onboarding-button';
import { OnboardingFooter } from '@/features/onboarding/components/onboarding-layout';
import { OnboardingSummary } from '@/features/onboarding/components/onboarding-summary';
import { useOnboarding } from '@/features/onboarding/onboarding-context';

export default function ProfileRoute() {
  const { data, reset } = useOnboarding();
  const { foreground, background } = useOnboardingColors();
  const [confirming, setConfirming] = useState(false);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background }}>
      <StatusBar style="auto" />
      <View style={styles.frame}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={[styles.title, { color: foreground }]}>Mon profil</Text>
          {confirming ? (
            <Text accessibilityRole="alert" style={{ color: foreground }}>
              Toutes vos réponses d’onboarding seront effacées et vous reviendrez à l’écran de bienvenue.
            </Text>
          ) : <OnboardingSummary data={data} />}
        </ScrollView>
        {confirming ? (
          <OnboardingFooter
            primary={{ label: 'Tout effacer', onPress: reset }}
            secondary={{ label: 'Annuler', onPress: () => setConfirming(false) }}
          />
        ) : (
          <OnboardingFooter
            primary={{ label: 'Supprimer mes réponses', onPress: () => setConfirming(true) }}
            onBack={() => router.dismissTo('/')}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  content: { padding: 24, gap: 20 },
  title: { fontSize: 24, fontWeight: '600' },
});
