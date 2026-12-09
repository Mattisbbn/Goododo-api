import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Art } from '@/features/design/art';
import { Action, Copy, Screen, layout } from '@/features/design/components';

export default function Welcome() {
  return <Screen contentStyle={[layout.center, styles.content]} footer={<>
    <Action label="C’est parti" onPress={() => router.push('/onboarding/profile')} />
  </>}>
    <Art name="welcome" />
    <Copy variant="title" tone="accent">Goododo</Copy>
    <Copy variant="title" style={styles.center} accessibilityRole="header">Bienvenue ! On fait connaissance ?</Copy>
    <Copy variant="intro" tone="muted" style={styles.center}>
      6 questions, 1 minute. Pour que Goododo s’adapte à ta vie, pas l’inverse.
    </Copy>
  </Screen>;
}

const styles = StyleSheet.create({
  content: { paddingTop: 40, gap: 20 },
  center: { textAlign: 'center' },
});
