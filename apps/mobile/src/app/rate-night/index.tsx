import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Art } from '@/features/design/art';
import { Action, Chip, Copy, Heading, Screen, layout } from '@/features/design/components';
import { radius, spacing, useDesign } from '@/features/design/theme';
import { dailyNoteId, moods, sleepPatterns } from '@/features/journal/journal-data';
import { RatingSlider } from '@/features/journal/rating-slider';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import type { Rating } from '@/features/sleep-acoustics/acoustics-native';

export default function RateNight() {
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const { colors } = useDesign();
  const { notes, consent } = useOnboarding();
  const [date] = useState(Date.now);
  const id = sessionId ? `capture-${sessionId}` : dailyNoteId(date);
  const note = notes.find(item => item.id === id);
  const [mood, setMood] = useState<Rating>(note?.mood ?? 3);
  const [pattern, setPattern] = useState<string | null>(note?.pattern ?? null);
  if (!consent.nights) return <Redirect href="/data-settings" />;

  function next() {
    router.push({ pathname: '/rate-night/energy', params: {
      date: String(note?.date ?? date), mood: String(mood), pattern: pattern ?? '', sessionId: sessionId ?? '',
    } });
  }

  const selected = moods[mood - 1];
  return <Screen close onBack={() => router.canGoBack() ? router.back() : router.replace('/journal')}
    footer={<Action label="Suivant" onPress={next} />}>
    <Heading kicker="ÉTAPE 1 SUR 2" title="Comment était ta nuit ?" description="Fais glisser le curseur pour choisir." />
    <View style={styles.mood}>
      <View style={[layout.center, styles.face, { backgroundColor: colors.violet }]}>
        <Art name={selected.icon} tintColor={colors.onViolet} />
      </View>
      <Copy variant="label">{selected.label}</Copy>
    </View>
    <View style={layout.group}>
      <RatingSlider label="Comment était ta nuit ?" labels={moods.map(option => option.label)}
        value={mood} onChange={setMood} joined />
      <View style={styles.ends}>
        <Copy variant="caption" tone="muted">{moods[0].label}</Copy>
        <Copy variant="caption" tone="muted">{moods[moods.length - 1].label}</Copy>
      </View>
    </View>
    <Copy variant="label">Tu as dormi en plusieurs fois ?</Copy>
    <View style={layout.wrap}>{sleepPatterns.map(value => <Chip key={value} label={value} selected={value === pattern}
      onPress={() => setPattern(previous => previous === value ? null : value)} />)}</View>
  </Screen>;
}

const styles = StyleSheet.create({
  mood: { alignItems: 'center', gap: spacing.sm },
  face: { width: 64, height: 64, borderRadius: radius.pill },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
