import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Art } from '@/features/design/art';
import { Action, Copy, Screen, layout } from '@/features/design/components';
import { radius, spacing, useDesign } from '@/features/design/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { getSleeperProfile } from '@/features/onboarding/sleeper-profile';

export default function SleeperProfile() {
  const { data } = useOnboarding();
  const { colors } = useDesign();
  if (!data.age || !data.gender) return <Redirect href="/onboarding/profile" />;
  const { title, description } = getSleeperProfile(data);

  return <Screen onBack={() => router.back()} footer={<Action label="Continuer" onPress={() => router.push('/onboarding/account')} />}>
    <Copy variant="eyebrow" tone="accent">TON PROFIL DE DORMEUR</Copy>
    <View style={styles.reveal}>
      <Art name="profile" />
      <View style={[styles.profileCard, { backgroundColor: colors.pink, borderColor: colors.onLime }]}>
        <Copy variant="eyebrow" tone="onLime">TU ES…</Copy>
        <Copy variant="card" tone="onLime" accessibilityRole="header">{title}</Copy>
        <Copy tone="onLime">{description}</Copy>
      </View>
    </View>
    <Copy variant="card">Ce que tu peux faire dans Goododo</Copy>
    {['Noter ta nuit, même si tu as dormi en plusieurs fois.',
      'Repérer les moments où tu manques d’énergie.', 'Retrouver tes nuits dans ton journal.'].map(item =>
      <View key={item} style={[layout.row, styles.benefit]}>
        <Art name="check-line" tintColor={colors.accent} />
        <Copy tone="muted" style={layout.grow}>{item}</Copy>
      </View>)}
    <Copy variant="label" tone="accent">Pas de score. Jamais.</Copy>
  </Screen>;
}

const styles = StyleSheet.create({
  reveal: { alignItems: 'center' },
  profileCard: { alignSelf: 'stretch', marginTop: -24, minHeight: 128, padding: spacing.lg, gap: spacing.sm,
    borderRadius: radius.lg, borderWidth: 1.5, transform: [{ rotate: '2deg' }] },
  benefit: { alignItems: 'flex-start' },
});
