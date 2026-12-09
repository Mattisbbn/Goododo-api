import { Link } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/features/design/pressable';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Art } from '@/features/design/art';
import { Copy, Panel, layout } from '@/features/design/components';
import { useDesign } from '@/features/design/theme';
import { energyLabels as journalEnergy, moods } from '@/features/journal/journal-data';
import { useOnboarding } from '@/features/onboarding/onboarding-context';

import { acousticsAvailable, sessionStore, type SessionSummary } from './acoustics-native';
import { energyLabels, moodIcons, moodLabels, palette, qualityLabels, recordingDate, recordingHours,
  timecode, type Palette } from './presentation';
import { Control } from './timeline';

function NightRow({ night, colors }: { night: SessionSummary; colors: Palette }) {
  const { notes } = useOnboarding();
  const note = notes.find(entry => entry.sessionId === night.id);
  const { sleepQuality, wakeMood, wakeEnergy, comment } = night.evaluation ?? {};
  const rated = sleepQuality != null || wakeMood != null || wakeEnergy != null || Boolean(comment);
  return <Link href={{ pathname: '/sleep-history/[id]', params: { id: night.id } }} asChild>
    <Pressable accessibilityRole="button">
      <Panel>
      <Copy variant="card">{recordingDate(night)}</Copy>
      <Copy tone="muted">{recordingHours(night)}</Copy>
      <Copy tone="muted">Durée enregistrée · {timecode(night.duration)}</Copy>
      <View style={[styles.ratings, { borderTopColor: colors.line }]}>
        {note ? <>
          <Copy>Qualité · {moods[note.mood - 1].label}</Copy>
          {note.energy !== null && <Copy>Énergie · {journalEnergy[note.energy - 1]}</Copy>}
        </> : rated ? <>
          <Text style={{ color: colors.text }}>Qualité · {sleepQuality == null ? '—' : qualityLabels[sleepQuality - 1]}</Text>
          <Text accessibilityLabel={`Humeur : ${wakeMood == null ? 'non renseignée' : moodLabels[wakeMood - 1]}`}
            style={{ color: colors.text }}>Humeur · {wakeMood == null ? '—' : moodIcons[wakeMood - 1]}</Text>
          <Text style={{ color: colors.text }}>Énergie · {wakeEnergy == null ? '—' : energyLabels[wakeEnergy - 1]}</Text>
        </> : <Text style={{ color: colors.muted }}>Nuit non évaluée</Text>}
      </View>
      </Panel>
    </Pressable>
  </Link>;
}

export function SleepHistoryScreen() {
  const { light } = useDesign();
  const dark = !light;
  const colors = palette(dark);
  const [nights, setNights] = useState<SessionSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const focused = useIsFocused();

  useEffect(() => {
    if (!focused || !acousticsAvailable) return;
    let active = true;
    void sessionStore.history().then(
      data => {
        if (!active) return;
        setNights(data);
        setFailed(false);
      },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [attempt, focused]);

  return <SafeAreaView style={[styles.page, { backgroundColor: colors.page }]}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <FlatList data={nights ?? []} keyExtractor={night => night.id} contentContainerStyle={styles.content}
      ListHeaderComponent={<View style={styles.header}>
        <Link href="/journal" dismissTo asChild><Pressable accessibilityRole="button" accessibilityLabel="Retour au journal"
          style={[layout.center, styles.back]}>
          <Art name={light ? 'back-light' : 'back'} />
        </Pressable></Link>
        <Copy variant="title" accessibilityRole="header">Historique du sommeil</Copy>
        {failed && <>
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>Impossible de charger l’historique.</Text>
          <Control colors={colors} title="Réessayer" onPress={() => setAttempt(value => value + 1)} />
        </>}
      </View>}
      ListEmptyComponent={failed ? undefined : <Text style={{ color: colors.muted }}>
        {!acousticsAvailable ? 'L’historique est disponible dans l’application Goododo iOS ou Android.'
          : nights === null ? 'Chargement…' : 'Aucune nuit enregistrée.'}
      </Text>}
      renderItem={({ item }) => <NightRow night={item} colors={colors} />} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 34, gap: 12, width: '100%', maxWidth: 760, alignSelf: 'center' },
  header: { gap: 8, alignItems: 'flex-start' },
  back: { width: 48, height: 48, marginLeft: -12 },
  ratings: { gap: 3, marginTop: 4, borderTopWidth: 1, paddingTop: 8 },
});
