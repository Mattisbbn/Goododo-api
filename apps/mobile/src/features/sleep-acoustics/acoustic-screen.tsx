import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { acousticsAvailable } from './acoustics-native';
import { palette, timecode, type Palette } from './presentation';
import { Control, Timeline } from './timeline';
import { useAcousticSession } from './use-acoustic-session';

const phaseLabels = {
  idle: 'Inactif',
  starting: 'Démarrage',
  recording: 'En cours',
  stopping: 'Finalisation',
};

const permissionLabels = {
  unknown: 'À autoriser',
  granted: 'Autorisé',
  denied: 'Refusé',
  blocked: 'Bloqué dans les réglages',
};

const stopLabels = {
  stopped: '',
  interrupted: 'Capture interrompue par le système. La partie enregistrée est disponible.',
  limit: 'Limite de 24 h atteinte.',
  error: 'Capture arrêtée sur erreur.',
};

export function AcousticScreen() {
  const dark = useColorScheme() === 'dark';
  const colors = useMemo(() => palette(dark), [dark]);
  return <SafeAreaView style={[styles.page, { backgroundColor: colors.page }]}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.navigation}>
        <Link href="/" style={[styles.back, { color: colors.accent }]}>‹ Goododo</Link>
      </View>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Analyse acoustique</Text>
      {!__DEV__ || !acousticsAvailable
        ? <Text style={{ color: colors.muted }}>Cette page requiert un dev build Goododo iOS ou Android reconstruit avec le module acoustique.</Text>
        : <AcousticSession colors={colors} />}
    </ScrollView>
  </SafeAreaView>;
}

function AcousticSession({ colors }: { colors: Palette }) {
  const { status, summary, permission, error, busy, ready, toggleCapture, play, stopPlayback, exportSummary, remove } =
    useAcousticSession();
  const recording = status.phase === 'recording';
  const waiting = !ready || status.phase === 'starting' || status.phase === 'stopping';
  const duration = status.live?.duration ?? summary?.duration ?? 0;
  const hasAudio = summary != null && summary.duration > 0;

  function confirmRemoval() {
    Alert.alert('Supprimer la session ?', 'La capture et les mesures locales seront supprimées.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => void remove() },
    ]);
  }

  return <>
    <View style={[styles.capture, { borderColor: colors.line, backgroundColor: colors.panel }]}>
      <View style={styles.status}>
        <Text style={{ color: colors.muted }}>Microphone · {recording ? 'Actif' : permissionLabels[permission]}</Text>
        <Text style={{ color: recording ? colors.danger : colors.muted }}>
          Enregistrement · {summary ? 'Terminé' : phaseLabels[status.phase]}
        </Text>
      </View>
      <Text accessibilityLabel={`Durée ${timecode(duration)}`} style={[styles.clock, { color: colors.text }]}>
        {timecode(duration)}
      </Text>
      {!summary && <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy || waiting }}
        disabled={busy || waiting}
        onPress={() => void toggleCapture()}
        style={[styles.record, {
          backgroundColor: recording ? colors.danger : colors.accent,
          opacity: busy || waiting ? 0.53 : 1,
        }]}>
        <View style={[styles.recordSymbol, {
          borderRadius: recording ? 2 : 16,
          backgroundColor: recording ? colors.panel : colors.onAccent,
        }]} />
        <Text style={{ color: recording ? colors.panel : colors.onAccent, fontWeight: '700' }}>
          {recording ? 'Arrêter' : 'Enregistrer'}
        </Text>
      </Pressable>}
      {permission === 'blocked' && <Control colors={colors} title="Ouvrir les réglages"
        onPress={() => void Linking.openSettings()} />}
    </View>
    {error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text>}
    {summary && stopLabels[summary.reason] !== '' &&
      <Text style={{ color: colors.danger }}>{stopLabels[summary.reason]}</Text>}
    {hasAudio && <Timeline duration={summary.duration} playback={status.playback} colors={colors} busy={busy}
      onPlay={(start, end) => void play(start, end)} onStop={() => void stopPlayback()} />}
    {summary && <View style={styles.actions}>
      <Control colors={colors} title="Exporter JSON" disabled={busy || !hasAudio} onPress={() => void exportSummary()} />
      <Control colors={colors} title="Supprimer" disabled={busy} onPress={confirmRemoval} />
    </View>}
  </>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 34, gap: 12, width: '100%', maxWidth: 760, alignSelf: 'center' },
  navigation: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  back: { fontWeight: '600', paddingVertical: 8 },
  title: { fontSize: 28, fontWeight: '700' },
  capture: { padding: 14, gap: 9, borderWidth: 1, borderRadius: 12 },
  status: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'space-between' },
  clock: { fontSize: 39, fontWeight: '600', textAlign: 'center', fontVariant: ['tabular-nums'] },
  record: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', width: 136,
    minHeight: 88, borderRadius: 18, gap: 6, marginBottom: 7 },
  recordSymbol: { width: 19, height: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
