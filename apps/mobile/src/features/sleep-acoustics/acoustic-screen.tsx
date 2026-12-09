import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { Art, type ArtName } from '@/features/design/art';
import { Action, Copy, Heading, Panel, Screen, layout } from '@/features/design/components';
import { radius, spacing, useDesign } from '@/features/design/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';

import { acousticsAvailable } from './acoustics-native';
import { palette, recordingDate, recordingHours, timecode } from './presentation';
import { Timeline } from './timeline';
import { useAcousticSession } from './use-acoustic-session';

const kicker = 'ANALYSE DU SOMMEIL';
const clock = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: '2-digit' });
const stopLabels = {
  stopped: '',
  interrupted: 'L’enregistrement a été interrompu. La partie enregistrée est disponible.',
  limit: 'Limite de 24 h atteinte.',
  error: 'L’enregistrement s’est arrêté sur une erreur.',
};

export function AcousticScreen({ sessionId }: { sessionId?: string }) {
  if (!acousticsAvailable) return <Screen onBack={() => router.dismissTo(sessionId ? '/sleep-history' : '/')}
    footer={<Action label="Plus tard" variant="text" onPress={() => router.dismissTo('/')} />}>
    <Heading kicker={kicker} title={sessionId ? 'Ta nuit en sons' : 'On écoute ta nuit ?'}
      description="L’enregistrement audio est disponible dans un build Goododo Android ou iOS." />
  </Screen>;
  return <AcousticSession key={sessionId ?? 'capture'} sessionId={sessionId} />;
}

function AcousticSession({ sessionId }: { sessionId?: string }) {
  const { colors, light } = useDesign();
  const { consent } = useOnboarding();
  const { status, summary, permission, startedAt, error, busy, ready, toggleCapture, play, stopPlayback, exportSummary, remove } =
    useAcousticSession(sessionId);
  const [previousId, setPreviousId] = useState<string | null | undefined>();
  const result = summary && (sessionId || (previousId !== undefined && summary.id !== previousId)) ? summary : null;
  const waiting = !ready || status.phase === 'starting' || status.phase === 'stopping';
  const back = () => router.dismissTo(sessionId ? '/sleep-history' : '/');

  function confirmRemoval() {
    Alert.alert('Supprimer cet enregistrement ?', 'L’audio et ses mesures seront effacés de cet appareil.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => void remove() },
    ]);
  }

  if (result) {
    const stats = [
      { value: timecode(result.duration), label: 'de nuit' },
      { value: result.snoringCount ?? '—', label: 'ronflements' },
      { value: result.eventCounts?.speech ?? '—', label: 'paroles' },
    ];
    return <Screen onBack={back} scrollFooter footer={<>
      <Action label="Noter ma nuit" disabled={!consent.nights} onPress={() => router.push({
        pathname: '/rate-night', params: { sessionId: result.id },
      })} />
      <Action label="Supprimer cet enregistrement" variant="text" disabled={busy} onPress={confirmRemoval} />
    </>}>
      <Heading kicker={kicker} title="Ta nuit en sons" description={`${recordingDate(result)} · ${recordingHours(result)}`} />
      <View style={[layout.row, styles.stats]}>
        {stats.map(({ value, label }) => <Panel key={label} style={styles.stat}>
          <Copy variant="card">{value}</Copy>
          <Copy variant="caption" tone="muted">{label}</Copy>
        </Panel>)}
      </View>
      {!!stopLabels[result.reason] && <Copy variant="caption" tone="danger">{stopLabels[result.reason]}</Copy>}
      {error && <Copy accessibilityRole="alert" tone="danger">{error}</Copy>}
      {result.duration > 0 && <Timeline key={result.id} sessionId={result.id} duration={result.duration}
        playback={status.playback} colors={palette(!light)} busy={busy || status.phase !== 'idle'}
        onPlay={(start, end) => void play(start, end)} onStop={() => void stopPlayback()} />}
      <Action label="Exporter les mesures" variant="text" disabled={busy} onPress={() => void exportSummary()} />
    </Screen>;
  }

  if (sessionId) return <Screen onBack={back}>
    <Heading kicker={kicker} title="Ta nuit en sons"
      description={ready ? 'Enregistrement introuvable.' : 'Chargement de l’enregistrement…'} />
    {error && <Copy accessibilityRole="alert" tone="danger">{error}</Copy>}
  </Screen>;

  if (status.phase !== 'idle') {
    const elapsed = status.live?.duration ?? 0;
    return <Screen footer={<Action label={status.phase === 'stopping' ? 'Finalisation…' : 'Je me réveille'}
      disabled={waiting || busy} onPress={() => {
        if (previousId === undefined) setPreviousId(summary?.id ?? null);
        void toggleCapture();
      }} />}>
      <Heading kicker="ENREGISTREMENT EN COURS" title="Bonne nuit."
        description="Tu peux laisser l’écran se mettre en veille." centered />
      <View style={[layout.center, styles.active]}>
        <View style={[layout.center, styles.recording, { backgroundColor: colors.pink }]}><Art name="micro" /></View>
        <Copy variant="timer">{timecode(elapsed)}</Copy>
        {startedAt !== null && <Copy tone="muted">
          Commencé à {clock.format(startedAt)}
        </Copy>}
      </View>
      {error && <Copy accessibilityRole="alert" tone="danger">{error}</Copy>}
    </Screen>;
  }

  const description = 'Pose ton téléphone près du lit, branché si possible. Goododo repère les ronflements, les paroles et les bruits.';
  const rows: { icon: ArtName; label: string }[] = [
    { icon: 'micro', label: permission === 'granted' ? 'Micro autorisé' : 'Accès au micro requis' },
    { icon: 'noise', label: 'Ronflements, paroles et bruits repérés' },
    { icon: 'lock', label: 'L’audio reste sur ton téléphone' },
  ];

  return <Screen onBack={back} footer={<>
    <Action label="Lancer l’enregistrement" disabled={waiting || busy || !consent.nights || permission === 'blocked'}
      onPress={() => {
        setPreviousId(summary?.id ?? null);
        void toggleCapture();
      }} />
    <Action label="Plus tard" variant="text" onPress={back} />
  </>}>
    <Heading kicker={kicker} title="On écoute ta nuit ?" description={description} />
    <Panel>{rows.map(({ icon, label }) => <View key={icon} style={layout.row}>
      <Art name={icon} tintColor={colors.text} />
      <Copy style={layout.grow}>{label}</Copy>
    </View>)}</Panel>
    <Copy variant="caption" tone="muted">Astuce : écran vers le bas, à un mètre de ta tête environ.</Copy>
    {!consent.nights && <Action label="Gérer mes données" variant="text" onPress={() => router.push('/data-settings')} />}
    {permission === 'blocked' && <Action label="Ouvrir les réglages" variant="secondary" onPress={() => void Linking.openSettings()} />}
    {permission === 'denied' && <Copy tone="muted">Autorise le micro pour démarrer l’enregistrement.</Copy>}
    {error && <Copy accessibilityRole="alert" tone="danger">{error}</Copy>}
  </Screen>;
}

const styles = StyleSheet.create({
  stats: { gap: spacing.sm, alignItems: 'stretch' },
  stat: { flex: 1, padding: 10, gap: 2, borderRadius: radius.md },
  active: { marginTop: 98, gap: spacing.lg },
  recording: { height: 120, width: 120, borderRadius: radius.pill },
});
