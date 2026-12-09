import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Art } from '@/features/design/art';
import { Action, Copy, Panel, Screen, layout } from '@/features/design/components';
import { radius, useDesign } from '@/features/design/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';

export default function NightSaved() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes } = useOnboarding();
  const { colors } = useDesign();
  const note = notes.find(item => item.id === id);
  if (!note) return <Redirect href="/journal" />;
  return <Screen contentStyle={styles.centered}
    footer={<Action label="Retour à l’accueil" onPress={() => router.dismissTo('/journal')} />}>
    <View style={[layout.center, styles.check, { backgroundColor: colors.lime }]}><Art name="check-big" /></View>
    <Copy variant="title" accessibilityRole="header" style={styles.center}>Nuit notée.</Copy>
    <Copy variant="intro" tone="muted" style={styles.center}>Même la toute petite compte.</Copy>
    <Panel>
      <Copy variant="eyebrow" tone="accent">ET DEMAIN ?</Copy>
      <Copy variant="card">Rien à faire si tu oublies</Copy>
      <Copy tone="muted">Tu notes quand tu peux.</Copy>
    </Panel>
    <Panel>
      <Copy variant="eyebrow" tone="accent">POUR AUJOURD’HUI</Copy>
      <Copy variant="card">{note.energy !== null && note.energy <= 2 ? 'Une courte sieste ?' : 'Ton journal est à jour'}</Copy>
      <Copy tone="muted">{note.energy !== null && note.energy <= 2
        ? 'Si ton emploi du temps le permet, prends un moment pour te reposer.'
        : 'Tu peux retrouver ta note dans le journal.'}</Copy>
    </Panel>
  </Screen>;
}

const styles = StyleSheet.create({
  centered: { justifyContent: 'center' },
  check: { alignSelf: 'center', width: 96, height: 96, borderRadius: radius.pill },
  center: { textAlign: 'center' },
});
