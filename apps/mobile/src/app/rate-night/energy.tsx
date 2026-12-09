import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Action, Chip, Copy, Heading, Screen, layout } from '@/features/design/components';
import { asRating, dailyNoteId, energyLabels, factors, sleepPatterns } from '@/features/journal/journal-data';
import { RatingSlider } from '@/features/journal/rating-slider';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { toggleChoice } from '@/features/onboarding/onboarding-data';
import type { Rating } from '@/features/sleep-acoustics/acoustics-native';

export default function RateEnergy() {
  const params = useLocalSearchParams<{ date?: string; mood?: string; pattern?: string; sessionId?: string }>();
  const { consent, notes, saveNote, busy } = useOnboarding();
  const date = Number(params.date);
  const mood = asRating(params.mood);
  const id = params.sessionId ? `capture-${params.sessionId}` : dailyNoteId(date);
  const existing = notes.find(note => note.id === id);
  const [energy, setEnergy] = useState<Rating | null>(existing?.energy ?? null);
  const [tags, setTags] = useState(existing?.tags ?? []);
  const [error, setError] = useState(false);
  if (!consent.nights || !mood || !Number.isFinite(date) || date <= 0) return <Redirect href="/rate-night" />;

  async function submit(skip: boolean) {
    if (!mood) return;
    setError(false);
    try {
      await saveNote({ id, date, sessionId: params.sessionId || undefined, mood, energy: skip ? null : energy,
        pattern: sleepPatterns.find(value => value === params.pattern) ?? null, tags: skip ? [] : tags });
      router.replace({ pathname: '/rate-night/saved', params: { id } });
    } catch {
      setError(true);
    }
  }

  return <Screen onBack={() => router.back()} footer={<>
    <Action label="C’est noté" onPress={() => void submit(false)} disabled={busy || !energy} />
    <Action label="Passer cette étape" variant="text" onPress={() => void submit(true)} disabled={busy} />
  </>}>
    <Heading kicker="ÉTAPE 2 SUR 2" title="Et ton énergie, là ?" />
    <View style={layout.group}>
      <RatingSlider label="Énergie au réveil" labels={energyLabels} value={energy} onChange={setEnergy} />
      <View style={styles.ends}><Copy variant="caption" tone="muted">À plat</Copy><Copy variant="caption" tone="muted">À fond</Copy></View>
    </View>
    <Copy variant="label">Un truc à signaler ? (facultatif)</Copy>
    <View style={layout.wrap}>{factors.map(label => <Chip key={label} label={label}
      selected={tags.includes(label)} onPress={() => setTags(value => toggleChoice(value, label))} />)}</View>
    {error && <Copy tone="danger" accessibilityRole="alert">Impossible d’enregistrer ta note. Tu peux réessayer.</Copy>}
  </Screen>;
}

const styles = StyleSheet.create({
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
